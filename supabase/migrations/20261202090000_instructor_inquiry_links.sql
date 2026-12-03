-- Session 105: private email links, guest sessions and the transactional outbox.
-- Database only. No Edge function, screen or deployment here.
--
-- Reconciled with 104 (20261202080000_instructor_inquiries.sql):
-- * Tables instructor_inquiries / _messages / _events / _abuse_counters are reused
--   unchanged. Counters gain the scopes replace_site, replace_email, replace_ip and
--   exchange_ip; the table shape already allows any scope.
-- * Guest authority is the session, never a parameter. Every guest RPC re-resolves
--   the session (unexpired, unrevoked, inside the idle limit) and rechecks the
--   inquiry before it calls the 104 core functions.
-- * No client grant exists on any table or function below. The service role is the
--   only caller, exactly as the DJ outbox in 20261201170000_dj_notification_emails.
--
-- Contracts
-- * Every unknown, expired, used or revoked link/session token answers the same
--   jsonb {"status":"invalid"} so a caller cannot tell the cases apart.
-- * The database stores token hashes only. Tokens are derived by the worker from
--   INSTRUCTOR_INQUIRY_LINK_SECRET and handed to _claim as a mapping of inquiry id
--   to token hash; changing that secret invalidates every unsent guest link.
-- * A replacement mail carries one inquiry-scoped link per matching inquiry, so
--   _claim accepts one entry per inquiry and the worker derives each token from
--   "link:" + notificationId + ":" + inquiryId.
-- * Enqueue happens in the transaction of the cause (triggers below), so a mail
--   failure can never erase an inquiry or a message and a retry cannot duplicate a
--   message. Notices carry no content, so a pending notice of the same kind
--   suppresses a second one.
--
-- Timing constants (one place each): link 48 hours, session 7 days absolute and
-- 24 hours idle, lease 5 minutes, 5 attempts, 23 hour cutoff, replacement limits
-- 3 per email per hour, 5 per IP per 10 minutes, 30 per site per 10 minutes.

begin;

-- ------------------------------------------------------------
-- 1. Tables
-- ------------------------------------------------------------

create table public.instructor_inquiry_guest_links (
  id uuid primary key default gen_random_uuid(),
  inquiry_id uuid not null references public.instructor_inquiries (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  purpose text not null default 'access' check (purpose in ('access')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  revoked_at timestamptz
);
create index instructor_inquiry_guest_links_inquiry_idx on public.instructor_inquiry_guest_links (inquiry_id, created_at desc);

create table public.instructor_inquiry_guest_sessions (
  id uuid primary key default gen_random_uuid(),
  inquiry_id uuid not null references public.instructor_inquiries (id) on delete cascade,
  session_hash text not null unique check (session_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index instructor_inquiry_guest_sessions_inquiry_idx on public.instructor_inquiry_guest_sessions (inquiry_id, created_at desc);

-- One outbox row per notice. inquiry_id is null only for guest_replacement.
create table public.instructor_inquiry_notifications (
  id uuid primary key default gen_random_uuid(),
  inquiry_id uuid references public.instructor_inquiries (id) on delete cascade,
  message_seq bigint references public.instructor_inquiry_messages (seq) on delete cascade,
  kind text not null check (kind in ('requester_received', 'provider_new', 'provider_reply', 'requester_reply', 'guest_replacement')),
  facts jsonb not null check (octet_length(facts::text) <= 2048),
  idempotency_key text not null unique,
  status text not null default 'pending' check (status in ('pending', 'leased', 'sent', 'failed', 'suppressed')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  first_attempt_at timestamptz,
  lease_token uuid,
  lease_expires_at timestamptz,
  provider_id text,
  failure text check (failure is null or failure in ('transient', 'ambiguous', 'permanent', 'configuration', 'exhausted', 'superseded')),
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  check (inquiry_id is not null or kind = 'guest_replacement'),
  check (message_seq is null or kind in ('provider_reply', 'requester_reply'))
);
create index instructor_inquiry_notifications_due_idx on public.instructor_inquiry_notifications (next_attempt_at)
  where status in ('pending', 'leased');
-- The two notices that belong to the inquiry itself exist at most once.
create unique index instructor_inquiry_notifications_inquiry_kind_idx
  on public.instructor_inquiry_notifications (inquiry_id, kind)
  where kind in ('requester_received', 'provider_new');
-- A message produces at most one notice of each kind.
create unique index instructor_inquiry_notifications_message_kind_idx
  on public.instructor_inquiry_notifications (message_seq, kind)
  where message_seq is not null;

alter table public.instructor_inquiry_guest_links enable row level security;
alter table public.instructor_inquiry_guest_sessions enable row level security;
alter table public.instructor_inquiry_notifications enable row level security;
revoke all on public.instructor_inquiry_guest_links, public.instructor_inquiry_guest_sessions,
  public.instructor_inquiry_notifications from public, anon, authenticated;

-- ------------------------------------------------------------
-- 2. Internal helpers (no client grants)
-- ------------------------------------------------------------

-- One fixed-order counter hit. Callers must walk their scopes in the same order to
-- keep shared counters deadlock free, as 104 does.
create or replace function public.instructor_inquiry_counter_hit(
  p_scope text, p_key text, p_window timestamptz, p_ceiling integer)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v_attempts integer;
begin
  insert into public.instructor_inquiry_abuse_counters (scope, key, window_start, attempts, expires_at)
  values (p_scope, p_key, p_window, 1, p_window + interval '25 hours')
  on conflict (scope, key, window_start) do update
    set attempts = least(public.instructor_inquiry_abuse_counters.attempts + 1, p_ceiling + 1)
  returning attempts into v_attempts;
  return v_attempts;
end $$;

-- The provider recipient: the verified controller (102) who is still the sole
-- active owner with an active account, of a listing that is not archived. Pausing
-- intake does not change this, so a paused instructor still receives notices.
create or replace function public.instructor_inquiry_notification_provider(p_instructor_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('user_id', m.user_id, 'email', lower(btrim(u.email)))
    from public.instructors i
    join public.entity_members m
      on m.entity_kind = 'instructor' and m.entity_id = i.id
     and m.member_role = 'owner' and m.status = 'active'
    join auth.users u on u.id = m.user_id and nullif(btrim(u.email), '') is not null
   where i.id = p_instructor_id
     and i.status <> 'archived'
     and i.controller_user_id = m.user_id
     and public.account_is_active(m.user_id)
     and (select count(*) from public.entity_members m2
           where m2.entity_kind = 'instructor' and m2.entity_id = i.id
             and m2.member_role = 'owner' and m2.status = 'active') = 1
   limit 1;
$$;

-- Where one notice goes, resolved now. Null means the notice must be suppressed.
create or replace function public.instructor_inquiry_notification_recipient(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  e public.instructor_inquiry_notifications;
  q public.instructor_inquiries;
  v_provider jsonb;
  v_email text;
  v_first uuid;
begin
  select * into e from public.instructor_inquiry_notifications where id = p_id;
  if e.id is null then
    return null;
  end if;

  if e.kind = 'guest_replacement' then
    select value::uuid into v_first from jsonb_array_elements_text(e.facts->'inquiries') limit 1;
    select * into q from public.instructor_inquiries where id = v_first;
    if q.id is null or q.guest_email is null then
      return null;
    end if;
    return jsonb_build_object('target_type', 'guest', 'email', q.guest_email, 'user_id', null);
  end if;

  select * into q from public.instructor_inquiries where id = e.inquiry_id;
  if q.id is null then
    return null;
  end if;

  if e.kind in ('provider_new', 'provider_reply') then
    v_provider := public.instructor_inquiry_notification_provider(q.instructor_id);
    if v_provider is null then
      return null;
    end if;
    return jsonb_build_object('target_type', 'provider', 'email', v_provider->>'email', 'user_id', v_provider->>'user_id');
  end if;

  if q.requester_user_id is not null then
    if not public.account_is_active(q.requester_user_id) then
      return null;
    end if;
    select lower(btrim(u.email)) into v_email from auth.users u
     where u.id = q.requester_user_id and nullif(btrim(u.email), '') is not null;
    if v_email is null then
      return null;
    end if;
    return jsonb_build_object('target_type', 'member', 'email', v_email, 'user_id', q.requester_user_id);
  end if;

  if q.guest_email is null then
    return null;
  end if;
  return jsonb_build_object('target_type', 'guest', 'email', q.guest_email, 'user_id', null);
end $$;

-- Rechecks consent, authority and subject right before sending. A paused instructor
-- still sends; an archived one, a removed owner or a closed thread does not.
create or replace function public.instructor_inquiry_notification_allowed(p_id uuid)
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  e public.instructor_inquiry_notifications;
  q public.instructor_inquiries;
  v_open integer;
begin
  select * into e from public.instructor_inquiry_notifications where id = p_id;
  if e.id is null or public.instructor_inquiry_notification_recipient(p_id) is null then
    return false;
  end if;

  if e.kind = 'guest_replacement' then
    select count(*) into v_open
      from public.instructor_inquiries inquiry
      join public.instructors i on i.id = inquiry.instructor_id
     where inquiry.id in (select value::uuid from jsonb_array_elements_text(e.facts->'inquiries'))
       and inquiry.guest_email is not null and i.status <> 'archived'
       and inquiry.status not in ('declined', 'cancelled', 'completed');
    return v_open = jsonb_array_length(e.facts->'inquiries');
  end if;

  select * into q from public.instructor_inquiries where id = e.inquiry_id;
  if q.id is null then
    return false;
  end if;
  if not exists (select 1 from public.instructors i where i.id = q.instructor_id and i.status <> 'archived') then
    return false;
  end if;
  if e.kind in ('provider_reply', 'requester_reply') and q.status in ('declined', 'cancelled', 'completed') then
    return false;
  end if;
  if e.kind in ('provider_new', 'provider_reply')
     and public.instructor_inquiry_notification_provider(q.instructor_id) is null then
    return false;
  end if;
  return true;
end $$;

-- ------------------------------------------------------------
-- 3. Enqueue in the transaction of the cause
-- ------------------------------------------------------------

create or replace function public.enqueue_instructor_inquiry_notification() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_instructor public.instructors;
  v_kind text;
  v_id uuid;
  v_facts jsonb;
begin
  if tg_table_name = 'instructor_inquiries' then
    select * into v_instructor from public.instructors where id = new.instructor_id;
    if v_instructor.id is null then
      return null;
    end if;
    -- A pending notice of the same kind already covers this inquiry.
    foreach v_kind in array array['requester_received', 'provider_new'] loop
      if not exists (select 1 from public.instructor_inquiry_notifications n
                      where n.inquiry_id = new.id and n.kind = v_kind and n.status = 'pending') then
        v_id := gen_random_uuid();
        v_facts := jsonb_build_object('instructor_id', v_instructor.id, 'instructor_slug', v_instructor.slug,
          'instructor_name', v_instructor.name, 'inquiry_id', new.id, 'kind', v_kind);
        insert into public.instructor_inquiry_notifications (id, inquiry_id, kind, facts, idempotency_key)
        values (v_id, new.id, v_kind, v_facts, 'instructor-inquiry:' || v_id);
      end if;
    end loop;
    return null;
  end if;

  if tg_table_name = 'instructor_inquiry_messages' then
    -- The submit transaction's optional opening message is covered by provider_new.
    if new.author_side = 'requester'
       and exists (select 1 from public.instructor_inquiries inquiry
                    where inquiry.id = new.inquiry_id and inquiry.created_at = new.created_at)
       and not exists (select 1 from public.instructor_inquiry_messages m
                        where m.inquiry_id = new.inquiry_id and m.seq < new.seq) then
      return null;
    end if;
    v_kind := case when new.author_side = 'requester' then 'provider_reply' else 'requester_reply' end;
    if exists (select 1 from public.instructor_inquiry_notifications n
                where n.inquiry_id = new.inquiry_id and n.kind = v_kind and n.status = 'pending') then
      return null;
    end if;
    select i.* into v_instructor
      from public.instructor_inquiries q
      join public.instructors i on i.id = q.instructor_id
     where q.id = new.inquiry_id;
    if v_instructor.id is null then
      return null;
    end if;
    v_id := gen_random_uuid();
    v_facts := jsonb_build_object('instructor_id', v_instructor.id, 'instructor_slug', v_instructor.slug,
      'instructor_name', v_instructor.name, 'inquiry_id', new.inquiry_id, 'kind', v_kind);
    insert into public.instructor_inquiry_notifications (id, inquiry_id, message_seq, kind, facts, idempotency_key)
    values (v_id, new.inquiry_id, new.seq, v_kind, v_facts, 'instructor-inquiry:' || v_id);
  end if;
  return null;
end $$;

create trigger instructor_inquiries_enqueue_notification after insert on public.instructor_inquiries
  for each row execute function public.enqueue_instructor_inquiry_notification();
create trigger instructor_inquiry_messages_enqueue_notification after insert on public.instructor_inquiry_messages
  for each row execute function public.enqueue_instructor_inquiry_notification();

-- ------------------------------------------------------------
-- 4. Outbox RPCs (service role only), copied from the DJ set
-- ------------------------------------------------------------

create or replace function public.instructor_inquiry_notifications_due(p_limit integer default 20)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.instructor_inquiry_notifications
     set status = 'failed', failure = 'exhausted', completed_at = now(), lease_token = null, lease_expires_at = null
   where status in ('pending', 'leased') and (status <> 'leased' or lease_expires_at <= now())
     and (attempts >= 5 or (first_attempt_at is not null and first_attempt_at + interval '23 hours' <= now()));
  return coalesce((select jsonb_agg(id) from (
    select id from public.instructor_inquiry_notifications
     where (status = 'pending' and next_attempt_at <= now() or status = 'leased' and lease_expires_at <= now())
       and attempts < 5 and (first_attempt_at is null or first_attempt_at + interval '23 hours' > now())
     order by next_attempt_at, id limit least(greatest(coalesce(p_limit, 20), 0), 20)) due), '[]'::jsonb);
end $$;

-- Leases one notice and mints its guest links. p_links is the worker's mapping of
-- inquiry id to token hash: one entry for an ordinary guest notice, one entry per
-- inquiry for guest_replacement, empty for a member or provider recipient.
-- The inquiry ids a notice needs links for, so the worker can derive each token
-- hash before it claims: [{inquiry_id, replacement}]. Read only, no lease.
create or replace function public.instructor_inquiry_notification_link_inquiries(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  e public.instructor_inquiry_notifications;
  v_recipient jsonb;
begin
  select * into e from public.instructor_inquiry_notifications where id = p_id;
  if e.id is null then
    return '[]'::jsonb;
  end if;
  v_recipient := public.instructor_inquiry_notification_recipient(p_id);
  if e.kind = 'guest_replacement' then
    return coalesce((select jsonb_agg(jsonb_build_object('inquiry_id', value::uuid, 'replacement', true))
                       from jsonb_array_elements_text(e.facts->'inquiries')), '[]'::jsonb);
  end if;
  if v_recipient is not null and v_recipient->>'target_type' = 'guest' then
    return jsonb_build_array(jsonb_build_object('inquiry_id', e.inquiry_id, 'replacement', false));
  end if;
  return '[]'::jsonb;
end $$;

create or replace function public.instructor_inquiry_notification_claim(
  p_id uuid, p_links jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  e public.instructor_inquiry_notifications;
  v_recipient jsonb;
  v_expected uuid[];
  v_distinct integer;
  v_link jsonb;
  v_links jsonb := '[]'::jsonb;
  v_expires timestamptz := now() + interval '48 hours';
  v_existing timestamptz;
begin
  if p_links is null then
    p_links := '[]'::jsonb;
  end if;
  if jsonb_typeof(p_links) <> 'array' then
    raise exception 'Invalid link set.' using errcode = '22023';
  end if;

  select * into e from public.instructor_inquiry_notifications where id = p_id for update skip locked;
  if e.id is null
     or not ((e.status = 'pending' and e.next_attempt_at <= now())
             or (e.status = 'leased' and e.lease_expires_at <= now()))
     or e.attempts >= 5
     or (e.first_attempt_at is not null and e.first_attempt_at + interval '23 hours' <= now()) then
    return null;
  end if;

  v_recipient := public.instructor_inquiry_notification_recipient(p_id);
  if v_recipient is null or not public.instructor_inquiry_notification_allowed(p_id) then
    update public.instructor_inquiry_notifications
       set status = 'suppressed', failure = 'superseded', completed_at = now(), lease_token = null, lease_expires_at = null
     where id = e.id;
    return null;
  end if;

  if e.kind = 'guest_replacement' then
    select array_agg(value::uuid) into v_expected from jsonb_array_elements_text(e.facts->'inquiries');
  elsif v_recipient->>'target_type' = 'guest' then
    v_expected := array[e.inquiry_id];
  else
    v_expected := array[]::uuid[];
  end if;

  for v_link in select v from jsonb_array_elements(p_links) v loop
    if jsonb_typeof(v_link) <> 'object'
       or v_link->>'token_hash' !~ '^[0-9a-f]{64}$'
       or v_link->>'inquiry_id' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'Invalid link set.' using errcode = '22023';
    end if;
  end loop;

  select count(distinct v->>'inquiry_id') into v_distinct from jsonb_array_elements(p_links) v;
  if jsonb_array_length(p_links) <> coalesce(array_length(v_expected, 1), 0)
     or v_distinct <> jsonb_array_length(p_links)
     or exists (select 1 from jsonb_array_elements(p_links) l
                 where not ((l->>'inquiry_id')::uuid = any (coalesce(v_expected, '{}'::uuid[])))) then
    raise exception 'Invalid link set.' using errcode = '22023';
  end if;

  for v_link in select v from jsonb_array_elements(p_links) v loop
    insert into public.instructor_inquiry_guest_links (inquiry_id, token_hash, purpose, expires_at)
    values ((v_link->>'inquiry_id')::uuid, v_link->>'token_hash', 'access', v_expires)
    on conflict (token_hash) do nothing;
    select expires_at into v_existing from public.instructor_inquiry_guest_links
     where token_hash = v_link->>'token_hash';
    v_links := v_links || jsonb_build_object('inquiry_id', (v_link->>'inquiry_id')::uuid,
      'token_hash', v_link->>'token_hash', 'expires_at', v_existing);
  end loop;

  update public.instructor_inquiry_notifications
     set status = 'leased', attempts = attempts + 1, first_attempt_at = coalesce(first_attempt_at, now()),
         lease_token = gen_random_uuid(), lease_expires_at = now() + interval '5 minutes'
   where id = e.id
  returning * into e;

  return jsonb_build_object('id', e.id, 'token', e.lease_token, 'kind', e.kind,
    'recipient_email', v_recipient->>'email', 'target_type', v_recipient->>'target_type',
    'facts', e.facts, 'idempotency_key', e.idempotency_key, 'links', v_links);
end $$;

create or replace function public.instructor_inquiry_notification_finish(
  p_id uuid, p_token uuid, p_status text, p_provider_id text default null, p_failure text default null)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare
  e public.instructor_inquiry_notifications;
  retry boolean;
begin
  if p_status is null or p_status not in ('sent', 'failed', 'suppressed')
     or (p_failure is not null and p_failure not in ('transient', 'ambiguous', 'permanent', 'configuration', 'exhausted', 'superseded')) then
    raise exception 'Unsupported delivery outcome.' using errcode = '22023';
  end if;
  select * into e from public.instructor_inquiry_notifications where id = p_id for update;
  if e.id is null or e.status <> 'leased' or e.lease_token is distinct from p_token or e.lease_expires_at <= now() then
    return false;
  end if;
  if p_status = 'sent' and nullif(btrim(p_provider_id), '') is null then
    raise exception 'Provider message identity required.' using errcode = '22023';
  end if;
  retry := p_status = 'failed' and p_failure in ('transient', 'ambiguous') and e.attempts < 5
           and now() + interval '15 minutes' < e.first_attempt_at + interval '23 hours';
  update public.instructor_inquiry_notifications
     set status = case when retry then 'pending' else p_status end,
         failure = p_failure, provider_id = left(p_provider_id, 200),
         next_attempt_at = case when retry then now() + interval '15 minutes' else next_attempt_at end,
         completed_at = case when retry then null else now() end, lease_token = null, lease_expires_at = null
   where id = e.id;
  -- A replacement mail replaces the earlier links of the listed inquiries. The
  -- links minted for this notice share its first attempt timestamp, so they
  -- survive even when an earlier attempt inserted them.
  if p_status = 'sent' and e.kind = 'guest_replacement' then
    update public.instructor_inquiry_guest_links l
       set revoked_at = now()
     where l.consumed_at is null and l.revoked_at is null
       and l.created_at < e.first_attempt_at
       and l.inquiry_id in (select value::uuid from jsonb_array_elements_text(e.facts->'inquiries'));
  end if;
  return true;
end $$;

-- ------------------------------------------------------------
-- 5. Guest RPCs (service role only)
-- ------------------------------------------------------------

-- Resolves a session and marks it used. Null is the only answer a bad session gets.
create or replace function public.instructor_inquiry_guest_session_lock(p_session_hash text, p_inquiry_id uuid)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  if p_session_hash is null or p_session_hash !~ '^[0-9a-f]{64}$' or p_inquiry_id is null then
    return null;
  end if;
  select s.id into v_id
    from public.instructor_inquiry_guest_sessions s
    join public.instructor_inquiries q on q.id = s.inquiry_id
   where s.session_hash = p_session_hash
     and s.inquiry_id = p_inquiry_id
     and s.revoked_at is null
     and s.expires_at > now()
     and s.last_used_at > now() - interval '24 hours'
     and q.guest_email is not null
   for update of s;
  if v_id is null then
    return null;
  end if;
  update public.instructor_inquiry_guest_sessions set last_used_at = now() where id = v_id;
  return v_id;
end $$;

-- One statement consumes the link and inserts the session. A second exchange of the
-- same token finds no unconsumed row and answers invalid.
create or replace function public.instructor_inquiry_guest_exchange(
  p_link_hash text, p_session_hash text, p_ip_key text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / 600) * 600);
  v_attempts integer;
  v_link_id uuid;
  v_inquiry_id uuid;
  v_session_id uuid;
  v_inquiry public.instructor_inquiries;
  v_instructor public.instructors;
begin
  if p_link_hash is null or p_link_hash !~ '^[0-9a-f]{64}$'
     or p_session_hash is null or p_session_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('status', 'invalid');
  end if;

  if p_ip_key is not null and p_ip_key ~ '^[0-9a-f]{64}$' then
    v_attempts := public.instructor_inquiry_counter_hit('exchange_ip', p_ip_key, v_window, 10);
    if v_attempts > 10 then
      return jsonb_build_object('status', 'rate_limited',
        'retry_after', greatest(1, ceil(extract(epoch from v_window + interval '10 minutes' - now()))::integer));
    end if;
  end if;

  with consumed as (
    update public.instructor_inquiry_guest_links
       set consumed_at = now()
     where token_hash = p_link_hash and purpose = 'access'
       and consumed_at is null and revoked_at is null and expires_at > now()
    returning id, inquiry_id
  ), inserted as (
    insert into public.instructor_inquiry_guest_sessions (inquiry_id, session_hash, last_used_at, expires_at)
    select inquiry_id, p_session_hash, now(), now() + interval '7 days' from consumed
    on conflict (session_hash) do nothing
    returning id
  )
  select c.id, c.inquiry_id, i.id into v_link_id, v_inquiry_id, v_session_id
    from consumed c left join inserted i on true;

  if v_link_id is null then
    return jsonb_build_object('status', 'invalid');
  end if;
  -- The session hash already exists: put the link back so it stays usable.
  if v_session_id is null then
    update public.instructor_inquiry_guest_links set consumed_at = null where id = v_link_id;
    return jsonb_build_object('status', 'invalid');
  end if;

  select * into v_inquiry from public.instructor_inquiries where id = v_inquiry_id;
  select * into v_instructor from public.instructors where id = v_inquiry.instructor_id;
  return jsonb_build_object('status', 'ok', 'inquiry_id', v_inquiry.id,
    'instructor_id', v_instructor.id, 'instructor_slug', v_instructor.slug, 'instructor_name', v_instructor.name);
end $$;

create or replace function public.instructor_inquiry_guest_read(p_session_hash text, p_inquiry_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if public.instructor_inquiry_guest_session_lock(p_session_hash, p_inquiry_id) is null then
    return jsonb_build_object('status', 'invalid');
  end if;
  return public.instructor_inquiry_json(p_inquiry_id, 'requester', true);
end $$;

create or replace function public.instructor_inquiry_guest_reply(
  p_session_hash text, p_inquiry_id uuid, p_body text, p_client_key uuid default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if public.instructor_inquiry_guest_session_lock(p_session_hash, p_inquiry_id) is null then
    return jsonb_build_object('status', 'invalid');
  end if;
  perform public.instructor_inquiry_post(p_inquiry_id, 'requester', 'requester', null, p_body, p_client_key);
  return public.instructor_inquiry_json(p_inquiry_id, 'requester', true);
end $$;

create or replace function public.instructor_inquiry_guest_cancel(p_session_hash text, p_inquiry_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if public.instructor_inquiry_guest_session_lock(p_session_hash, p_inquiry_id) is null then
    return jsonb_build_object('status', 'invalid');
  end if;
  perform public.instructor_inquiry_transition(p_inquiry_id, 'cancelled', 'requester', 'requester', null);
  return public.instructor_inquiry_json(p_inquiry_id, 'requester', true);
end $$;

create or replace function public.instructor_inquiry_guest_signout(
  p_session_hash text, p_inquiry_id uuid, p_all boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  v_id := public.instructor_inquiry_guest_session_lock(p_session_hash, p_inquiry_id);
  if v_id is null then
    return jsonb_build_object('status', 'invalid');
  end if;
  if p_all then
    update public.instructor_inquiry_guest_sessions set revoked_at = now()
     where inquiry_id = p_inquiry_id and revoked_at is null;
  else
    update public.instructor_inquiry_guest_sessions set revoked_at = now() where id = v_id;
  end if;
  return jsonb_build_object('status', 'ok');
end $$;

-- Always answers the same shape, matched or not. Mail only ever goes to the stored
-- address; the typed address is used to find the stored thread and nothing else.
create or replace function public.instructor_inquiry_guest_replace(
  p_email text, p_email_key text, p_ip_key text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_email text := lower(nullif(btrim(p_email), ''));
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / 600) * 600);
  v_scope text;
  v_key text;
  v_ceiling integer;
  v_window_start timestamptz;
  v_used integer;
  v_limited boolean := false;
  v_retry integer := 600;
  v_ids uuid[];
  v_instructor public.instructors;
  v_id uuid;
  v_facts jsonb;
begin
  if v_email is null or length(v_email) > 254
     or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     or p_email_key is null or p_email_key !~ '^[0-9a-f]{64}$'
     or p_ip_key is null or p_ip_key !~ '^[0-9a-f]{64}$' then
    raise exception 'Enter a valid email address.' using errcode = '22023';
  end if;

  delete from public.instructor_inquiry_abuse_counters where expires_at <= now();
  -- Fixed order serializes the shared counters without deadlocks.
  foreach v_scope in array array['replace_site', 'replace_email', 'replace_ip'] loop
    v_key := case v_scope when 'replace_site' then 'site' when 'replace_email' then p_email_key else p_ip_key end;
    v_ceiling := case v_scope when 'replace_site' then 30 when 'replace_email' then 3 else 5 end;
    v_window_start := case v_scope when 'replace_email' then date_trunc('hour', now()) else v_window end;
    v_used := public.instructor_inquiry_counter_hit(v_scope, v_key, v_window_start, v_ceiling);
    if v_used > v_ceiling then
      v_limited := true;
      v_retry := least(v_retry, greatest(1, ceil(extract(epoch from v_window_start
        + (case v_scope when 'replace_email' then interval '1 hour' else interval '10 minutes' end) - now()))::integer));
    end if;
  end loop;
  if v_limited then
    return jsonb_build_object('status', 'rate_limited', 'retry_after', v_retry);
  end if;

  select array_agg(q.id order by q.created_at desc, q.id) into v_ids from (
    select id, instructor_id, created_at from public.instructor_inquiries
     where lower(guest_email) = v_email and guest_email is not null
       and status not in ('declined', 'cancelled', 'completed')
     order by created_at desc, id
     limit 5) q;
  if v_ids is not null then
    select i.* into v_instructor
      from public.instructor_inquiries q
      join public.instructors i on i.id = q.instructor_id
     where q.id = v_ids[1];
    v_facts := jsonb_build_object('instructor_id', v_instructor.id, 'instructor_slug', v_instructor.slug,
      'instructor_name', v_instructor.name, 'inquiries', to_jsonb(v_ids), 'kind', 'guest_replacement');
    v_id := gen_random_uuid();
    insert into public.instructor_inquiry_notifications (id, kind, facts, idempotency_key)
    values (v_id, 'guest_replacement', v_facts, 'instructor-inquiry:' || v_id);
  end if;
  return jsonb_build_object('status', 'ok');
end $$;

-- ------------------------------------------------------------
-- 6. Grants
-- ------------------------------------------------------------

revoke all on function
  public.instructor_inquiry_counter_hit(text, text, timestamptz, integer),
  public.instructor_inquiry_notification_provider(uuid),
  public.instructor_inquiry_notification_recipient(uuid),
  public.enqueue_instructor_inquiry_notification(),
  public.instructor_inquiry_notifications_due(integer),
  public.instructor_inquiry_notification_claim(uuid, jsonb),
  public.instructor_inquiry_notification_link_inquiries(uuid),
  public.instructor_inquiry_notification_allowed(uuid),
  public.instructor_inquiry_notification_finish(uuid, uuid, text, text, text),
  public.instructor_inquiry_guest_session_lock(text, uuid),
  public.instructor_inquiry_guest_exchange(text, text, text),
  public.instructor_inquiry_guest_read(text, uuid),
  public.instructor_inquiry_guest_reply(text, uuid, text, uuid),
  public.instructor_inquiry_guest_cancel(text, uuid),
  public.instructor_inquiry_guest_signout(text, uuid, boolean),
  public.instructor_inquiry_guest_replace(text, text, text)
from public, anon, authenticated;

grant execute on function
  public.instructor_inquiry_notifications_due(integer),
  public.instructor_inquiry_notification_claim(uuid, jsonb),
  public.instructor_inquiry_notification_link_inquiries(uuid),
  public.instructor_inquiry_notification_allowed(uuid),
  public.instructor_inquiry_notification_finish(uuid, uuid, text, text, text),
  public.instructor_inquiry_guest_exchange(text, text, text),
  public.instructor_inquiry_guest_read(text, uuid),
  public.instructor_inquiry_guest_reply(text, uuid, text, uuid),
  public.instructor_inquiry_guest_cancel(text, uuid),
  public.instructor_inquiry_guest_signout(text, uuid, boolean),
  public.instructor_inquiry_guest_replace(text, text, text)
to service_role;

notify pgrst, 'reload schema';
commit;