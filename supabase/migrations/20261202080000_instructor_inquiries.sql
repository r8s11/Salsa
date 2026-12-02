-- Session 104: private instructor inquiries, messages and status history.
-- Database only: no Edge intake, email, guest links, screens or delegation yet.
--
-- Reconciled with 102 (20261202040000_instructor_teaching_offers.sql):
-- * Accepting state: public.instructor_intake_effective(id) = 'open' (wrapped,
--   not copied). It already requires an active listing and an active verified
--   controller.
-- * Vocabularies: service keys and level keys as in instructor_offers;
--   style IDs from taxonomy_terms (category dance_style, active).
-- * Verified controller: instructors.controller_user_id (admin-set). Provider
--   authority here also requires that the controller is an active owner of the
--   listing, and new inquiries require exactly one active owner.
--
-- Contracts
-- * No RPC returns an email address. Guest emails stay in the table for 105.
-- * Every status change goes through instructor_inquiry_transition; a refused
--   move raises 55000. Callers without rights get the same P0002
--   'Inquiry not found.' as a missing ID.
-- * Account deletion: requester_user_id is ON DELETE SET NULL, so the provider
--   keeps the thread and the requester loses access.

begin;

-- ------------------------------------------------------------
-- 1. Tables
-- ------------------------------------------------------------

create table public.instructor_inquiries (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  offer_id uuid references public.instructor_offers (id) on delete set null,
  requester_user_id uuid references auth.users (id) on delete set null,
  guest_email text check (guest_email is null or (guest_email = lower(guest_email) and length(guest_email) <= 254
    and guest_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
  email_key text not null check (email_key ~ '^[0-9a-f]{64}$'),
  requester_name text not null check (length(btrim(requester_name)) between 1 and 120),
  service text not null check (service in ('private_lesson', 'group_class', 'workshop', 'corporate_event',
    'wedding_preparation', 'virtual_lesson', 'social_instruction', 'custom')),
  style_id uuid references public.taxonomy_terms (id) on delete set null,
  level text check (level is null or level in ('beginner', 'intermediate', 'advanced', 'all_levels')),
  participants integer not null check (participants between 1 and 100),
  preferred_date date,
  preferred_time time,
  time_zone text,
  format text not null check (format in ('in_person', 'virtual', 'either')),
  location text check (location is null or length(btrim(location)) between 1 and 200),
  budget_note text check (budget_note is null or length(btrim(budget_note)) between 1 and 80),
  status text not null default 'new'
    check (status in ('new', 'viewed', 'responded', 'accepted', 'declined', 'completed', 'cancelled')),
  viewed_at timestamptz,
  first_response_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (preferred_time is null or time_zone is not null),
  check (format = 'virtual' or location is not null)
);
create index instructor_inquiries_instructor_idx on public.instructor_inquiries (instructor_id, created_at desc, id);
create index instructor_inquiries_requester_idx on public.instructor_inquiries (requester_user_id, created_at desc, id);
create index instructor_inquiries_guest_email_idx on public.instructor_inquiries (lower(guest_email));

create table public.instructor_inquiry_messages (
  seq bigint generated always as identity primary key,
  inquiry_id uuid not null references public.instructor_inquiries (id) on delete cascade,
  author_side text not null check (author_side in ('requester', 'provider')),
  author_role text not null check (author_role in ('requester', 'instructor', 'delegate')),
  author_user_id uuid references auth.users (id) on delete set null,
  body text not null check (length(btrim(body)) between 1 and 2000),
  client_key uuid,
  created_at timestamptz not null default now(),
  unique (inquiry_id, client_key)
);
create index instructor_inquiry_messages_inquiry_idx on public.instructor_inquiry_messages (inquiry_id, seq);

create table public.instructor_inquiry_events (
  seq bigint generated always as identity primary key,
  inquiry_id uuid not null references public.instructor_inquiries (id) on delete cascade,
  from_status text,
  to_status text not null,
  actor_side text not null check (actor_side in ('requester', 'provider', 'system')),
  actor_role text not null check (actor_role in ('requester', 'instructor', 'delegate', 'system')),
  actor_user_id uuid references auth.users (id) on delete set null,
  message_seq bigint references public.instructor_inquiry_messages (seq) on delete set null,
  created_at timestamptz not null default now()
);
create index instructor_inquiry_events_inquiry_idx on public.instructor_inquiry_events (inquiry_id, seq);

create table public.instructor_inquiry_abuse_counters (
  scope text not null,
  key text not null,
  window_start timestamptz not null,
  attempts integer not null,
  expires_at timestamptz not null,
  primary key (scope, key, window_start)
);

alter table public.instructor_inquiries enable row level security;
alter table public.instructor_inquiry_messages enable row level security;
alter table public.instructor_inquiry_events enable row level security;
alter table public.instructor_inquiry_abuse_counters enable row level security;
revoke all on public.instructor_inquiries, public.instructor_inquiry_messages, public.instructor_inquiry_events,
  public.instructor_inquiry_abuse_counters from public, anon, authenticated;

-- ------------------------------------------------------------
-- 2. Internal helpers (no client grants)
-- ------------------------------------------------------------

-- The single place that decides provider-side authority. Session 107 extends it
-- with per-inquiry delegates. Today: the verified controller, with an active
-- account, who is still an active owner of a listing that is not archived.
create or replace function public.instructor_inquiry_provider_role(p_instructor_id uuid, p_uid uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select 'instructor'
    from public.instructors i
   where i.id = p_instructor_id and p_uid is not null and i.status <> 'archived'
     and i.controller_user_id = p_uid
     and public.account_is_active(p_uid)
     and exists (select 1 from public.entity_members m
                  where m.entity_kind = 'instructor' and m.entity_id = i.id and m.user_id = p_uid
                    and m.member_role = 'owner' and m.status = 'active');
$$;

-- New inquiries: accepting (102), exactly one active owner with an active
-- account, and that owner is the verified controller.
create or replace function public.instructor_inquiry_available(p_instructor_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(public.instructor_intake_effective(p_instructor_id), 'off') = 'open'
     and (select count(*) from public.entity_members m
           where m.entity_kind = 'instructor' and m.entity_id = p_instructor_id
             and m.member_role = 'owner' and m.status = 'active') = 1
     and exists (select 1 from public.entity_members m join public.instructors i on i.id = m.entity_id
                  where m.entity_kind = 'instructor' and m.entity_id = p_instructor_id
                    and m.member_role = 'owner' and m.status = 'active'
                    and m.user_id = i.controller_user_id and public.account_is_active(m.user_id));
$$;

create or replace function public.instructor_inquiry_not_found()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  raise exception 'Inquiry not found.' using errcode = 'P0002';
end $$;

-- Body rules shared by every message: 1-2000 characters, no control characters
-- other than tab/newline, at most two links.
create or replace function public.instructor_inquiry_check_body(p_body text)
returns text language plpgsql immutable security definer set search_path = public, pg_temp as $$
declare v text := btrim(p_body);
begin
  if v is null or length(v) not between 1 and 2000 then
    raise exception 'Write a message of up to 2000 characters.' using errcode = '22023';
  end if;
  if v ~ E'[\\x01-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F]' then
    raise exception 'Remove unsupported characters from the message.' using errcode = '22023';
  end if;
  if (select count(*) from regexp_matches(v, '(https?://|www\.)', 'gi')) > 2 then
    raise exception 'A message can include at most two links.' using errcode = '22023';
  end if;
  return v;
end $$;

-- Every status change. Locks the row, checks the matrix for the actor, then
-- updates the inquiry and appends one event so each event's from = previous to.
create or replace function public.instructor_inquiry_transition(
  p_inquiry_id uuid, p_to text, p_side text, p_role text, p_actor uuid, p_message_seq bigint default null)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_from text;
  v_ok boolean;
begin
  select status into v_from from public.instructor_inquiries where id = p_inquiry_id for update;
  if v_from is null then
    perform public.instructor_inquiry_not_found();
  end if;
  v_ok := case p_to
    when 'viewed' then p_side = 'provider' and v_from = 'new'
    when 'responded' then p_side = 'provider' and v_from in ('new', 'viewed')
    when 'accepted' then p_side = 'provider' and v_from = 'responded'
    when 'declined' then p_side = 'provider' and v_from = 'responded'
    when 'completed' then p_side = 'provider' and p_role = 'instructor' and v_from = 'accepted'
    when 'cancelled' then (p_side = 'requester' or (p_side = 'provider' and p_role = 'instructor'))
                          and v_from in ('new', 'viewed', 'responded', 'accepted')
    else false end;
  if not v_ok then
    raise exception 'This inquiry cannot move from % to %.', v_from, coalesce(p_to, 'that status') using errcode = '55000';
  end if;
  with changed as (
    update public.instructor_inquiries set
      status = p_to,
      viewed_at = case when p_to = 'viewed' then coalesce(viewed_at, now()) else viewed_at end,
      first_response_at = case when p_to = 'responded' then coalesce(first_response_at, now()) else first_response_at end,
      closed_at = case when p_to in ('declined', 'cancelled', 'completed') then now() else closed_at end,
      updated_at = now()
     where id = p_inquiry_id
    returning id)
  insert into public.instructor_inquiry_events (inquiry_id, from_status, to_status, actor_side, actor_role, actor_user_id, message_seq)
  select id, v_from, p_to, p_side, p_role, p_actor, p_message_seq from changed;
  return p_to;
end $$;

-- Stores one message. A repeated client_key returns the stored message. A
-- provider reply moves new/viewed to responded; nothing ever regresses.
create or replace function public.instructor_inquiry_post(
  p_inquiry_id uuid, p_side text, p_role text, p_actor uuid, p_body text, p_client_key uuid)
returns bigint language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_status text;
  v_body text;
  v_seq bigint;
begin
  select status into v_status from public.instructor_inquiries where id = p_inquiry_id for update;
  if v_status is null then
    perform public.instructor_inquiry_not_found();
  end if;
  if p_client_key is not null then
    select seq into v_seq from public.instructor_inquiry_messages where inquiry_id = p_inquiry_id and client_key = p_client_key;
    if v_seq is not null then
      return v_seq;
    end if;
  end if;
  if v_status in ('declined', 'cancelled', 'completed') then
    raise exception 'This inquiry is closed.' using errcode = '55000';
  end if;
  v_body := public.instructor_inquiry_check_body(p_body);
  if (select count(*) from public.instructor_inquiry_messages where inquiry_id = p_inquiry_id) >= 100 then
    raise exception 'This conversation has reached its message limit.' using errcode = '22023';
  end if;
  if (select count(*) from public.instructor_inquiry_messages
       where inquiry_id = p_inquiry_id and author_side = p_side and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Too many messages in the last hour. Try again later.' using errcode = '22023';
  end if;
  insert into public.instructor_inquiry_messages (inquiry_id, author_side, author_role, author_user_id, body, client_key)
  values (p_inquiry_id, p_side, p_role, p_actor, v_body, p_client_key)
  returning seq into v_seq;
  update public.instructor_inquiries set updated_at = now() where id = p_inquiry_id;
  if p_side = 'provider' and v_status in ('new', 'viewed') then
    perform public.instructor_inquiry_transition(p_inquiry_id, 'responded', p_side, p_role, p_actor, v_seq);
  end if;
  return v_seq;
end $$;

-- One inquiry for one side. Never includes an email address.
create or replace function public.instructor_inquiry_json(p_inquiry_id uuid, p_side text, p_detail boolean)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
      'id', q.id, 'status', q.status,
      'instructor', jsonb_build_object('id', i.id, 'name', i.name, 'slug', i.slug),
      'requester_name', q.requester_name,
      'service', q.service, 'offer_id', q.offer_id,
      'style', case when t.id is null then null else jsonb_build_object('id', t.id, 'name', t.name, 'slug', t.slug) end,
      'level', q.level, 'participants', q.participants,
      'preferred_date', q.preferred_date, 'preferred_time', to_char(q.preferred_time, 'HH24:MI'), 'time_zone', q.time_zone,
      'format', q.format, 'location', q.location, 'budget_note', q.budget_note,
      'viewed_at', q.viewed_at, 'first_response_at', q.first_response_at, 'closed_at', q.closed_at,
      'created_at', q.created_at, 'updated_at', q.updated_at,
      'message_count', (select count(*) from public.instructor_inquiry_messages m where m.inquiry_id = q.id))
    || case when not p_detail then '{}'::jsonb else jsonb_build_object(
      'messages', coalesce((select jsonb_agg(jsonb_build_object(
          'seq', m.seq, 'side', m.author_side, 'role', m.author_role,
          'author', case when m.author_side = 'requester' then q.requester_name else i.name end,
          'mine', m.author_side = p_side,
          'body', m.body, 'created_at', m.created_at) order by m.seq)
        from public.instructor_inquiry_messages m where m.inquiry_id = q.id), '[]'::jsonb),
      'events', coalesce((select jsonb_agg(jsonb_build_object(
          'seq', e.seq, 'from', e.from_status, 'to', e.to_status, 'actor_side', e.actor_side, 'actor_role', e.actor_role,
          'created_at', e.created_at) order by e.seq)
        from public.instructor_inquiry_events e where e.inquiry_id = q.id), '[]'::jsonb)) end
    from public.instructor_inquiries q
    join public.instructors i on i.id = q.instructor_id
    left join public.taxonomy_terms t on t.id = q.style_id
   where q.id = p_inquiry_id;
$$;

-- Resolves the caller's right to an inquiry, or raises the shared not-found.
create or replace function public.instructor_inquiry_requester_lock(p_inquiry_id uuid)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v uuid;
begin
  select id into v from public.instructor_inquiries
   where id = p_inquiry_id and requester_user_id = auth.uid()
     and auth.uid() is not null and public.account_is_active(auth.uid());
  if v is null then
    perform public.instructor_inquiry_not_found();
  end if;
  return v;
end $$;

create or replace function public.instructor_inquiry_provider_lock(p_inquiry_id uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_role text;
begin
  select public.instructor_inquiry_provider_role(q.instructor_id, auth.uid()) into v_role
    from public.instructor_inquiries q where q.id = p_inquiry_id;
  if v_role is null then
    perform public.instructor_inquiry_not_found();
  end if;
  return v_role;
end $$;

-- ------------------------------------------------------------
-- 3. Intake (service role only)
-- ------------------------------------------------------------

create or replace function public.instructor_inquiry_submit(
  p_slug text, p_name text, p_email text, p_service text, p_style_id uuid, p_level text, p_participants integer,
  p_preferred_date date, p_preferred_time time, p_time_zone text, p_format text, p_location text, p_budget_note text,
  p_details text, p_offer_id uuid, p_ip_key text, p_email_key text, p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  i public.instructors;
  v_email text := lower(nullif(btrim(p_email), ''));
  v_zone text := nullif(btrim(p_time_zone), '');
  v_details text := nullif(btrim(p_details), '');
  v_id uuid;
  w timestamptz;
  s text;
  k text;
  v_ceiling integer;
  v_used integer;
  v_limited boolean := false;
  v_window timestamptz;
begin
  -- 1. Validate.
  if p_name is null or length(btrim(p_name)) not between 1 and 120
     or (p_user_id is null and v_email is null)
     or (v_email is not null and (length(v_email) > 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'))
     or p_service is null or p_service not in ('private_lesson', 'group_class', 'workshop', 'corporate_event',
       'wedding_preparation', 'virtual_lesson', 'social_instruction', 'custom')
     or (p_level is not null and p_level not in ('beginner', 'intermediate', 'advanced', 'all_levels'))
     or p_participants is null or p_participants not between 1 and 100
     or (p_preferred_date is not null and (p_preferred_date < current_date - 1 or p_preferred_date > current_date + 730))
     or (p_preferred_time is not null and v_zone is null)
     or (v_zone is not null and not exists (select 1 from pg_timezone_names z where z.name = v_zone))
     or p_format is null or p_format not in ('in_person', 'virtual', 'either')
     or (p_format <> 'virtual' and (p_location is null or length(btrim(p_location)) not between 1 and 200))
     or (p_location is not null and length(btrim(p_location)) > 200)
     or (p_budget_note is not null and length(btrim(p_budget_note)) > 80)
     or p_ip_key is null or p_ip_key !~ '^[0-9a-f]{64}$' or p_email_key is null or p_email_key !~ '^[0-9a-f]{64}$'
     or (p_style_id is not null and not exists (select 1 from public.taxonomy_terms t
           where t.id = p_style_id and t.category = 'dance_style' and t.status = 'active'))
     or (p_user_id is not null and not public.account_is_active(p_user_id)) then
    raise exception 'Enter valid inquiry details.' using errcode = '22023';
  end if;
  if v_details is not null then
    perform public.instructor_inquiry_check_body(v_details);
  end if;

  -- 2. Limits, before availability so a paused and an unknown listing look alike.
  select * into i from public.instructors where slug = p_slug and status = 'active';
  w := to_timestamp(floor(extract(epoch from now()) / 600) * 600);
  delete from public.instructor_inquiry_abuse_counters where expires_at <= now();
  -- Fixed order serializes shared counters without deadlocks.
  foreach s in array array['site', 'instructor_day', 'ip', 'email', 'user'] loop
    continue when s = 'user' and p_user_id is null;
    k := case s when 'site' then 'site'
                when 'instructor_day' then encode(sha256(convert_to(coalesce(i.id::text, 'unknown'), 'UTF8')), 'hex')
                when 'ip' then p_ip_key
                when 'email' then p_email_key
                else encode(sha256(convert_to(p_user_id::text, 'UTF8')), 'hex') end;
    v_ceiling := case s when 'site' then 300 when 'instructor_day' then 20 when 'ip' then 5 else 3 end;
    v_window := case s when 'instructor_day' then date_trunc('day', now()) else w end;
    insert into public.instructor_inquiry_abuse_counters (scope, key, window_start, attempts, expires_at)
      values (s, k, v_window, 1, v_window + interval '25 hours')
      on conflict (scope, key, window_start) do update
        set attempts = least(public.instructor_inquiry_abuse_counters.attempts + 1, v_ceiling + 1)
      returning attempts into v_used;
    v_limited := v_limited or v_used > v_ceiling;
  end loop;
  if v_limited then
    return jsonb_build_object('status', 'rate_limited',
      'retry_after', greatest(1, ceil(extract(epoch from w + interval '10 minutes' - now()))::integer));
  end if;

  -- 3. Availability and ownership.
  if i.id is null or not public.instructor_inquiry_available(i.id) then
    return jsonb_build_object('status', 'unavailable');
  end if;
  if p_offer_id is not null and not exists (select 1 from public.instructor_offers o where o.id = p_offer_id and o.instructor_id = i.id) then
    raise exception 'Enter valid inquiry details.' using errcode = '22023';
  end if;

  -- 4. One inquiry per sender and instructor per day; a repeat is acknowledged.
  if exists (select 1 from public.instructor_inquiries q
              where q.instructor_id = i.id and q.created_at > now() - interval '24 hours'
                and (q.email_key = p_email_key or (p_user_id is not null and q.requester_user_id = p_user_id))) then
    return jsonb_build_object('status', 'received', 'deliver', false,
      'instructor_id', i.id, 'instructor_slug', i.slug, 'instructor_name', i.name);
  end if;

  -- 5. Store.
  insert into public.instructor_inquiries (instructor_id, offer_id, requester_user_id, guest_email, email_key, requester_name,
    service, style_id, level, participants, preferred_date, preferred_time, time_zone, format, location, budget_note)
  values (i.id, p_offer_id, p_user_id, case when p_user_id is null then v_email end, p_email_key, btrim(p_name),
    p_service, p_style_id, p_level, p_participants, p_preferred_date, p_preferred_time, v_zone, p_format,
    nullif(btrim(p_location), ''), nullif(btrim(p_budget_note), ''))
  returning id into v_id;
  insert into public.instructor_inquiry_events (inquiry_id, from_status, to_status, actor_side, actor_role, actor_user_id)
  values (v_id, null, 'new', case when p_user_id is null then 'system' else 'requester' end,
    case when p_user_id is null then 'system' else 'requester' end, p_user_id);
  if v_details is not null then
    perform public.instructor_inquiry_post(v_id, 'requester', 'requester', p_user_id, v_details, null);
  end if;
  return jsonb_build_object('status', 'received', 'deliver', true, 'inquiry_id', v_id,
    'instructor_id', i.id, 'instructor_slug', i.slug, 'instructor_name', i.name);
end $$;

-- ------------------------------------------------------------
-- 4. Requester side (signed-in members)
-- ------------------------------------------------------------

create or replace function public.my_instructor_inquiries(
  p_before_created timestamptz default null, p_before_id uuid default null, p_limit integer default 20)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if p_limit is null or p_limit not between 1 and 50 or ((p_before_created is null) <> (p_before_id is null)) then
    raise exception 'Invalid page' using errcode = '22023';
  end if;
  if auth.uid() is null or not public.account_is_active(auth.uid()) then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(public.instructor_inquiry_json(q.id, 'requester', false) order by q.created_at desc, q.id desc)
      from (select id, created_at from public.instructor_inquiries
             where requester_user_id = auth.uid()
               and (p_before_created is null or (created_at, id) < (p_before_created, p_before_id))
             order by created_at desc, id desc limit p_limit) q), '[]'::jsonb);
end $$;

create or replace function public.my_instructor_inquiry(p_inquiry_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.instructor_inquiry_requester_lock(p_inquiry_id);
  return public.instructor_inquiry_json(p_inquiry_id, 'requester', true);
end $$;

create or replace function public.my_instructor_inquiry_reply(p_inquiry_id uuid, p_body text, p_client_key uuid default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.instructor_inquiry_requester_lock(p_inquiry_id);
  perform public.instructor_inquiry_post(p_inquiry_id, 'requester', 'requester', auth.uid(), p_body, p_client_key);
  return public.instructor_inquiry_json(p_inquiry_id, 'requester', true);
end $$;

create or replace function public.my_instructor_inquiry_cancel(p_inquiry_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.instructor_inquiry_requester_lock(p_inquiry_id);
  perform public.instructor_inquiry_transition(p_inquiry_id, 'cancelled', 'requester', 'requester', auth.uid());
  return public.instructor_inquiry_json(p_inquiry_id, 'requester', true);
end $$;

-- ------------------------------------------------------------
-- 5. Provider side (verified controller)
-- ------------------------------------------------------------

create or replace function public.instructor_inquiry_inbox(
  p_instructor_id uuid, p_status text default null,
  p_before_created timestamptz default null, p_before_id uuid default null, p_limit integer default 20)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if p_limit is null or p_limit not between 1 and 50 or ((p_before_created is null) <> (p_before_id is null))
     or (p_status is not null and p_status not in ('new', 'viewed', 'responded', 'accepted', 'declined', 'completed', 'cancelled')) then
    raise exception 'Invalid page' using errcode = '22023';
  end if;
  if public.instructor_inquiry_provider_role(p_instructor_id, auth.uid()) is null then
    perform public.instructor_inquiry_not_found();
  end if;
  return coalesce((
    select jsonb_agg(public.instructor_inquiry_json(q.id, 'provider', false) order by q.created_at desc, q.id desc)
      from (select id, created_at from public.instructor_inquiries
             where instructor_id = p_instructor_id and (p_status is null or status = p_status)
               and (p_before_created is null or (created_at, id) < (p_before_created, p_before_id))
             order by created_at desc, id desc limit p_limit) q), '[]'::jsonb);
end $$;

-- The first provider read marks the inquiry viewed; later reads change nothing.
create or replace function public.instructor_inquiry_read(p_inquiry_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_role text := public.instructor_inquiry_provider_lock(p_inquiry_id);
begin
  if (select status from public.instructor_inquiries where id = p_inquiry_id for update) = 'new' then
    perform public.instructor_inquiry_transition(p_inquiry_id, 'viewed', 'provider', v_role, auth.uid());
  end if;
  return public.instructor_inquiry_json(p_inquiry_id, 'provider', true);
end $$;

create or replace function public.instructor_inquiry_reply(p_inquiry_id uuid, p_body text, p_client_key uuid default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_role text := public.instructor_inquiry_provider_lock(p_inquiry_id);
begin
  perform public.instructor_inquiry_post(p_inquiry_id, 'provider', v_role, auth.uid(), p_body, p_client_key);
  return public.instructor_inquiry_json(p_inquiry_id, 'provider', true);
end $$;

create or replace function public.instructor_inquiry_set_status(p_inquiry_id uuid, p_status text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_role text := public.instructor_inquiry_provider_lock(p_inquiry_id);
begin
  if p_status is null or p_status not in ('accepted', 'declined', 'completed', 'cancelled') then
    raise exception 'Unknown inquiry status.' using errcode = '22023';
  end if;
  perform public.instructor_inquiry_transition(p_inquiry_id, p_status, 'provider', v_role, auth.uid());
  return public.instructor_inquiry_json(p_inquiry_id, 'provider', true);
end $$;

-- ------------------------------------------------------------
-- 6. Grants
-- ------------------------------------------------------------

revoke all on function
  public.instructor_inquiry_provider_role(uuid, uuid), public.instructor_inquiry_available(uuid),
  public.instructor_inquiry_not_found(), public.instructor_inquiry_check_body(text),
  public.instructor_inquiry_transition(uuid, text, text, text, uuid, bigint),
  public.instructor_inquiry_post(uuid, text, text, uuid, text, uuid),
  public.instructor_inquiry_json(uuid, text, boolean),
  public.instructor_inquiry_requester_lock(uuid), public.instructor_inquiry_provider_lock(uuid),
  public.instructor_inquiry_submit(text, text, text, text, uuid, text, integer, date, time, text, text, text, text, text, uuid, text, text, uuid),
  public.my_instructor_inquiries(timestamptz, uuid, integer), public.my_instructor_inquiry(uuid),
  public.my_instructor_inquiry_reply(uuid, text, uuid), public.my_instructor_inquiry_cancel(uuid),
  public.instructor_inquiry_inbox(uuid, text, timestamptz, uuid, integer), public.instructor_inquiry_read(uuid),
  public.instructor_inquiry_reply(uuid, text, uuid), public.instructor_inquiry_set_status(uuid, text)
from public, anon, authenticated;

grant execute on function
  public.instructor_inquiry_submit(text, text, text, text, uuid, text, integer, date, time, text, text, text, text, text, uuid, text, text, uuid)
to service_role;

grant execute on function
  public.my_instructor_inquiries(timestamptz, uuid, integer), public.my_instructor_inquiry(uuid),
  public.my_instructor_inquiry_reply(uuid, text, uuid), public.my_instructor_inquiry_cancel(uuid),
  public.instructor_inquiry_inbox(uuid, text, timestamptz, uuid, integer), public.instructor_inquiry_read(uuid),
  public.instructor_inquiry_reply(uuid, text, uuid), public.instructor_inquiry_set_status(uuid, text)
to authenticated;

notify pgrst, 'reload schema';
commit;
