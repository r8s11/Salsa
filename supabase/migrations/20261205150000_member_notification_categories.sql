-- Session 122 — category preferences, one-click unsubscribe and a safe
-- engagement outbox. Reuses the existing contract: profiles.notification_prefs
-- (jsonb, default off) and the member_email_tokens tombstone pattern from
-- 20261110000000_member_weekly_digest.sql. No parallel preference store.
--
-- Transactional mail (guest access links, a reply in a thread the user is in)
-- is not governed by these categories; it still honours deactivation and
-- revocation through the existing inquiry outbox.

begin;

create table if not exists public.member_notification_tokens (
  token uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  category text not null check (category in (
    'instructor_announcements', 'instructor_workshops', 'instructor_availability',
    'instructor_affiliation', 'lesson_reminders'
  )),
  used_at timestamptz,
  created_at timestamptz not null default clock_timestamp()
);
create unique index if not exists member_notification_one_active_token
  on public.member_notification_tokens (profile_id, category) where used_at is null;
create index if not exists member_notification_tokens_profile
  on public.member_notification_tokens (profile_id);

create table if not exists public.member_engagement_notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  category text not null check (category in (
    'instructor_announcements', 'instructor_workshops', 'instructor_availability',
    'instructor_affiliation', 'lesson_reminders'
  )),
  change_id text not null,
  facts jsonb not null check (octet_length(facts::text) <= 2048),
  status text not null default 'pending'
    check (status in ('pending', 'leased', 'sent', 'failed', 'suppressed')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  first_attempt_at timestamptz,
  lease_token uuid,
  lease_expires_at timestamptz,
  provider_id text,
  failure text check (failure is null or failure in ('transient', 'ambiguous', 'permanent', 'configuration', 'exhausted', 'superseded')),
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (category, change_id, profile_id)
);
create index if not exists member_engagement_notifications_due_idx
  on public.member_engagement_notifications (next_attempt_at);

alter table public.member_notification_tokens enable row level security;
alter table public.member_engagement_notifications enable row level security;
revoke all on public.member_notification_tokens, public.member_engagement_notifications
  from public, anon, authenticated;

-- The caller's own category state, with new marketing categories off by default.
create or replace function public.member_notification_preferences(p_profile_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'instructor_announcements', coalesce((notification_prefs ->> 'instructor_announcements')::boolean, false),
    'instructor_workshops', coalesce((notification_prefs ->> 'instructor_workshops')::boolean, false),
    'instructor_availability', coalesce((notification_prefs ->> 'instructor_availability')::boolean, false),
    'instructor_affiliation', coalesce((notification_prefs ->> 'instructor_affiliation')::boolean, false),
    'lesson_reminders', coalesce((notification_prefs ->> 'lesson_reminders')::boolean, false)
  )
  from public.profiles where id = p_profile_id;
$$;

-- Owner-only write of one category. A stranger, a deactivated account or an
-- unknown category changes nothing.
create or replace function public.member_notification_preference_set(
  p_profile_id uuid, p_category text, p_enabled boolean
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_prefs jsonb;
begin
  if p_category is null or p_category not in (
    'instructor_announcements', 'instructor_workshops', 'instructor_availability',
    'instructor_affiliation', 'lesson_reminders'
  ) then
    raise exception 'Unknown category.' using errcode = '22023';
  end if;
  if auth.uid() is distinct from p_profile_id then
    raise exception 'Only your own preferences.' using errcode = '42501';
  end if;
  perform 1 from public.profiles where id = p_profile_id and status = 'active' for update;
  if not found then
    raise exception 'Account not available.' using errcode = '42501';
  end if;
  update public.profiles
    set notification_prefs = coalesce(notification_prefs, '{}'::jsonb)
      || jsonb_build_object(p_category, coalesce(p_enabled, false))
    where id = p_profile_id
    returning notification_prefs into v_prefs;
  return public.member_notification_preferences(p_profile_id);
end $$;

-- One-click unsubscribe: no login, idempotent, reveals nothing for an unknown
-- token, and touches only the token's own category.
create or replace function public.member_notification_unsubscribe(p_token uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare target uuid; v_category text; consumed timestamptz;
begin
  select profile_id, category, used_at into target, v_category, consumed
  from public.member_notification_tokens where token = p_token;
  if not found then return false; end if;
  if consumed is not null then return true; end if;
  perform 1 from public.profiles where id = target for update;
  select used_at into consumed from public.member_notification_tokens
  where token = p_token for update;
  if consumed is null then
    update public.profiles
      set notification_prefs = coalesce(notification_prefs, '{}'::jsonb)
        || jsonb_build_object(v_category, false)
      where id = target;
    update public.member_notification_tokens set used_at = clock_timestamp()
    where token = p_token;
  end if;
  return true;
end $$;

-- Eligibility at claim time: account active and the category still on.
create or replace function public.member_notification_eligible(p_profile_id uuid, p_category text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_profile_id and p.status = 'active'
      and coalesce((p.notification_prefs ->> p_category)::boolean, false)
  );
$$;

-- Dedupe by (category, change id, recipient): a retry of the same change is one row.
create or replace function public.member_engagement_enqueue(
  p_profile_id uuid, p_category text, p_change_id text, p_facts jsonb
)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  if p_category is null or p_category not in (
    'instructor_announcements', 'instructor_workshops', 'instructor_availability',
    'instructor_affiliation', 'lesson_reminders'
  ) then
    raise exception 'Unknown category.' using errcode = '22023';
  end if;
  if p_change_id is null or btrim(p_change_id) = '' then
    raise exception 'A change id is required.' using errcode = '22023';
  end if;
  insert into public.member_engagement_notifications (profile_id, category, change_id, facts)
  values (p_profile_id, p_category, p_change_id, p_facts)
  on conflict (category, change_id, profile_id) do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from public.member_engagement_notifications
    where category = p_category and change_id = p_change_id and profile_id = p_profile_id;
  end if;
  return v_id;
end $$;

create or replace function public.member_engagement_due(p_now timestamptz, p_limit integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  return (
    select coalesce(jsonb_agg(to_jsonb(n) order by n.next_attempt_at), '[]'::jsonb)
    from (
      select id, profile_id, category, change_id, facts, attempts, next_attempt_at
      from public.member_engagement_notifications
      where status = 'pending' and next_attempt_at <= p_now
      order by next_attempt_at
      limit least(coalesce(p_limit, 10), 50)
      for update skip locked
    ) n
  );
end $$;

create or replace function public.member_engagement_claim(p_id uuid, p_lease_seconds integer)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_lease uuid := gen_random_uuid();
begin
  update public.member_engagement_notifications
    set status = 'leased', lease_token = v_lease,
      lease_expires_at = clock_timestamp() + make_interval(secs => least(coalesce(p_lease_seconds, 300), 3600)),
      attempts = attempts + 1, first_attempt_at = coalesce(first_attempt_at, clock_timestamp())
  where id = p_id and status = 'pending';
  return found;
end $$;

create or replace function public.member_engagement_finish(
  p_id uuid, p_lease uuid, p_status text, p_provider_id text, p_failure text
)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_status not in ('sent', 'failed', 'suppressed') then
    raise exception 'Unknown outcome.' using errcode = '22023';
  end if;
  update public.member_engagement_notifications
    set status = p_status, provider_id = p_provider_id, failure = p_failure,
      completed_at = clock_timestamp(), lease_token = null, lease_expires_at = null
  where id = p_id and lease_token = p_lease and status = 'leased';
  return found;
end $$;

revoke all on function public.member_notification_preferences(uuid),
  public.member_notification_preference_set(uuid, text, boolean),
  public.member_notification_unsubscribe(uuid),
  public.member_notification_eligible(uuid, text),
  public.member_engagement_enqueue(uuid, text, text, jsonb),
  public.member_engagement_due(timestamptz, integer),
  public.member_engagement_claim(uuid, integer),
  public.member_engagement_finish(uuid, uuid, text, text, text)
  from public, anon, authenticated;

grant execute on function public.member_notification_preferences(uuid),
  public.member_notification_preference_set(uuid, text, boolean),
  public.member_notification_eligible(uuid, text),
  public.member_engagement_enqueue(uuid, text, text, jsonb),
  public.member_engagement_due(timestamptz, integer),
  public.member_engagement_claim(uuid, integer),
  public.member_engagement_finish(uuid, uuid, text, text, text)
  to authenticated;
grant execute on function public.member_engagement_enqueue(uuid, text, text, jsonb),
  public.member_engagement_due(timestamptz, integer),
  public.member_engagement_claim(uuid, integer),
  public.member_engagement_finish(uuid, uuid, text, text, text)
  to service_role;
grant execute on function public.member_notification_unsubscribe(uuid) to anon, authenticated;

notify pgrst, 'reload schema';

commit;