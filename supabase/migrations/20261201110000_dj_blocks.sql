-- DJ Phase 4, section 5: an owner blocks a member from their DJ page; a member mutes a
-- DJ page for themselves. A block removes the member's follow and Top 7 row and quietly
-- stops follows and signed-in booking inquiries: nothing tells the member they are blocked.
-- Anonymous inquiries still work (design section 10); the existing rate limits apply.
begin;

create table public.dj_blocks (
  dj_id      uuid not null references public.djs (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (dj_id, user_id)
);
create index dj_blocks_user_idx on public.dj_blocks (user_id);

-- A mute only hides a DJ page's notifications and guestbook interactions from the member.
create table public.member_dj_blocks (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  dj_id      uuid not null references public.djs (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, dj_id)
);
create index member_dj_blocks_dj_idx on public.member_dj_blocks (dj_id);

alter table public.dj_blocks enable row level security;
alter table public.member_dj_blocks enable row level security;
revoke all on table public.dj_blocks, public.member_dj_blocks from public, anon, authenticated;

create function public.dj_is_blocked(p_dj_id uuid, p_user_id uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.dj_blocks b where b.dj_id = p_dj_id and b.user_id = p_user_id)
$$;

-- The owner names a member by username; private profiles can be blocked too.
create function public.dj_block_target(p_username text) returns uuid
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_user uuid;
begin
  select p.id into v_user from public.profiles p where lower(p.username) = lower(btrim(coalesce(p_username, '')));
  if v_user is null then raise exception 'No member has that username.' using errcode = 'P0002'; end if;
  return v_user;
end $$;

create function public.dj_block(p_dj_id uuid, p_username text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid;
begin
  perform public.dj_require_owner(p_dj_id);
  v_user := public.dj_block_target(p_username);
  if v_user = auth.uid() then raise exception 'You cannot block yourself.' using errcode = '22023'; end if;
  insert into public.dj_blocks (dj_id, user_id) values (p_dj_id, v_user) on conflict do nothing;
  delete from public.dj_follows where dj_id = p_dj_id and user_id = v_user;
  delete from public.dj_top_friends where dj_id = p_dj_id and friend_kind = 'member' and friend_id = v_user;
end $$;

create function public.dj_unblock(p_dj_id uuid, p_username text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.dj_require_owner(p_dj_id);
  delete from public.dj_blocks where dj_id = p_dj_id and user_id = public.dj_block_target(p_username);
end $$;

-- The owner's list. Blocked members are named by username so they can be unblocked.
create function public.dj_blocked_members(p_dj_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.dj_require_owner(p_dj_id);
  return coalesce((
    select jsonb_agg(jsonb_build_object('username', p.username,
             'name', coalesce(nullif(btrim(p.display_name), ''), p.username), 'blocked_at', b.created_at)
           order by b.created_at desc)
      from public.dj_blocks b join public.profiles p on p.id = b.user_id
     where b.dj_id = p_dj_id), '[]'::jsonb);
end $$;

create function public.member_mute_dj(p_dj_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not public.account_is_active(auth.uid()) then
    raise exception 'Sign in to mute this DJ page.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.djs where id = p_dj_id) then
    raise exception 'This DJ page is not available.' using errcode = 'P0002';
  end if;
  insert into public.member_dj_blocks (user_id, dj_id) values (auth.uid(), p_dj_id) on conflict do nothing;
end $$;

create function public.member_unmute_dj(p_dj_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in to unmute this DJ page.' using errcode = '42501'; end if;
  delete from public.member_dj_blocks where user_id = auth.uid() and dj_id = p_dj_id;
end $$;

-- Follow: a blocked member's follow is accepted and dropped, so nothing reveals the block.
create or replace function public.dj_follow(p_dj_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not public.account_is_active(auth.uid()) then
    raise exception 'Sign in to follow this DJ.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.djs where id = p_dj_id and status = 'active') then
    raise exception 'This DJ page is not available.' using errcode = 'P0002';
  end if;
  if public.dj_owner_id(p_dj_id) = auth.uid() then
    raise exception 'You manage this DJ page, so you cannot follow it.' using errcode = '42501';
  end if;
  if public.dj_is_blocked(p_dj_id, auth.uid()) then return; end if;
  insert into public.dj_follows (dj_id, user_id) values (p_dj_id, auth.uid())
  on conflict do nothing;
end $$;

-- Blocked members read like signed-out visitors for interactive actions (no follow button).
create or replace function public.my_dj_follow_state(p_dj_id uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'following', exists (select 1 from public.dj_follows f where f.dj_id = d.id and f.user_id = auth.uid()),
    'can_follow', auth.uid() is not null and public.account_is_active(auth.uid())
                  and public.dj_owner_id(d.id) is distinct from auth.uid()
                  and not public.dj_is_blocked(d.id, auth.uid()),
    'muted', exists (select 1 from public.member_dj_blocks m where m.dj_id = d.id and m.user_id = auth.uid()))
  from public.djs d
  where d.id = p_dj_id and d.status = 'active'
$$;

-- Booking inquiries learn the signed-in sender from the Edge function (p_user_id, null when
-- anonymous). A blocked sender gets the same "received" answer as a repeat inquiry: nothing
-- is stored or emailed.
do $$
declare
  v_old regprocedure := 'public.dj_booking_inquiry_submit(text,text,text,text,date,text,text,text,text,text)'::regprocedure;
  v_src text := pg_get_functiondef(v_old);
  v_args text := 'p_ip_key text, p_email_key text)';
  v_gate text := $g$  if d.id is null or not d.booking_inquiries_enabled then return jsonb_build_object('status','unavailable'); end if;$g$;
begin
  if (length(v_src) - length(replace(v_src, v_args, ''))) / length(v_args) <> 1
     or (length(v_src) - length(replace(v_src, v_gate, ''))) / length(v_gate) <> 1 then
    raise exception 'Unexpected definition of dj_booking_inquiry_submit';
  end if;
  v_src := replace(v_src, v_args, 'p_ip_key text, p_email_key text, p_user_id uuid DEFAULT NULL::uuid)');
  v_src := replace(v_src, v_gate, v_gate || $g$
  if p_user_id is not null and public.dj_is_blocked(d.id, p_user_id) then
    return jsonb_build_object('status','received','deliver',false);
  end if;$g$);
  execute 'drop function ' || v_old::text;
  execute v_src;
end $$;

-- Top 7: the owner cannot add a member they blocked back to the list.
do $$
declare
  v_fn regprocedure := 'public.dj_top_friends_save(uuid,jsonb)'::regprocedure;
  v_src text := pg_get_functiondef(v_fn);
  v_needle text := $n$    if v_id is null or public.dj_top_friend_ref(v_kind, v_id) is null then$n$;
begin
  if (length(v_src) - length(replace(v_src, v_needle, ''))) / length(v_needle) <> 1 then
    raise exception 'Unexpected definition of dj_top_friends_save';
  end if;
  execute replace(v_src, v_needle, $r$    if v_kind = 'member' and public.dj_is_blocked(p_dj_id, v_id) then
      raise exception 'Pick #% is a member you blocked. Unblock them first.', v_position using errcode = '22023';
    end if;
$r$ || v_needle);
end $$;

revoke all on function public.dj_booking_inquiry_submit(text,text,text,text,date,text,text,text,text,text,uuid)
  from public, anon, authenticated;
grant execute on function public.dj_booking_inquiry_submit(text,text,text,text,date,text,text,text,text,text,uuid) to service_role;

revoke all on function public.dj_is_blocked(uuid, uuid), public.dj_block_target(text),
  public.dj_block(uuid, text), public.dj_unblock(uuid, text), public.dj_blocked_members(uuid),
  public.member_mute_dj(uuid), public.member_unmute_dj(uuid)
from public, anon, authenticated;
grant execute on function public.dj_block(uuid, text), public.dj_unblock(uuid, text), public.dj_blocked_members(uuid),
  public.member_mute_dj(uuid), public.member_unmute_dj(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
