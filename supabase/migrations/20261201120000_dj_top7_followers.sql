-- DJ Phase 4, section 2: the Top 7 takes new picks only from DJ pages, venues, and members
-- who follow the DJ and have a public profile. Picks of other kinds (artist, instructor,
-- school, organizer) already in the list stay when the owner saves; they cannot be added anew.
-- The workspace search lists the DJ's public followers instead of needing an exact username.
begin;

create or replace function public.dj_top_friends_save(p_dj_id uuid, p_items jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_item jsonb;
  v_position int;
  v_kind text;
  v_id uuid;
  v_kept text[];
begin
  perform public.entity_workspace_require('dj', p_dj_id, array['owner']);
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 7 then
    raise exception 'Your Top 7 holds up to seven picks.' using errcode = '22023';
  end if;
  perform 1 from public.djs where id = p_dj_id for update;
  -- Picks of kinds no longer offered survive a save only if they were already saved.
  select coalesce(array_agg(t.friend_kind || ':' || t.friend_id), '{}') into v_kept
    from public.dj_top_friends t
   where t.dj_id = p_dj_id and t.friend_kind in ('artist', 'instructor', 'school', 'organizer');
  delete from public.dj_top_friends where dj_id = p_dj_id;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_item) <> 'object' or coalesce(v_item->>'position', '') !~ '^[1-7]$' then
      raise exception 'Each Top 7 pick needs a position from 1 to 7.' using errcode = '22023';
    end if;
    v_position := (v_item->>'position')::int;
    v_kind := v_item->>'kind';
    v_id := null;
    if v_kind = 'member' then
      if coalesce(v_item->>'username', '') ~ '^[A-Za-z0-9_]{3,24}$' then
        select p.id into v_id from public.profiles p where lower(p.username) = lower(v_item->>'username');
      end if;
    elsif v_kind in ('dj', 'artist', 'instructor', 'school', 'organizer', 'venue') then
      if coalesce(v_item->>'id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        v_id := (v_item->>'id')::uuid;
      end if;
    else
      raise exception 'Top 7 picks can be DJs, venues or members who follow you.' using errcode = '22023';
    end if;
    if v_kind in ('artist', 'instructor', 'school', 'organizer') and not (v_kind || ':' || v_id) = any (v_kept) then
      raise exception 'Pick #%: new Top 7 picks can be DJs, venues or members who follow you.', v_position using errcode = '22023';
    end if;
    if v_kind = 'dj' and v_id = p_dj_id then
      raise exception 'Your own profile cannot be in your Top 7.' using errcode = '22023';
    end if;
    if v_kind = 'member' and public.dj_is_blocked(p_dj_id, v_id) then
      raise exception 'Pick #% is a member you blocked. Unblock them first.', v_position using errcode = '22023';
    end if;
    if v_kind = 'member' and not exists (select 1 from public.dj_follows f where f.dj_id = p_dj_id and f.user_id = v_id) then
      raise exception 'Pick #% does not follow your DJ page. Members must follow you to be in your Top 7.', v_position using errcode = '22023';
    end if;
    if v_id is null or public.dj_top_friend_ref(v_kind, v_id) is null then
      raise exception 'Pick #% is not a public Salsa Segura profile.', v_position using errcode = '22023';
    end if;
    begin
      insert into public.dj_top_friends (dj_id, position, friend_kind, friend_id)
      values (p_dj_id, v_position, v_kind, v_id);
    exception when unique_violation then
      raise exception 'Each position and each profile can appear only once in your Top 7.' using errcode = '23505';
    end;
  end loop;
end $$;

-- Picker search: DJ pages and venues by name (2+ characters), and the DJ's followers with a
-- public profile by name or username. An empty query lists followers only.
create or replace function public.dj_top_friend_search(p_dj_id uuid, p_query text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_q text := btrim(coalesce(p_query, ''));
  v_like text;
  v_listings jsonb := '[]'::jsonb;
  v_followers jsonb;
begin
  perform public.entity_workspace_require('dj', p_dj_id, array['owner', 'manager']);
  if char_length(v_q) = 1 or char_length(v_q) > 80 then
    return '[]'::jsonb;
  end if;
  v_like := '%' || replace(replace(replace(ltrim(v_q, '@'), '\', '\\'), '%', '\%'), '_', '\_') || '%';

  select coalesce(jsonb_agg(x.ref order by x.sort_name, x.username), '[]'::jsonb) into v_followers
    from (
      select r.ref, lower(r.ref->>'name') as sort_name, p.username
        from public.dj_follows f
        join public.profiles p on p.id = f.user_id
        cross join lateral (select public.dj_top_friend_ref('member', f.user_id) as ref) r
       where f.dj_id = p_dj_id and r.ref is not null
         and (v_q = '' or p.username ilike v_like or coalesce(p.display_name, '') ilike v_like)
       order by lower(r.ref->>'name'), p.username
       limit 20
    ) x;

  if v_q <> '' then
    with hits as (
      select 'dj'::text as k, d.id, d.name from public.public_djs d where d.name ilike v_like and d.id <> p_dj_id
      union all select 'venue', v.id, v.name from public.venues v where v.status = 'active' and v.name ilike v_like
    ), picked as (
      select k, id, name, lower(name) = lower(v_q) as exact
        from hits
       order by lower(name) = lower(v_q) desc, name, k, id
       limit 20
    )
    select coalesce(jsonb_agg(x.ref order by p.exact desc, p.name, p.k, p.id), '[]'::jsonb) into v_listings
      from picked p
      cross join lateral (select public.dj_top_friend_ref(p.k, p.id) as ref) x
     where x.ref is not null;
  end if;
  return v_followers || v_listings;
end $$;

notify pgrst, 'reload schema';
commit;
