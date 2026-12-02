-- DJ Phase 4, section 6: in-app notifications. Rows belong to the user they were sent to
-- and stay with them when a DJ page changes owner. Triggers write the row in the same
-- transaction as the follow, comment or booking inquiry that caused it.
-- New followers collapse: one unread dj_new_follower row per owner, DJ page and UTC day
-- carries a count. Once read, the next follower that day starts a new row.
-- followed_dj_upcoming is written by the daily job in a later session.
begin;

create table public.notifications (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  type         text not null check (type in ('dj_new_follower', 'dj_guestbook_comment', 'dj_booking_inquiry', 'followed_dj_upcoming')),
  dj_id        uuid references public.djs (id) on delete cascade,
  actor_id     uuid references public.profiles (id) on delete set null,
  subject_id   uuid,
  count        integer not null default 1 check (count >= 1),
  collapse_key text,
  created_at   timestamptz not null default now(),
  read_at      timestamptz
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;
create index notifications_read_idx on public.notifications (created_at) where read_at is not null;
create unique index notifications_collapse_idx on public.notifications (user_id, collapse_key)
  where read_at is null and collapse_key is not null;

alter table public.notifications enable row level security;
revoke all on table public.notifications from public, anon, authenticated;

-- New follower: the latest follower becomes the actor; private followers are never shown
-- (my_notifications names actors only through dj_top_friend_ref).
create function public.notify_dj_new_follower() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_owner uuid := public.dj_owner_id(new.dj_id);
begin
  if v_owner is null or v_owner = new.user_id then return null; end if;
  insert into public.notifications (user_id, type, dj_id, actor_id, collapse_key)
    values (v_owner, 'dj_new_follower', new.dj_id, new.user_id,
            'dj_new_follower:' || new.dj_id || ':' || (now() at time zone 'utc')::date)
  on conflict (user_id, collapse_key) where read_at is null and collapse_key is not null
  do update set count = public.notifications.count + 1, actor_id = excluded.actor_id;
  return null;
end $$;

create function public.notify_dj_guestbook_comment() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_owner uuid := public.dj_owner_id(new.dj_id);
begin
  if v_owner is null or v_owner = new.author_id then return null; end if;
  insert into public.notifications (user_id, type, dj_id, actor_id, subject_id)
    values (v_owner, 'dj_guestbook_comment', new.dj_id, new.author_id, new.id);
  return null;
end $$;

-- Inquiries do not store the sender's account, so there is no actor.
create function public.notify_dj_booking_inquiry() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_owner uuid := public.dj_owner_id(new.dj_id);
begin
  if v_owner is null then return null; end if;
  insert into public.notifications (user_id, type, dj_id, subject_id)
    values (v_owner, 'dj_booking_inquiry', new.dj_id, new.id);
  return null;
end $$;

create trigger dj_follows_notify after insert on public.dj_follows
  for each row execute function public.notify_dj_new_follower();
create trigger dj_guestbook_comments_notify after insert on public.dj_guestbook_comments
  for each row execute function public.notify_dj_guestbook_comment();
create trigger dj_booking_inquiries_notify after insert on public.dj_booking_inquiries
  for each row execute function public.notify_dj_booking_inquiry();

-- The signed-in member's notifications, newest first. Pass the last row's created_at and
-- id as p_before / p_before_id for the next page (rows written in one transaction share a
-- created_at). A comment reads awaiting_approval while it is still pending.
-- DJ details appear only while the page is active.
create function public.my_notifications(p_limit integer default 20, p_before timestamptz default null, p_before_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to see your notifications.' using errcode = '42501';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 50 or (p_before_id is not null and p_before is null) then
    raise exception 'invalid pagination' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', n.id, 'type', n.type, 'count', n.count, 'subject_id', n.subject_id,
             'created_at', n.created_at, 'read_at', n.read_at,
             'awaiting_approval', n.type = 'dj_guestbook_comment' and exists (
               select 1 from public.dj_guestbook_comments c
                where c.id = n.subject_id and c.status = 'pending' and c.deleted_at is null),
             'dj', (select jsonb_build_object('id', d.id, 'slug', d.slug,
                             'name', coalesce(nullif(btrim(d.presentation->>'display_name'), ''), d.name))
                      from public.djs d where d.id = n.dj_id and d.status = 'active'),
             'actor', case when n.actor_id is not null then public.dj_top_friend_ref('member', n.actor_id) end)
           order by n.created_at desc, n.id desc)
      from (select * from public.notifications
             where user_id = auth.uid()
               and (p_before is null or (created_at, id) < (p_before, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
             order by created_at desc, id desc
             limit p_limit) n), '[]'::jsonb);
end $$;

create function public.my_unread_notification_count() returns integer
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to see your notifications.' using errcode = '42501';
  end if;
  return (select count(*) from public.notifications where user_id = auth.uid() and read_at is null);
end $$;

-- Mark the given notifications read, or every unread one with p_all. Other users' ids are
-- ignored. Returns how many rows changed.
create function public.mark_notifications_read(p_ids uuid[] default null, p_all boolean default false)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v_count integer;
begin
  if auth.uid() is null then
    raise exception 'Sign in to update your notifications.' using errcode = '42501';
  end if;
  if coalesce(p_all, false) = (p_ids is not null) or coalesce(cardinality(p_ids), 0) > 100 then
    raise exception 'Pass up to 100 ids, or all.' using errcode = '22023';
  end if;
  update public.notifications set read_at = now()
   where user_id = auth.uid() and read_at is null and (p_all or id = any(p_ids));
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Daily job: delete read notifications older than 90 days. Unread rows stay.
create function public.notifications_cleanup() returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_count integer;
begin
  delete from public.notifications where read_at is not null and created_at < now() - interval '90 days';
  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke all on function public.notify_dj_new_follower(), public.notify_dj_guestbook_comment(),
  public.notify_dj_booking_inquiry(), public.my_notifications(integer, timestamptz, uuid),
  public.my_unread_notification_count(), public.mark_notifications_read(uuid[], boolean),
  public.notifications_cleanup()
from public, anon, authenticated;
grant execute on function public.my_notifications(integer, timestamptz, uuid), public.my_unread_notification_count(),
  public.mark_notifications_read(uuid[], boolean) to authenticated;
grant execute on function public.notifications_cleanup() to service_role;

notify pgrst, 'reload schema';
commit;
