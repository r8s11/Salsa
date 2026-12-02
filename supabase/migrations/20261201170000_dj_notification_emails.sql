-- DJ Phase 4, section 6: optional emails for new followers and guestbook comments.
-- Owners opt in with profiles.notification_prefs keys email_dj_followers and
-- email_dj_comments (default off). A notification row enqueues one email only when the
-- key is JSON true at that moment; the worker rechecks consent, ownership and the
-- subject immediately before sending. Facts are fixed at enqueue so retries send the
-- same payload under one Resend idempotency key. Follower notifications collapse per
-- owner, DJ page and day, so followers cost at most one email per collapsed row.
-- Same outbox shape as artist_rsvp_notifications; nothing here schedules the worker.
-- An email not sent within 23 hours of its notification is marked exhausted, never sent
-- late (and Resend idempotency keys last 24 hours).
begin;

create table public.dj_notification_emails (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null unique references public.notifications (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('dj_new_follower', 'dj_guestbook_comment')),
  facts jsonb not null check (octet_length(facts::text) <= 4096),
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
  completed_at timestamptz
);
create index dj_notification_emails_due_idx on public.dj_notification_emails (next_attempt_at)
  where status in ('pending', 'leased');

alter table public.dj_notification_emails enable row level security;
revoke all on table public.dj_notification_emails from public, anon, authenticated;

-- The preference key each notification type reads.
create function public.dj_notification_email_pref(p_type text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select case p_type when 'dj_new_follower' then 'email_dj_followers'
                     when 'dj_guestbook_comment' then 'email_dj_comments' end
$$;

create function public.enqueue_dj_notification_email() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.djs;
begin
  if public.dj_notification_email_pref(new.type) is null or not exists (
    select 1 from public.profiles p
     where p.id = new.user_id
       and p.notification_prefs -> public.dj_notification_email_pref(new.type) = 'true'::jsonb
  ) then
    return null;
  end if;
  select * into d from public.djs where id = new.dj_id;
  if d.id is null then return null; end if;
  insert into public.dj_notification_emails (notification_id, recipient_id, kind, facts, idempotency_key)
  values (new.id, new.user_id, new.type,
    jsonb_build_object(
      'dj_id', d.id, 'dj_slug', d.slug,
      'dj_name', coalesce(nullif(btrim(d.presentation->>'display_name'), ''), d.name),
      -- Private members are never named, even to the owner.
      'actor_name', case when new.actor_id is not null then public.dj_top_friend_ref('member', new.actor_id)->>'name' end,
      'awaiting_approval', new.type = 'dj_guestbook_comment' and exists (
        select 1 from public.dj_guestbook_comments c where c.id = new.subject_id and c.status = 'pending')),
    'dj-notification:' || new.id);
  return null;
end $$;

create trigger notifications_enqueue_email after insert on public.notifications
  for each row execute function public.enqueue_dj_notification_email();

-- Send only while the owner still wants this email, still owns an active DJ page, has
-- not already read the notification, and (for comments) the comment still stands.
create function public.dj_notification_email_allowed(p_id uuid)
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
declare e public.dj_notification_emails; n public.notifications;
begin
  select * into e from public.dj_notification_emails where id = p_id;
  select * into n from public.notifications where id = e.notification_id;
  if e.id is null or n.id is null or n.read_at is not null then return false; end if;
  if not public.account_is_active(e.recipient_id)
     or public.dj_owner_id(n.dj_id) is distinct from e.recipient_id
     or not exists (select 1 from public.djs where id = n.dj_id and status = 'active')
     or not exists (select 1 from public.profiles p where p.id = e.recipient_id
                     and p.notification_prefs -> public.dj_notification_email_pref(e.kind) = 'true'::jsonb) then
    return false;
  end if;
  if e.kind = 'dj_guestbook_comment' then
    return exists (select 1 from public.dj_guestbook_comments c
                    where c.id = n.subject_id and c.deleted_at is null and c.status <> 'hidden');
  end if;
  return true;
end $$;

create function public.dj_notification_emails_due(p_limit integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.dj_notification_emails set status = 'failed', failure = 'exhausted', completed_at = now(), lease_token = null, lease_expires_at = null
   where status in ('pending', 'leased') and (status <> 'leased' or lease_expires_at <= now())
     and (attempts >= 5 or created_at + interval '23 hours' <= now());
  return coalesce((select jsonb_agg(id) from (
    select id from public.dj_notification_emails
     where (status = 'pending' and next_attempt_at <= now() or status = 'leased' and lease_expires_at <= now())
       and attempts < 5 and created_at + interval '23 hours' > now()
     order by next_attempt_at, id limit least(greatest(coalesce(p_limit, 20), 0), 20)) due), '[]'::jsonb);
end $$;

-- Leases one email. The address is read from the account now, never stored in the outbox.
create function public.dj_notification_email_claim(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare e public.dj_notification_emails; v_email text;
begin
  select * into e from public.dj_notification_emails where id = p_id for update skip locked;
  if e.id is null or not (e.status = 'pending' and e.next_attempt_at <= now() or e.status = 'leased' and e.lease_expires_at <= now())
     or e.attempts >= 5 or e.created_at + interval '23 hours' <= now() then return null; end if;
  select lower(btrim(u.email)) into v_email from auth.users u where u.id = e.recipient_id and nullif(btrim(u.email), '') is not null;
  if v_email is null or not public.dj_notification_email_allowed(e.id) then
    update public.dj_notification_emails set status = 'suppressed', failure = 'superseded', completed_at = now(), lease_token = null, lease_expires_at = null
     where id = e.id;
    return null;
  end if;
  update public.dj_notification_emails set status = 'leased', attempts = attempts + 1, first_attempt_at = coalesce(first_attempt_at, now()),
    lease_token = gen_random_uuid(), lease_expires_at = now() + interval '5 minutes' where id = e.id returning * into e;
  return jsonb_build_object('id', e.id, 'token', e.lease_token, 'kind', e.kind, 'recipient_email', v_email,
    'facts', e.facts, 'idempotency_key', e.idempotency_key);
end $$;

create function public.dj_notification_email_finish(p_id uuid, p_token uuid, p_status text, p_provider_id text, p_failure text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare e public.dj_notification_emails; retry boolean;
begin
  if p_status is null or p_status not in ('sent', 'failed', 'suppressed') or
     (p_failure is not null and p_failure not in ('transient', 'ambiguous', 'permanent', 'configuration', 'exhausted', 'superseded')) then
    raise exception 'Unsupported delivery outcome.' using errcode = '22023';
  end if;
  select * into e from public.dj_notification_emails where id = p_id for update;
  if e.id is null or e.status <> 'leased' or e.lease_token is distinct from p_token or e.lease_expires_at <= now() then return false; end if;
  if p_status = 'sent' and nullif(btrim(p_provider_id), '') is null then raise exception 'Provider message identity required.' using errcode = '22023'; end if;
  retry := p_status = 'failed' and p_failure in ('transient', 'ambiguous') and e.attempts < 5
           and now() + interval '15 minutes' < e.created_at + interval '23 hours';
  update public.dj_notification_emails set status = case when retry then 'pending' else p_status end,
    failure = p_failure, provider_id = left(p_provider_id, 200),
    next_attempt_at = case when retry then now() + interval '15 minutes' else next_attempt_at end,
    completed_at = case when retry then null else now() end, lease_token = null, lease_expires_at = null
   where id = e.id;
  return true;
end $$;

revoke all on function public.dj_notification_email_pref(text), public.enqueue_dj_notification_email(),
  public.dj_notification_email_allowed(uuid), public.dj_notification_emails_due(integer),
  public.dj_notification_email_claim(uuid), public.dj_notification_email_finish(uuid, uuid, text, text, text)
from public, anon, authenticated;
grant execute on function public.dj_notification_email_allowed(uuid), public.dj_notification_emails_due(integer),
  public.dj_notification_email_claim(uuid), public.dj_notification_email_finish(uuid, uuid, text, text, text) to service_role;

notify pgrst, 'reload schema';
commit;
