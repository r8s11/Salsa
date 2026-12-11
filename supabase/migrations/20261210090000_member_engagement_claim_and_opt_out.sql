-- Session 122 follow-through: the engagement outbox now carries the data its
-- worker needs and the opt-out resolves every optional member email.
--
-- - claim mints (once) the profile+category opt-out token and returns the
--   recipient address, so the worker never selects a recipient itself;
-- - allowed is the last pre-send check (lease, active account, category on);
-- - a one-click opt-out suppresses that category's pending and leased rows;
-- - member_email_unsubscribe is unchanged; the edge function asks
--   member_notification_unsubscribe first (see member-email-unsubscribe).

begin;

-- One active opt-out token per profile+category, minted at claim time and
-- reused across retries; a consumed token is a tombstone.
-- The return type changes boolean -> jsonb, so the old function is dropped
-- first; the grants at the end restore exactly what it had.
drop function if exists public.member_engagement_claim(uuid, integer);
create or replace function public.member_engagement_claim(p_id uuid, p_lease_seconds integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r record;
  v_lease uuid := gen_random_uuid();
  v_token uuid;
begin
  update public.member_engagement_notifications
    set status = 'leased', lease_token = v_lease,
      lease_expires_at = clock_timestamp() + make_interval(secs => least(coalesce(p_lease_seconds, 300), 3600)),
      attempts = attempts + 1, first_attempt_at = coalesce(first_attempt_at, clock_timestamp())
  where id = p_id and status = 'pending'
  returning profile_id, category, facts, attempts, created_at into r;
  if not found then return null; end if;
  insert into public.member_notification_tokens (profile_id, category)
  values (r.profile_id, r.category)
  on conflict (profile_id, category) where used_at is null do nothing;
  select token into v_token from public.member_notification_tokens
  where profile_id = r.profile_id and category = r.category and used_at is null;
  return jsonb_build_object(
    'id', p_id, 'token', v_lease, 'category', r.category, 'facts', r.facts,
    'attempts', r.attempts, 'created_at', r.created_at,
    'recipient_email', (
      select lower(btrim(u.email)) from auth.users u
      where u.id = r.profile_id and u.deleted_at is null
        and u.email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    ),
    'unsubscribe_token', v_token
  );
end $$;

-- The last check before a provider call: the lease is still ours, the account
-- is active (a removed owner or deactivated account is suppressed) and the
-- category is still on.
create or replace function public.member_engagement_allowed(p_id uuid, p_token uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1
    from public.member_engagement_notifications n
    join public.profiles p on p.id = n.profile_id
    where n.id = p_id and n.lease_token = p_token and n.status = 'leased'
      and n.lease_expires_at > clock_timestamp()
      and p.status = 'active'
      and coalesce((p.notification_prefs ->> n.category)::boolean, false)
      and exists (
        select 1 from auth.users u
        where u.id = n.profile_id and u.deleted_at is null
          and (u.banned_until is null or u.banned_until <= clock_timestamp())
      )
  );
$$;

-- Opting out stops that category now: pending and leased rows are suppressed
-- so nothing already queued is sent after the member said no.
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
    update public.member_engagement_notifications
      set status = 'suppressed', completed_at = clock_timestamp(),
        lease_token = null, lease_expires_at = null
      where profile_id = target and category = v_category
        and status in ('pending', 'leased');
  end if;
  return true;
end $$;


revoke all on function public.member_engagement_claim(uuid, integer),
  public.member_engagement_allowed(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.member_engagement_claim(uuid, integer)
  to authenticated, service_role;
grant execute on function public.member_engagement_allowed(uuid, uuid)
  to service_role;

notify pgrst, 'reload schema';

commit;
