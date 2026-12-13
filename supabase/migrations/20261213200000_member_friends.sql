-- Session 34: mutual friend requests between members, keyed from the public
-- /u/:username pages. One row per unordered pair (unique least/greatest index),
-- so crossed requests converge on a single row. Client access is RPC-only:
-- the table is revoked from every client role, like dj_follows. A target must
-- be a public member under the same rules public_member_profile enforces.
begin;

create table public.member_friendships (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending'
               constraint member_friendships_status_check
               check (status in ('pending', 'accepted', 'declined')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (requester_id, addressee_id),
  constraint member_friendships_not_self check (requester_id <> addressee_id)
);
create unique index member_friendships_pair_idx
  on public.member_friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index member_friendships_addressee_idx
  on public.member_friendships (addressee_id, status, created_at desc);

alter table public.member_friendships enable row level security;
revoke all on table public.member_friendships from public, anon, authenticated;

-- Resolve a username to a public member id, or null. Mirrors the visibility
-- rules of public_member_profile (format, public_profile, active, onboarded).
create function public.member_friend_target(p_username text) returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select p.id
  from public.profiles p
  where p_username ~ '^[A-Za-z0-9_]{3,24}$'
    and lower(p.username) = lower(p_username)
    and p.public_profile
    and p.status = 'active'
    and p.onboarding_completed_at is not null
$$;

create function public.member_friend_state_for(p_other uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((
  select jsonb_build_object(
    'state', case
      when auth.uid() is null then 'none'
      when f.requester_id = auth.uid() and f.status = 'pending' then 'outgoing_pending'
      when f.addressee_id = auth.uid() and f.status = 'pending' then 'incoming_pending'
      when f.requester_id = auth.uid() and f.status = 'declined' then 'declined_outgoing'
      when f.addressee_id = auth.uid() and f.status = 'declined' then 'declined_incoming'
      when f.status = 'accepted' then 'friends'
      else 'none'
    end,
    'can_friend', auth.uid() is not null
      and public.account_is_active(auth.uid())
      and p_other is not null
      and p_other <> auth.uid(),
    'is_self', p_other is not null and p_other = auth.uid()
  )
  from public.member_friendships f
  where (f.requester_id = auth.uid() and f.addressee_id = p_other)
     or (f.addressee_id = auth.uid() and f.requester_id = p_other)
  ), jsonb_build_object(
    'state', 'none',
    'can_friend', auth.uid() is not null
      and public.account_is_active(auth.uid())
      and p_other is not null
      and p_other <> auth.uid(),
    'is_self', p_other is not null and p_other = auth.uid()
  ))
$$;

-- The signed-in member's friendship state toward one public member.
create function public.my_member_friend_state(p_username text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_target uuid := public.member_friend_target(p_username);
begin
  if v_target is not null and exists (
    select 1 from public.member_friendships f
    where (f.requester_id = auth.uid() and f.addressee_id = v_target)
       or (f.addressee_id = auth.uid() and f.requester_id = v_target)
  ) then
    return public.member_friend_state_for(v_target);
  end if;
  return jsonb_build_object(
    'state', 'none',
    'can_friend', auth.uid() is not null and public.account_is_active(auth.uid())
      and v_target is not null and v_target <> auth.uid(),
    'is_self', v_target is not null and v_target = auth.uid());
end $$;

-- Send (or re-send after a decline) a friend request. A crossed pending
-- request from the other member accepts automatically: both sides acted.
create function public.member_friend_request(p_username text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_target uuid := public.member_friend_target(p_username);
begin
  if auth.uid() is null or not public.account_is_active(auth.uid()) then
    raise exception 'Sign in to add friends.' using errcode = '42501';
  end if;
  if v_target is null then
    raise exception 'This member is not available.' using errcode = 'P0002';
  end if;
  if v_target = auth.uid() then
    raise exception 'This is your own profile.' using errcode = '42501';
  end if;

  update public.member_friendships f
  set status = 'accepted', updated_at = now()
  where f.requester_id = v_target and f.addressee_id = auth.uid() and f.status = 'pending';
  if found then return public.member_friend_state_for(v_target); end if;

  if exists (
    select 1 from public.member_friendships f
    where (f.requester_id = auth.uid() and f.addressee_id = v_target)
       or (f.addressee_id = auth.uid() and f.requester_id = v_target)
  ) then
    -- Accepted (no-op), already outgoing, or declined: a declined pair is
    -- reset below only when the viewer is the original requester.
    if exists (
      select 1 from public.member_friendships f
      where f.requester_id = auth.uid() and f.addressee_id = v_target and f.status = 'declined'
    ) then
      delete from public.member_friendships f
      where f.requester_id = auth.uid() and f.addressee_id = v_target and f.status = 'declined';
    else
      return public.member_friend_state_for(v_target);
    end if;
  end if;

  insert into public.member_friendships (requester_id, addressee_id)
  values (auth.uid(), v_target)
  on conflict do nothing;
  return public.member_friend_state_for(v_target);
end $$;

-- Accept or decline a pending incoming request.
create function public.member_friend_respond(p_username text, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_target uuid := public.member_friend_target(p_username);
begin
  if auth.uid() is null then
    raise exception 'Sign in to respond to friend requests.' using errcode = '42501';
  end if;
  update public.member_friendships f
  set status = case when p_accept then 'accepted' else 'declined' end,
      updated_at = now()
  where f.addressee_id = auth.uid() and f.requester_id = v_target and f.status = 'pending';
  if not found then
    raise exception 'No pending friend request from this member.' using errcode = 'P0002';
  end if;
  return public.member_friend_state_for(v_target);
end $$;

-- Withdraw an outgoing request, decline by removal is not offered here, and
-- unfriend an accepted pair. Pending incoming rows use member_friend_respond.
create function public.member_friend_remove(p_username text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_target uuid := public.member_friend_target(p_username);
begin
  if auth.uid() is null then
    raise exception 'Sign in to manage friends.' using errcode = '42501';
  end if;
  delete from public.member_friendships f
  where ((f.requester_id = auth.uid() and f.addressee_id = v_target and f.status in ('pending', 'declined'))
      or (f.status = 'accepted'
          and ((f.requester_id = auth.uid() and f.addressee_id = v_target)
            or (f.addressee_id = auth.uid() and f.requester_id = v_target))));
  if not found then
    raise exception 'No friend request or friendship to remove.' using errcode = 'P0002';
  end if;
  return public.member_friend_state_for(v_target);
end $$;

-- Pending incoming requests for the signed-in member, oldest first, capped.
-- Requesters are named only while their profile is public.
create function public.my_member_friend_requests() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to see friend requests.' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'username', p.username,
      'display_name', nullif(btrim(p.display_name), ''),
      'created_at', f.created_at
    ) order by f.created_at, f.requester_id)
    from (
      select requester_id, created_at
      from public.member_friendships
      where addressee_id = auth.uid() and status = 'pending'
      order by created_at, requester_id
      limit 50
    ) f
    join public.profiles p on p.id = f.requester_id
    where p.public_profile and p.status = 'active' and p.onboarding_completed_at is not null
  ), '[]'::jsonb);
end $$;

revoke all on function public.member_friend_target(text), public.member_friend_state_for(uuid),
  public.my_member_friend_state(text), public.member_friend_request(text),
  public.member_friend_respond(text, boolean), public.member_friend_remove(text),
  public.my_member_friend_requests()
from public, anon, authenticated;
grant execute on function public.my_member_friend_state(text), public.member_friend_request(text),
  public.member_friend_respond(text, boolean), public.member_friend_remove(text),
  public.my_member_friend_requests()
to authenticated;

notify pgrst, 'reload schema';
commit;
