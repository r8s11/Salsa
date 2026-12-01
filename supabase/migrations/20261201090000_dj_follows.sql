-- DJ Phase 4, section 1: members follow DJ pages (one-way). Follows belong to the
-- listing: archiving the DJ hides them (the RPCs read only active DJs), a hard delete
-- cascades, and deleting the member's account cascades through profiles.
-- Blocks arrive in a later migration and add their own check to dj_follow.
begin;

create table public.dj_follows (
  dj_id      uuid not null references public.djs (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (dj_id, user_id)
);
create index dj_follows_user_idx on public.dj_follows (user_id);
create index dj_follows_recent_idx on public.dj_follows (dj_id, created_at desc);

alter table public.dj_follows enable row level security;
revoke all on table public.dj_follows from public, anon, authenticated;

-- Follow an active DJ page. The verified owner cannot follow their own page.
create function public.dj_follow(p_dj_id uuid) returns void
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
  insert into public.dj_follows (dj_id, user_id) values (p_dj_id, auth.uid())
  on conflict do nothing;
end $$;

-- Unfollow also removes the member from that DJ's Top 7 (design section 2).
create function public.dj_unfollow(p_dj_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to unfollow this DJ.' using errcode = '42501';
  end if;
  delete from public.dj_follows where dj_id = p_dj_id and user_id = auth.uid();
  delete from public.dj_top_friends where dj_id = p_dj_id and friend_kind = 'member' and friend_id = auth.uid();
end $$;

-- The signed-in member's relationship to one DJ page, for the follow button.
create function public.my_dj_follow_state(p_dj_id uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'following', exists (select 1 from public.dj_follows f where f.dj_id = d.id and f.user_id = auth.uid()),
    'can_follow', auth.uid() is not null and public.account_is_active(auth.uid())
                  and public.dj_owner_id(d.id) is distinct from auth.uid())
  from public.djs d
  where d.id = p_dj_id and d.status = 'active'
$$;

-- Public followers of an active DJ page. The total counts every follower with an active
-- account; the list names only members whose profile is public (dj_top_friend_ref
-- applies the public_member_profile rules). Private followers are never identified.
create function public.public_dj_followers(p_slug text, p_limit integer default 24, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_dj uuid;
begin
  if coalesce(p_limit, 24) < 1 or coalesce(p_offset, 0) < 0 then
    raise exception 'invalid pagination' using errcode = '22023';
  end if;
  select id into v_dj from public.djs where slug = p_slug and status = 'active';
  if v_dj is null then return null; end if;
  return jsonb_build_object(
    'total', (select count(*) from public.dj_follows f where f.dj_id = v_dj and public.account_is_active(f.user_id)),
    'items', coalesce((
      select jsonb_agg(q.ref order by q.created_at desc, q.user_id)
        from (
          select f.user_id, f.created_at, x.ref
            from public.dj_follows f
            cross join lateral (select public.dj_top_friend_ref('member', f.user_id) as ref) x
           where f.dj_id = v_dj and x.ref is not null
           order by f.created_at desc, f.user_id
          offset coalesce(p_offset, 0) limit least(coalesce(p_limit, 24), 100)
        ) q), '[]'::jsonb));
end $$;

revoke all on function public.dj_follow(uuid), public.dj_unfollow(uuid), public.my_dj_follow_state(uuid),
  public.public_dj_followers(text, integer, integer)
from public, anon, authenticated;
grant execute on function public.dj_follow(uuid), public.dj_unfollow(uuid), public.my_dj_follow_state(uuid) to authenticated;
grant execute on function public.public_dj_followers(text, integer, integer) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
