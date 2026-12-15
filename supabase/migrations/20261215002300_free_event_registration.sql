-- Free event registration and RSVP (session 596).
--
-- What already existed: host attendance (event_attendees + check-in) and the
-- artist-owned RSVP (artist_event_rsvps). What was missing: a way for an
-- attendee of any approved free event to register themselves, and for that
-- registration to land in the organizer's guest list.
--
-- This adds the smallest complete version, reusing the existing roster instead
-- of a second guest list:
--   * events.registration_open lets the organizer (owner/manager) open free
--     registration for an approved event; it is off by default.
--   * event_registration_questions holds organizer-defined optional questions.
--   * event_registrations is one row per attendee email per event, with a
--     status (confirmed | cancelled) and snapshotted answers.
--   * A confirmed registration writes the roster row in event_attendees
--     (category 'registered', source 'future_registration'), which the existing
--     host guest list and check-in already show.
--   * event_registration_notifications is a durable confirmation outbox in the
--     established shape (see docs/operations/notification-delivery-contract.md);
--     it queues the email, and the worker sends it. Nothing here sends mail.
--
-- The public entry points are RPCs that take no identity: a guest is allowed,
-- while a signed-in attendee's profile is linked when the email matches.

begin;

-- Opaque cancellation tokens are hashed with pgcrypto (already used by the
-- founder invitation flow); this is idempotent.
create extension if not exists pgcrypto with schema extensions;

-- The system actor a guest registration is attributed to (event_attendees
-- .created_by references auth.users). It is never a login: no email, no
-- password, an unusable identity, and it holds no membership or role.
do $$
begin
  if not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-000000000001') then
    insert into auth.users (id, is_sso_user, is_anonymous)
      values ('00000000-0000-0000-0000-000000000001', false, false);
  end if;
end $$;

-- 1. Event settings ---------------------------------------------------------

alter table public.events
  add column if not exists registration_open boolean not null default false;

comment on column public.events.registration_open is
  'Organizer switch for free registration on an approved event. Off by default.';

-- 2. Questions --------------------------------------------------------------

create table if not exists public.event_registration_questions (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references public.events(id) on delete cascade,
  label        text not null check (btrim(label) <> '' and length(label) <= 200),
  help_text    text check (help_text is null or length(help_text) <= 500),
  question_type text not null check (question_type in ('short_text', 'long_text', 'boolean')),
  required     boolean not null default false,
  position     integer not null default 0 check (position >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (event_id, position)
);
create index if not exists event_registration_questions_event_idx
  on public.event_registration_questions (event_id, position);

-- 3. Registrations ----------------------------------------------------------

create table if not exists public.event_registrations (
  id            uuid primary key default gen_random_uuid(),
  event_id      uuid not null references public.events(id) on delete cascade,
  profile_id    uuid references public.profiles(id) on delete set null,
  display_name  text not null check (btrim(display_name) <> '' and length(display_name) <= 120),
  email         text not null check (email = lower(btrim(email)) and length(email) <= 254),
  status        text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  answers       jsonb not null default '{}'::jsonb
                  check (jsonb_typeof(answers) = 'object' and octet_length(answers::text) <= 8192),
  attendee_id   uuid references public.event_attendees(id) on delete set null,
  -- The attendee's own cancellation token: only its hash is stored, so the
  -- link in the confirmation email can cancel without an account.
  cancel_token_hash text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  cancelled_at  timestamptz,
  check (status <> 'cancelled' or cancelled_at is not null)
);
-- One live registration per person per event; a cancelled one may be redone.
create unique index if not exists event_registrations_live_uniq
  on public.event_registrations (event_id, email) where status = 'confirmed';
create index if not exists event_registrations_event_idx
  on public.event_registrations (event_id, created_at desc);

-- 4. Confirmation outbox ----------------------------------------------------

create table if not exists public.event_registration_notifications (
  id             uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.event_registrations(id) on delete cascade,
  kind           text not null check (kind in ('confirmation', 'cancellation')),
  recipient_email text not null,
  facts          jsonb not null check (octet_length(facts::text) <= 16384),
  idempotency_key text not null unique,
  status         text not null default 'pending'
                   check (status in ('pending', 'leased', 'sent', 'failed', 'suppressed')),
  attempts       integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  first_attempt_at timestamptz,
  lease_token    uuid,
  lease_expires_at timestamptz,
  provider_id    text,
  failure        text check (failure is null or failure in
                   ('transient', 'ambiguous', 'permanent', 'configuration', 'exhausted', 'superseded')),
  created_at     timestamptz not null default now(),
  completed_at   timestamptz
);
create index if not exists event_registration_notifications_due_idx
  on public.event_registration_notifications (next_attempt_at) where status in ('pending', 'leased');

-- 5. RLS --------------------------------------------------------------------

alter table public.event_registration_questions enable row level security;
alter table public.event_registrations enable row level security;
alter table public.event_registration_notifications enable row level security;
revoke all on public.event_registration_questions, public.event_registrations,
  public.event_registration_notifications from public, anon, authenticated;
grant all on public.event_registration_questions, public.event_registrations,
  public.event_registration_notifications to service_role;

-- Organizer questions: managed by the attendance manager, read by everyone for
-- an open event (the public form needs the labels).
drop policy if exists "Organizers manage their registration questions" on public.event_registration_questions;
create policy "Organizers manage their registration questions"
  on public.event_registration_questions for all to authenticated
  using (public.can_manage_event_attendance(event_id))
  with check (public.can_manage_event_attendance(event_id));

-- Registrations: the attendance manager reads the full detail (answers, email).
drop policy if exists "Organizers read their event registrations" on public.event_registrations;
create policy "Organizers read their event registrations"
  on public.event_registrations for select to authenticated
  using (public.can_manage_event_attendance(event_id));

-- 6. Helpers ----------------------------------------------------------------

create or replace function public.event_registration_open(p_event_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.events e
    where e.id = p_event_id and e.status = 'approved' and e.registration_open
      and e.event_date > now()
  );
$$;
revoke all on function public.event_registration_open(uuid) from public, anon, authenticated;
grant execute on function public.event_registration_open(uuid) to anon, authenticated, service_role;

-- 7. Organizer settings RPC -------------------------------------------------

create or replace function public.event_registration_settings(p_event_id uuid, p_open boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.can_manage_event_attendance(p_event_id) then
    raise exception 'Organizer access required.' using errcode = '42501';
  end if;
  update public.events set registration_open = coalesce(p_open, false) where id = p_event_id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (auth.uid(), 'event.registration_settings', 'event', p_event_id,
            jsonb_build_object('registration_open', coalesce(p_open, false)));
end $$;
revoke all on function public.event_registration_settings(uuid, boolean) from public, anon;
grant execute on function public.event_registration_settings(uuid, boolean) to authenticated;

create or replace function public.event_registration_question_save(
  p_event_id uuid, p_question_id uuid, p_label text, p_help text,
  p_type text, p_required boolean, p_position integer
) returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  if not public.can_manage_event_attendance(p_event_id) then
    raise exception 'Organizer access required.' using errcode = '42501';
  end if;
  if p_question_id is null then
    insert into public.event_registration_questions
      (event_id, label, help_text, question_type, required, position)
    values (p_event_id, btrim(p_label), nullif(btrim(coalesce(p_help, '')), ''),
            p_type, coalesce(p_required, false), coalesce(p_position, 0))
    returning id into v_id;
  else
    update public.event_registration_questions
       set label = btrim(p_label), help_text = nullif(btrim(coalesce(p_help, '')), ''),
           question_type = p_type, required = coalesce(p_required, false),
           position = coalesce(p_position, position), updated_at = now()
     where id = p_question_id and event_id = p_event_id
    returning id into v_id;
    if v_id is null then raise exception 'Question not found.' using errcode = '22023'; end if;
  end if;
  return v_id;
end $$;
revoke all on function public.event_registration_question_save(uuid, uuid, text, text, text, boolean, integer) from public, anon;
grant execute on function public.event_registration_question_save(uuid, uuid, text, text, text, boolean, integer) to authenticated;

create or replace function public.event_registration_question_delete(p_event_id uuid, p_question_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.can_manage_event_attendance(p_event_id) then
    raise exception 'Organizer access required.' using errcode = '42501';
  end if;
  delete from public.event_registration_questions where id = p_question_id and event_id = p_event_id;
end $$;
revoke all on function public.event_registration_question_delete(uuid, uuid) from public, anon;
grant execute on function public.event_registration_question_delete(uuid, uuid) to authenticated;

-- 8. Public form ------------------------------------------------------------

-- What the public registration page may show: the event facts and the
-- question labels. Never a registrant, an answer or an email.
create or replace function public.event_registration_form(p_event_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select case when not public.event_registration_open(p_event_id) then null else
    (select jsonb_build_object(
      'event_id', e.id, 'title', e.title, 'slug', e.slug, 'event_date', e.event_date,
      'event_time', e.event_time, 'location', e.location, 'city', e.city,
      'price_type', e.price_type, 'questions', coalesce((
        select jsonb_agg(jsonb_build_object('id', q.id, 'label', q.label, 'help_text', q.help_text,
          'question_type', q.question_type, 'required', q.required) order by q.position, q.id)
        from public.event_registration_questions q where q.event_id = e.id), '[]'::jsonb))
     from public.events e where e.id = p_event_id)
  end;
$$;
revoke all on function public.event_registration_form(uuid) from public, anon, authenticated;
grant execute on function public.event_registration_form(uuid) to anon, authenticated, service_role;

-- 9. Register ---------------------------------------------------------------

create or replace function public.event_registration_register(
  p_event_id uuid, p_name text, p_email text, p_answers jsonb
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  e public.events; q record; v_answers jsonb := '{}'::jsonb; v_value text;
  v_profile uuid; r public.event_registrations; a public.event_attendees;
  v_email text := lower(btrim(coalesce(p_email, ''))); v_token text;
  v_system uuid;
begin
  if p_name is null or length(btrim(p_name)) not between 1 and 120
    or length(v_email) > 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid name and email.' using errcode = '22023';
  end if;
  if p_answers is not null and jsonb_typeof(p_answers) <> 'object' then
    raise exception 'Check the registration details.' using errcode = '22023';
  end if;
  select * into e from public.events where id = p_event_id for update;
  if e.id is null or not public.event_registration_open(e.id) then
    raise exception 'Registration is closed for this event.' using errcode = '22023';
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
  -- A signed-in attendee is linked by their verified account email.
  select id into v_profile from public.profiles where id = auth.uid()
    and lower(btrim(coalesce((select email from auth.users where id = auth.uid()), ''))) = v_email;
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  begin
    insert into public.event_registrations (event_id, profile_id, display_name, email, answers, cancel_token_hash)
      values (e.id, v_profile, btrim(p_name), v_email, v_answers,
              encode(extensions.digest(v_token, 'sha256'), 'hex'))
      returning * into r;
  exception when unique_violation then
    -- Duplicate registration prevention: the same person gets their existing
    -- confirmation again, never a second roster row.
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
            jsonb_build_object('event_id', e.id, 'attendee_id', a.id));
  insert into public.event_registration_notifications
    (registration_id, kind, recipient_email, facts, idempotency_key)
    values (r.id, 'confirmation', r.email,
            jsonb_build_object('event_id', e.id, 'event_title', e.title, 'event_slug', e.slug,
              'event_date', e.event_date, 'event_time', e.event_time, 'location', e.location,
              'city', e.city, 'display_name', r.display_name, 'cancel_token', v_token,
              'time_zone', coalesce((select v.timezone from public.venues v where v.id = e.venue_id),
                (select ps.default_timezone from public.platform_settings ps), 'America/New_York')),
            'event_registration:confirmation:' || r.id);
  return jsonb_build_object('status', 'confirmed', 'registration_id', r.id);
end $$;
revoke all on function public.event_registration_register(uuid, text, text, jsonb) from public;
grant execute on function public.event_registration_register(uuid, text, text, jsonb) to anon, authenticated;

-- 10. Cancel ----------------------------------------------------------------

-- By the attendee's emailed token, or by the signed-in attendee who owns the
-- registration. Cancelling removes the roster row only if it was never checked
-- in, and keeps the registration row as history.
create or replace function public.event_registration_cancel(
  p_registration_id uuid, p_token text
) returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.event_registrations;
begin
  select * into r from public.event_registrations where id = p_registration_id for update;
  if r.id is null or r.status <> 'confirmed' then return false; end if;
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
revoke all on function public.event_registration_cancel(uuid, text) from public;
grant execute on function public.event_registration_cancel(uuid, text) to anon, authenticated;

-- 11. Confirmation outbox worker RPCs (service role only) -------------------

create or replace function public.event_registration_notifications_due(p_limit integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.event_registration_notifications
     set status = 'failed', failure = 'exhausted', completed_at = now(),
         lease_token = null, lease_expires_at = null
   where status in ('pending', 'leased') and (status <> 'leased' or lease_expires_at <= now())
     and (attempts >= 5 or first_attempt_at + interval '23 hours' <= now());
  return coalesce((select jsonb_agg(id) from (
    select id from public.event_registration_notifications
     where ((status = 'pending' and next_attempt_at <= now())
            or (status = 'leased' and lease_expires_at <= now()))
       and attempts < 5 and (first_attempt_at is null or first_attempt_at + interval '23 hours' > now())
     order by next_attempt_at, id
     limit least(greatest(coalesce(p_limit, 20), 0), 20)) due), '[]'::jsonb);
end $$;

create or replace function public.event_registration_notification_claim(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare n public.event_registration_notifications; r public.event_registrations; e public.events;
begin
  select * into n from public.event_registration_notifications where id = p_id for update skip locked;
  if n.id is null or not ((n.status = 'pending' and n.next_attempt_at <= now())
      or (n.status = 'leased' and n.lease_expires_at <= now()))
    or n.attempts >= 5 or n.first_attempt_at + interval '23 hours' <= now() then return null; end if;
  select * into r from public.event_registrations where id = n.registration_id;
  select * into e from public.events where id = r.event_id;
  -- A cancelled registration or a changed address supersedes the mail.
  if r.id is null or e.id is null or r.email <> n.recipient_email
    or (n.kind = 'confirmation' and r.status <> 'confirmed')
    or (n.kind = 'cancellation' and r.status <> 'cancelled') then
    update public.event_registration_notifications
       set status = 'suppressed', failure = 'superseded', completed_at = now(),
           lease_token = null, lease_expires_at = null where id = n.id;
    return null;
  end if;
  update public.event_registration_notifications
     set status = 'leased', attempts = attempts + 1,
         first_attempt_at = coalesce(first_attempt_at, now()),
         lease_token = gen_random_uuid(), lease_expires_at = now() + interval '5 minutes'
   where id = n.id returning * into n;
  return jsonb_build_object('id', n.id, 'token', n.lease_token, 'kind', n.kind,
    'registration_id', n.registration_id, 'recipient_email', n.recipient_email,
    'event_id', r.event_id, 'facts', n.facts, 'idempotency_key', n.idempotency_key);
end $$;

create or replace function public.event_registration_notification_finish(
  p_id uuid, p_token uuid, p_status text, p_provider_id text, p_failure text
) returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare n public.event_registration_notifications; retry boolean;
begin
  if p_status is null or p_status not in ('sent', 'failed', 'suppressed')
    or (p_failure is not null and p_failure not in
        ('transient', 'ambiguous', 'permanent', 'configuration', 'exhausted', 'superseded')) then
    raise exception 'Unsupported delivery outcome.' using errcode = '22023';
  end if;
  select * into n from public.event_registration_notifications where id = p_id for update;
  if n.id is null or n.status <> 'leased' or n.lease_token is distinct from p_token
    or n.lease_expires_at <= now() then return false; end if;
  if p_status = 'sent' and nullif(btrim(p_provider_id), '') is null then
    raise exception 'Provider message identity required.' using errcode = '22023';
  end if;
  retry := p_status = 'failed' and p_failure in ('transient', 'ambiguous') and n.attempts < 5
    and now() + interval '15 minutes' < n.first_attempt_at + interval '23 hours';
  update public.event_registration_notifications
     set status = case when retry then 'pending' else p_status end,
         failure = p_failure, provider_id = left(p_provider_id, 200),
         next_attempt_at = case when retry then now() + interval '15 minutes' else next_attempt_at end,
         completed_at = case when retry then null else now() end,
         lease_token = null, lease_expires_at = null
   where id = n.id;
  return true;
end $$;

revoke all on function public.event_registration_notifications_due(integer),
  public.event_registration_notification_claim(uuid),
  public.event_registration_notification_finish(uuid, uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.event_registration_notifications_due(integer),
  public.event_registration_notification_claim(uuid),
  public.event_registration_notification_finish(uuid, uuid, text, text, text)
  to service_role;

-- 12. Public projection -----------------------------------------------------

-- Append the one new column the registration page needs, keeping the existing
-- column order and the view's security settings.
create or replace view public.public_events as
select
 event.id,event.title,event.description,event.event_type,event.event_date,event.event_time,event.location,event.address,
 event.price_type,event.price_amount,case when event.artist_id is not null and event.rsvp_enabled then null::text else event.rsvp_link end as rsvp_link,
 event.image_url,event.poster_image_url,event.status,event.source_type,
 event.city,event.host,event.recurrence,event.gallery,event.dance_styles,event.venue_id,event.organizer_id,
 event.created_at,event.updated_at,coalesce(taxonomy.terms,'[]'::jsonb) as event_taxonomy_terms,
 event.slug,event.series_id,public.public_event_entities(event.id) as public_entities,
 event.event_types,event.image_urls,event.sublocation,event.neighborhood,event.featured_at,
 event.artist_id,event.rsvp_enabled,event.rsvp_closed,event.rsvp_limit,
 event.dress_code,event.arrival_note,event.accessibility_note,event.age_limit,
 event.registration_open
from public.events event
left join lateral (
 select jsonb_agg(jsonb_build_object('taxonomy_term_id',term.id,'taxonomy_terms',jsonb_build_object(
  'id',term.id,'name',term.name,'slug',term.slug,'category',term.category,'status',term.status
 )) order by term.category,term.name) as terms
 from public.event_taxonomy_terms link join public.taxonomy_terms term on term.id=link.taxonomy_term_id
 where link.event_id=event.id and term.status='active'
) taxonomy on true where event.status='approved';
alter view public.public_events set (security_invoker=false);
revoke all on public.public_events from public;
grant select on public.public_events to anon,authenticated;

notify pgrst, 'reload schema';
commit;
