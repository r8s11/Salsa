-- Ticket inventory and capacity controls (session 597).
--
-- Builds on what exists: event_ticket_types (595) already carries a per-type
-- quantity_limit, and event_registrations (596) is the registration record.
-- This adds the enforcement:
--   * events.capacity is the event-level cap (null means uncapped), set by the
--     organizer through the ticket-manager seam.
--   * A registration may name one ticket type, and it holds inventory until
--     it is confirmed (free) or expires (a reservation made by checkout).
--   * Every capacity decision happens while the event row is locked, so two
--     simultaneous attempts are serialized: the second sees the first's row
--     and is refused, never oversold. No read-then-write check anywhere.
--   * Availability and an organizer-only consistency check report what is
--     held, sold and wrong, so a sold-out state is honest.

begin;

-- 1. Schema ----------------------------------------------------------------

alter table public.events
  add column if not exists capacity integer
    check (capacity is null or capacity >= 1);

comment on column public.events.capacity is
  'Event-level registration cap; null means uncapped. Enforced atomically in event_registration_register.';

alter table public.event_registrations
  add column if not exists ticket_type_id uuid references public.event_ticket_types(id) on delete set null,
  add column if not exists expires_at timestamptz;

alter table public.event_registrations drop constraint if exists event_registrations_status_check;
alter table public.event_registrations add constraint event_registrations_status_check
  check (status in ('pending', 'confirmed', 'cancelled', 'expired'));
alter table public.event_registrations add constraint event_registrations_hold_check
  check (status <> 'pending' or expires_at is not null);

-- A live (holding or confirmed) row blocks a second one for the same person.
drop index if exists public.event_registrations_live_uniq;
create unique index event_registrations_live_uniq
  on public.event_registrations (event_id, email) where status in ('pending', 'confirmed');
create index if not exists event_registrations_ticket_idx
  on public.event_registrations (ticket_type_id) where status in ('pending', 'confirmed');

-- 2. Holds -----------------------------------------------------------------

-- Expires due reservations. Called at the start of every registration (under
-- the event lock) and by the checkout worker, so a hold never blocks a live
-- attempt after its time is up.
create or replace function public.event_registration_expire_holds()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer;
begin
  with expired as (
    update public.event_registrations
       set status = 'expired', updated_at = now()
     where status = 'pending' and expires_at <= now()
    returning 1
  ) select count(*) into n from expired;
  return n;
end $$;
revoke all on function public.event_registration_expire_holds() from public, anon, authenticated;
grant execute on function public.event_registration_expire_holds() to service_role;

-- Live rows for one event (optionally one ticket type): confirmed plus holds.
create or replace function public.event_registration_taken(p_event_id uuid, p_ticket_type_id uuid default null)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::integer from public.event_registrations r
   where r.event_id = p_event_id
     and r.status in ('pending', 'confirmed')
     and (r.status = 'confirmed' or r.expires_at > now())
     and (p_ticket_type_id is null or r.ticket_type_id = p_ticket_type_id);
$$;
revoke all on function public.event_registration_taken(uuid, uuid) from public, anon, authenticated;

-- 3. Availability ----------------------------------------------------------

-- Public while registration is open; the organizer sees it any time.
create or replace function public.event_registration_availability(p_event_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare e public.events;
begin
  select * into e from public.events where id = p_event_id;
  if e.id is null or not (public.event_registration_open(e.id) or public.can_manage_event_attendance(e.id)) then
    return null;
  end if;
  return jsonb_build_object(
    'capacity', e.capacity,
    'taken', public.event_registration_taken(e.id),
    'available', case when e.capacity is null then null
                      else greatest(0, e.capacity - public.event_registration_taken(e.id)) end,
    'sold_out', e.capacity is not null and public.event_registration_taken(e.id) >= e.capacity,
    'ticket_types', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'name', t.name, 'quantity_limit', t.quantity_limit,
        'taken', public.event_registration_taken(e.id, t.id),
        'available', case when t.quantity_limit is null then null
                          else greatest(0, t.quantity_limit - public.event_registration_taken(e.id, t.id)) end,
        'sold_out', t.quantity_limit is not null
          and public.event_registration_taken(e.id, t.id) >= t.quantity_limit)
        order by t.created_at, t.id)
      from public.event_ticket_types t where t.event_id = e.id and t.is_active), '[]'::jsonb));
end $$;
revoke all on function public.event_registration_availability(uuid) from public, anon, authenticated;
grant execute on function public.event_registration_availability(uuid) to anon, authenticated;

-- 4. Organizer capacity ----------------------------------------------------

create or replace function public.organizer_set_event_capacity(p_event_id uuid, p_capacity integer)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_taken integer;
begin
  perform public.assert_event_ticket_manager(p_event_id);
  if p_capacity is not null and (p_capacity < 1 or p_capacity > 100000) then
    raise exception 'capacity must be a positive whole number' using errcode = '22023';
  end if;
  -- Lowering below what is already taken would silently unsell someone.
  v_taken := public.event_registration_taken(p_event_id);
  if p_capacity is not null and p_capacity < v_taken then
    raise exception 'capacity cannot be lower than the % registration(s) already taken', v_taken
      using errcode = '22023';
  end if;
  update public.events set capacity = p_capacity where id = p_event_id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (auth.uid(), 'event.capacity_set', 'event', p_event_id,
            jsonb_build_object('capacity', p_capacity));
end $$;
revoke all on function public.organizer_set_event_capacity(uuid, integer) from public, anon;
grant execute on function public.organizer_set_event_capacity(uuid, integer) to authenticated;

-- 5. Register, atomically --------------------------------------------------

drop function if exists public.event_registration_register(uuid, text, text, jsonb);

create or replace function public.event_registration_register(
  p_event_id uuid, p_name text, p_email text, p_answers jsonb, p_ticket_type_id uuid default null
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  e public.events; t public.event_ticket_types; q record;
  v_answers jsonb := '{}'::jsonb; v_value text; v_profile uuid;
  r public.event_registrations; a public.event_attendees;
  v_email text := lower(btrim(coalesce(p_email, ''))); v_token text; v_system uuid;
  v_taken integer;
begin
  if p_name is null or length(btrim(p_name)) not between 1 and 120
    or length(v_email) > 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid name and email.' using errcode = '22023';
  end if;
  if p_answers is not null and jsonb_typeof(p_answers) <> 'object' then
    raise exception 'Check the registration details.' using errcode = '22023';
  end if;

  -- The event lock is the whole concurrency story: every attempt for one
  -- event runs one at a time, so the counts below cannot go stale.
  select * into e from public.events where id = p_event_id for update;
  if e.id is null or not public.event_registration_open(e.id) then
    raise exception 'Registration is closed for this event.' using errcode = '22023';
  end if;
  perform public.event_registration_expire_holds();

  if exists (select 1 from public.event_registrations where event_id = e.id
              and email = v_email and status in ('pending', 'confirmed')) then
    return jsonb_build_object('status', 'duplicate');
  end if;

  if e.capacity is not null then
    v_taken := public.event_registration_taken(e.id);
    if v_taken >= e.capacity then return jsonb_build_object('status', 'sold_out'); end if;
  end if;

  if p_ticket_type_id is not null then
    select * into t from public.event_ticket_types where id = p_ticket_type_id and event_id = e.id;
    if t.id is null or not t.is_active then
      raise exception 'That ticket type is not available.' using errcode = '22023';
    end if;
    if (t.sales_start_at is not null and now() < t.sales_start_at)
      or (t.sales_end_at is not null and now() >= t.sales_end_at) then
      raise exception 'That ticket type is not on sale.' using errcode = '22023';
    end if;
    if t.quantity_limit is not null and public.event_registration_taken(e.id, t.id) >= t.quantity_limit then
      return jsonb_build_object('status', 'sold_out');
    end if;
  end if;

  -- Answers are validated against the organizer's own questions, so an
  -- unknown key is never stored.
  for q in select * from public.event_registration_questions where event_id = e.id loop
    v_value := p_answers ->> q.id::text;
    if v_value is not null and length(v_value) > 2000 then
      raise exception 'Answer too long for %', q.label using errcode = '22023';
    end if;
    if q.question_type = 'boolean' and v_value is not null and v_value not in ('true', 'false') then
      raise exception 'Check the answer to %', q.label using errcode = '22023';
    end if;
    if q.required and coalesce(btrim(v_value), '') = '' then
      raise exception 'Answer % before registering.', q.label using errcode = '22023';
    end if;
    if v_value is not null then v_answers := v_answers || jsonb_build_object(q.id, v_value); end if;
  end loop;

  select id into v_profile from public.profiles where id = auth.uid()
    and lower(btrim(coalesce((select email from auth.users where id = auth.uid()), ''))) = v_email;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  begin
    insert into public.event_registrations
      (event_id, profile_id, display_name, email, answers, cancel_token_hash, ticket_type_id, status)
    values (e.id, v_profile, btrim(p_name), v_email, v_answers,
            encode(extensions.digest(v_token, 'sha256'), 'hex'), p_ticket_type_id, 'confirmed')
    returning * into r;
  exception when unique_violation then
    return jsonb_build_object('status', 'duplicate');
  end;

  -- created_by references auth.users, and a guest has no account, so a guest
  -- row is attributed to the fixed system actor (created once, never signed in).
  v_system := coalesce(v_profile, (select id from auth.users
    where id = '00000000-0000-0000-0000-000000000001'));
  if v_system is null then
    raise exception 'Registration unavailable.' using errcode = '55000';
  end if;
  insert into public.event_attendees (event_id, profile_id, display_name, email, category, source, created_by)
    values (e.id, v_profile, r.display_name, r.email, 'registered', 'future_registration', v_system)
    returning * into a;
  update public.event_registrations set attendee_id = a.id where id = r.id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (v_profile, 'registration.confirmed', 'event_registration', r.id,
            jsonb_build_object('event_id', e.id, 'attendee_id', a.id, 'ticket_type_id', p_ticket_type_id));
  insert into public.event_registration_notifications
    (registration_id, kind, recipient_email, facts, idempotency_key)
  values (r.id, 'confirmation', r.email,
          jsonb_build_object('event_id', e.id, 'event_title', e.title, 'event_slug', e.slug,
            'event_date', e.event_date, 'event_time', e.event_time, 'location', e.location,
            'city', e.city, 'display_name', r.display_name, 'cancel_token', v_token,
            'ticket_type_name', t.name,
            'time_zone', coalesce((select v.timezone from public.venues v where v.id = e.venue_id),
              (select ps.default_timezone from public.platform_settings ps), 'America/New_York')),
          'event_registration:confirmation:' || r.id);
  return jsonb_build_object('status', 'confirmed', 'registration_id', r.id);
end $$;
revoke all on function public.event_registration_register(uuid, text, text, jsonb, uuid) from public;
grant execute on function public.event_registration_register(uuid, text, text, jsonb, uuid) to anon, authenticated;

-- 6. Cancel releases inventory --------------------------------------------

create or replace function public.event_registration_cancel(
  p_registration_id uuid, p_token text
) returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.event_registrations;
begin
  select * into r from public.event_registrations where id = p_registration_id for update;
  if r.id is null or r.status not in ('pending', 'confirmed') then return false; end if;
  if not (
    (p_token is not null and r.cancel_token_hash is not null
      and encode(extensions.digest(p_token, 'sha256'), 'hex') = r.cancel_token_hash)
    or (auth.uid() is not null and r.profile_id = auth.uid())
  ) then
    raise exception 'This registration change is unavailable.' using errcode = '42501';
  end if;
  update public.event_registrations
     set status = 'cancelled', cancelled_at = now(), updated_at = now()
   where id = r.id;
  delete from public.event_attendees a
   where a.id = r.attendee_id
     and not exists (select 1 from public.event_check_ins c where c.attendee_id = a.id);
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (auth.uid(), 'registration.cancelled', 'event_registration', r.id,
            jsonb_build_object('event_id', r.event_id));
  insert into public.event_registration_notifications
    (registration_id, kind, recipient_email, facts, idempotency_key)
  values (r.id, 'cancellation', r.email,
          jsonb_build_object('event_id', r.event_id, 'display_name', r.display_name),
          'event_registration:cancellation:' || r.id);
  return true;
end $$;

-- 7. Consistency check -----------------------------------------------------

-- Organizer-only. Reports what does not add up rather than hiding it: an
-- oversold event or type, a confirmed registration without its roster row, a
-- roster registration row without its registration, or a stale hold.
create or replace function public.event_registration_inventory_check(p_event_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare e public.events; v_problems jsonb := '[]'::jsonb; v_row record;
begin
  if not public.can_manage_event_attendance(p_event_id) then
    raise exception 'Organizer access required.' using errcode = '42501';
  end if;
  select * into e from public.events where id = p_event_id;
  if e.capacity is not null and public.event_registration_taken(e.id) > e.capacity then
    v_problems := v_problems || jsonb_build_object('kind', 'event_oversold',
      'taken', public.event_registration_taken(e.id), 'capacity', e.capacity);
  end if;
  for v_row in
    select t.id, t.name, t.quantity_limit, public.event_registration_taken(e.id, t.id) as taken
      from public.event_ticket_types t
     where t.event_id = e.id and t.quantity_limit is not null
       and public.event_registration_taken(e.id, t.id) > t.quantity_limit
  loop
    v_problems := v_problems || jsonb_build_object('kind', 'ticket_type_oversold',
      'ticket_type_id', v_row.id, 'name', v_row.name, 'taken', v_row.taken, 'limit', v_row.quantity_limit);
  end loop;
  for v_row in
    select r.id from public.event_registrations r
     where r.event_id = e.id and r.status = 'confirmed'
       and (r.attendee_id is null or not exists (select 1 from public.event_attendees a where a.id = r.attendee_id))
  loop
    v_problems := v_problems || jsonb_build_object('kind', 'missing_roster_row', 'registration_id', v_row.id);
  end loop;
  for v_row in
    select a.id from public.event_attendees a
     where a.event_id = e.id and a.source = 'future_registration'
       and not exists (select 1 from public.event_registrations r
                        where r.attendee_id = a.id and r.status = 'confirmed')
  loop
    v_problems := v_problems || jsonb_build_object('kind', 'orphan_roster_row', 'attendee_id', v_row.id);
  end loop;
  if exists (select 1 from public.event_registrations where event_id = e.id
              and status = 'pending' and expires_at <= now()) then
    v_problems := v_problems || jsonb_build_object('kind', 'stale_hold');
  end if;
  return jsonb_build_object('event_id', e.id, 'ok', jsonb_array_length(v_problems) = 0,
    'capacity', e.capacity, 'taken', public.event_registration_taken(e.id), 'problems', v_problems);
end $$;
revoke all on function public.event_registration_inventory_check(uuid) from public, anon;
grant execute on function public.event_registration_inventory_check(uuid) to authenticated;

-- 8. The public form shows the ticket types and the sold-out state ---------

create or replace function public.event_registration_form(p_event_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select case when not public.event_registration_open(p_event_id) then null else
    (select jsonb_build_object(
      'event_id', e.id, 'title', e.title, 'slug', e.slug, 'event_date', e.event_date,
      'event_time', e.event_time, 'location', e.location, 'city', e.city,
      'price_type', e.price_type,
      'sold_out', coalesce(public.event_registration_availability(e.id) -> 'sold_out', 'false'::jsonb),
      'ticket_types', coalesce(public.event_registration_availability(e.id) -> 'ticket_types', '[]'::jsonb),
      'questions', coalesce((
        select jsonb_agg(jsonb_build_object('id', q.id, 'label', q.label, 'help_text', q.help_text,
          'question_type', q.question_type, 'required', q.required) order by q.position, q.id)
        from public.event_registration_questions q where q.event_id = e.id), '[]'::jsonb))
     from public.events e where e.id = p_event_id)
  end;
$$;

notify pgrst, 'reload schema';
commit;
