-- DJ Phase 4, section 4: the guestbook ("Friends Comments"). Members post plain-text
-- comments on a DJ page; the owner can require approval and moderate. Comments belong
-- to the listing: archiving hides them (the RPCs read only active DJs), a hard delete
-- cascades, and deleting the member's account cascades through profiles.
-- Rate limits mirror the booking abuse counters: 5 per hour and 20 per day across all
-- DJs, 1 per DJ per 10 minutes, and no duplicate body to the same DJ within 24 hours.
begin;

alter table public.djs add column guestbook_enabled boolean not null default true;
alter table public.djs add column guestbook_requires_approval boolean not null default false;

create table public.dj_guestbook_comments (
  id         uuid primary key default gen_random_uuid(),
  dj_id      uuid not null references public.djs (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (length(btrim(body)) between 1 and 1000),
  status     text not null default 'visible' check (status in ('pending', 'visible', 'hidden')),
  created_at timestamptz not null default now(),
  edited_at  timestamptz,
  deleted_at timestamptz
);
create index dj_guestbook_comments_dj_idx on public.dj_guestbook_comments (dj_id, created_at desc);
create index dj_guestbook_comments_author_idx on public.dj_guestbook_comments (author_id, created_at desc);

-- Same shape as dj_booking_abuse_counters: fixed windows, capped attempts, lazy expiry.
create table public.dj_guestbook_abuse_counters (
  scope        text not null,
  key          text not null,
  window_start timestamptz not null,
  attempts     integer not null,
  expires_at   timestamptz not null,
  primary key (scope, key, window_start)
);

alter table public.dj_guestbook_comments enable row level security;
alter table public.dj_guestbook_abuse_counters enable row level security;
revoke all on table public.dj_guestbook_comments, public.dj_guestbook_abuse_counters from public, anon, authenticated;

-- Post a comment. Plain text only; links stay text (the UI renders no markup).
-- A blocked member's post is accepted and dropped, like dj_follow: nothing reveals
-- the block. Rate limits apply before the block check so probing costs the same.
create function public.dj_guestbook_post(p_dj_id uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_body text := btrim(coalesce(p_body, ''));
  d public.djs;
  v_status text;
  v_id uuid;
  w timestamptz;
  s text;
  k text;
  v_window timestamptz;
  ceiling integer;
  used integer;
  limited boolean := false;
begin
  if auth.uid() is null or not public.account_is_active(auth.uid()) then
    raise exception 'Sign in to leave a comment.' using errcode = '42501';
  end if;
  if length(v_body) < 1 or length(v_body) > 1000 then
    raise exception 'Comments are 1 to 1000 characters.' using errcode = '22023';
  end if;
  select * into d from public.djs where id = p_dj_id and status = 'active';
  if d.id is null then
    raise exception 'This DJ page is not available.' using errcode = 'P0002';
  end if;
  if not d.guestbook_enabled then
    raise exception 'This guestbook is closed.' using errcode = '42501';
  end if;

  w := to_timestamp(floor(extract(epoch from now()) / 600) * 600);
  delete from public.dj_guestbook_abuse_counters where expires_at <= now();
  -- Fixed order serializes shared counters without deadlocks (booking pattern).
  foreach s in array array['author_hour', 'author_day', 'author_dj'] loop
    k := case s when 'author_dj' then auth.uid()::text || ':' || d.id::text else auth.uid()::text end;
    ceiling := case s when 'author_hour' then 5 when 'author_day' then 20 else 1 end;
    v_window := case s when 'author_hour' then date_trunc('hour', now())
                       when 'author_day' then date_trunc('day', now()) else w end;
    insert into public.dj_guestbook_abuse_counters(scope, key, window_start, attempts, expires_at)
      values (s, k, v_window, 1, v_window + interval '25 hours')
      on conflict (scope, key, window_start) do update set attempts = least(public.dj_guestbook_abuse_counters.attempts + 1, ceiling + 1)
      returning attempts into used;
    limited := limited or used > ceiling;
  end loop;
  if limited then
    return jsonb_build_object('status', 'rate_limited',
      'retry_after', greatest(1, ceil(extract(epoch from w + interval '10 minutes' - now()))::integer));
  end if;

  -- Duplicate body to the same DJ within 24 hours (any status, not deleted).
  if exists (
    select 1 from public.dj_guestbook_comments
     where dj_id = d.id and author_id = auth.uid() and deleted_at is null
       and btrim(body) = v_body and created_at > now() - interval '24 hours'
  ) then
    raise exception 'You already left that comment here today.' using errcode = '22023';
  end if;

  if public.dj_is_blocked(d.id, auth.uid()) then
    return jsonb_build_object('status', 'received', 'stored', false);
  end if;

  v_status := case when d.guestbook_requires_approval then 'pending' else 'visible' end;
  insert into public.dj_guestbook_comments (dj_id, author_id, body, status)
    values (d.id, auth.uid(), v_body, v_status)
    returning id into v_id;
  return jsonb_build_object('status', 'received', 'stored', true, 'comment_id', v_id, 'comment_status', v_status);
end $$;

-- The author soft-deletes their own comment on an active DJ page.
create function public.dj_guestbook_delete_own(p_comment_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to delete your comment.' using errcode = '42501';
  end if;
  update public.dj_guestbook_comments c
     set deleted_at = now()
    from public.djs d
   where c.id = p_comment_id and c.author_id = auth.uid() and c.deleted_at is null
     and d.id = c.dj_id and d.status = 'active';
  if not found then
    raise exception 'That comment is not yours to delete.' using errcode = '42501';
  end if;
end $$;

-- Public list: visible, not deleted, on an active DJ. Authors show their public member
-- card; private (or no-longer-public) authors read as "A member", never identified.
create function public.public_dj_guestbook(p_slug text, p_limit integer default 20, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_dj uuid;
begin
  if coalesce(p_limit, 20) < 1 or coalesce(p_offset, 0) < 0 then
    raise exception 'invalid pagination' using errcode = '22023';
  end if;
  select id into v_dj from public.djs where slug = p_slug and status = 'active' and guestbook_enabled;
  if v_dj is null then return null; end if;
  return jsonb_build_object(
    'requires_approval', (select guestbook_requires_approval from public.djs where id = v_dj),
    'total', (select count(*) from public.dj_guestbook_comments c
               where c.dj_id = v_dj and c.status = 'visible' and c.deleted_at is null),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', q.id, 'body', q.body, 'created_at', q.created_at, 'edited_at', q.edited_at,
               'author', coalesce(q.ref, jsonb_build_object('kind', 'member', 'name', 'A member', 'slug', null, 'image_url', null)))
             order by q.created_at desc, q.id)
        from (
          select c.id, c.body, c.created_at, c.edited_at, x.ref
            from public.dj_guestbook_comments c
            cross join lateral (select public.dj_top_friend_ref('member', c.author_id) as ref) x
           where c.dj_id = v_dj and c.status = 'visible' and c.deleted_at is null
           order by c.created_at desc, c.id
          offset coalesce(p_offset, 0) limit least(coalesce(p_limit, 20), 100)
        ) q), '[]'::jsonb));
end $$;

-- Owner moderation: approve a pending comment, hide a visible one, or soft-delete any.
create function public.dj_guestbook_moderate(p_comment_id uuid, p_action text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_dj uuid;
begin
  if p_action is null or p_action not in ('approve', 'hide', 'delete') then
    raise exception 'Unknown moderation action.' using errcode = '22023';
  end if;
  select c.dj_id into v_dj from public.dj_guestbook_comments c where c.id = p_comment_id;
  if v_dj is null then
    raise exception 'That comment does not exist.' using errcode = 'P0002';
  end if;
  perform public.dj_require_owner(v_dj);
  update public.dj_guestbook_comments
     set status = case p_action when 'approve' then 'visible' when 'hide' then 'hidden' else status end,
         deleted_at = case when p_action = 'delete' then now() else deleted_at end
   where id = p_comment_id;
end $$;

-- Owner queue: pending first (oldest first), then the rest newest first. Authors are
-- named by username so the owner can act even on private profiles.
create function public.dj_guestbook_queue(p_dj_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.dj_require_owner(p_dj_id);
  return jsonb_build_object(
    'enabled', (select guestbook_enabled from public.djs where id = p_dj_id),
    'requires_approval', (select guestbook_requires_approval from public.djs where id = p_dj_id),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id, 'body', c.body, 'status', c.status, 'created_at', c.created_at,
               'author_username', p.username,
               'author_name', coalesce(nullif(btrim(p.display_name), ''), p.username))
             order by (c.status <> 'pending') asc,
                      case when c.status = 'pending' then c.created_at end asc,
                      c.created_at desc, c.id)
        from public.dj_guestbook_comments c
        join public.profiles p on p.id = c.author_id
       where c.dj_id = p_dj_id and c.deleted_at is null), '[]'::jsonb));
end $$;

-- Owner settings, mirroring dj_booking_settings_save.
create function public.dj_guestbook_settings_save(p_dj_id uuid, p_enabled boolean, p_requires_approval boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.dj_require_owner(p_dj_id);
  if p_enabled is null or p_requires_approval is null then
    raise exception 'Choose the guestbook settings.' using errcode = '22023';
  end if;
  update public.djs set guestbook_enabled = p_enabled, guestbook_requires_approval = p_requires_approval
   where id = p_dj_id;
end $$;

revoke all on function public.dj_guestbook_post(uuid, text), public.dj_guestbook_delete_own(uuid),
  public.public_dj_guestbook(text, integer, integer), public.dj_guestbook_moderate(uuid, text),
  public.dj_guestbook_queue(uuid), public.dj_guestbook_settings_save(uuid, boolean, boolean)
from public, anon, authenticated;
grant execute on function public.dj_guestbook_post(uuid, text), public.dj_guestbook_delete_own(uuid),
  public.dj_guestbook_moderate(uuid, text), public.dj_guestbook_queue(uuid),
  public.dj_guestbook_settings_save(uuid, boolean, boolean) to authenticated;
grant execute on function public.public_dj_guestbook(text, integer, integer) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
