-- DJ profile, Phase 1: the soft-retro public DJ page gets a cover, a status
-- line, specialties, influences and interests, social links, an ordered music
-- showcase ("On My Turntable") and a Top 7 of existing public profiles.
--
-- Additive only. Existing djs rows keep every value; new columns are nullable
-- or default to empty. Ownership stays with entity_members (owner/manager save,
-- editors read) through the existing workspace RPCs. Public reads stay behind
-- the SECURITY DEFINER public_entity_detail RPC: the new table has RLS on and no
-- grants, so anon and authenticated clients cannot read or write it directly.
--
-- Live functions (public_entity_detail, entity_workspace, entity_profile_save)
-- are patched in place, like 20261122000000_dj_music_url.sql, so their ACLs and
-- every other branch stay exactly as deployed. Each patch is idempotent.
begin;

-- ------------------------------------------------------------
-- 1. Validators (pure, used by check constraints and the save RPC)
-- ------------------------------------------------------------

-- Adds Mixcloud shows and Bandcamp albums/tracks to the accepted music links.
-- Bandcamp has no slug-based embed, so the page shows it as an outbound link.
create or replace function public.dj_music_url_is_valid(p_url text)
returns boolean language sql immutable parallel safe as $fn$
  select p_url is null or (
    char_length(p_url) <= 2048 and (
      p_url ~ '^https://open\.spotify\.com/(track|album|playlist)/[A-Za-z0-9]{22}$'
      or p_url ~ '^https://soundcloud\.com/[A-Za-z0-9_-]+/(sets/[A-Za-z0-9_-]+|(?!sets$)[A-Za-z0-9_-]+)$'
      or p_url ~ '^https://music\.apple\.com/[a-z]{2}/(album/[A-Za-z0-9._~%!$&()*+,;=-]+/[0-9]+(\?i=[0-9]+)?|song/[A-Za-z0-9._~%!$&()*+,;=-]+/[0-9]+|playlist/[A-Za-z0-9._~%!$&()*+,;=-]+/pl\.[A-Za-z0-9_-]+)$'
      or p_url ~ '^https://(www\.)?youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$'
      or p_url ~ '^https://youtu\.be/[A-Za-z0-9_-]{11}$'
      or p_url ~ '^https://www\.mixcloud\.com/[A-Za-z0-9_-]+/[A-Za-z0-9_-]+/$'
      or p_url ~ '^https://[a-z0-9-]+\.bandcamp\.com/(album|track)/[a-z0-9-]+$'
    )
  )
$fn$;

create or replace function public.dj_music_links_are_valid(p_links text[])
returns boolean language sql immutable parallel safe as $fn$
  select p_links is not null
     and cardinality(p_links) <= 6
     and not exists (select 1 from unnest(p_links) x where x is null or not public.dj_music_url_is_valid(x))
     and (select count(distinct x) from unnest(p_links) x) = cardinality(p_links)
$fn$;

create or replace function public.dj_specialties_are_valid(p_items text[])
returns boolean language sql immutable parallel safe as $fn$
  select p_items is not null
     and cardinality(p_items) <= 8
     and not exists (
       select 1 from unnest(p_items) x
        where x is null or x <> btrim(x) or char_length(x) not between 1 and 40 or x ~ '[[:cntrl:]]'
     )
     and (select count(distinct lower(x)) from unnest(p_items) x) = cardinality(p_items)
$fn$;

-- One profile link per network. Keys outside this list are rejected.
create or replace function public.dj_social_links_are_valid(p_links jsonb)
returns boolean language sql immutable parallel safe as $fn$
  select p_links is not null
     and jsonb_typeof(p_links) = 'object'
     and not exists (
       select 1 from jsonb_each(p_links) e
        where jsonb_typeof(e.value) <> 'string'
           or char_length(e.value #>> '{}') > 512
           or not coalesce((e.value #>> '{}') ~ (case e.key
                when 'facebook'    then '^https://(www\.)?facebook\.com/([A-Za-z0-9.]{5,}|profile\.php\?id=[0-9]+)$'
                when 'tiktok'      then '^https://(www\.)?tiktok\.com/@[A-Za-z0-9._]{2,24}$'
                when 'youtube'     then '^https://(www\.)?youtube\.com/(@[A-Za-z0-9._-]{3,30}|channel/UC[A-Za-z0-9_-]{22}|c/[A-Za-z0-9._-]+|user/[A-Za-z0-9]+)$'
                when 'soundcloud'  then '^https://soundcloud\.com/[A-Za-z0-9_-]+$'
                when 'mixcloud'    then '^https://www\.mixcloud\.com/[A-Za-z0-9_-]+/$'
                when 'spotify'     then '^https://open\.spotify\.com/(artist|user)/[A-Za-z0-9._-]+$'
                when 'apple_music' then '^https://music\.apple\.com/[a-z]{2}/(artist|curator)/[A-Za-z0-9._~%-]+/[0-9]+$'
                when 'bandcamp'    then '^https://[a-z0-9-]+\.bandcamp\.com$'
              end), false)
     )
$fn$;

-- ------------------------------------------------------------
-- 2. Profile columns
-- ------------------------------------------------------------

alter table public.djs
  add column if not exists tagline text,
  add column if not exists cover_image_url text,
  add column if not exists specialties text[] not null default '{}',
  add column if not exists influences text,
  add column if not exists interests text,
  add column if not exists social_links jsonb not null default '{}'::jsonb,
  add column if not exists music_links text[] not null default '{}';

-- The single featured link becomes the first turntable slot.
update public.djs set music_links = array[music_url]
 where music_url is not null and music_links = '{}';

alter table public.djs drop constraint if exists djs_tagline_check;
alter table public.djs add constraint djs_tagline_check
  check (tagline is null or (char_length(tagline) between 1 and 140 and tagline !~ '[[:cntrl:]]'));
alter table public.djs drop constraint if exists djs_cover_image_url_check;
alter table public.djs add constraint djs_cover_image_url_check
  check (cover_image_url is null or (char_length(cover_image_url) <= 2048 and cover_image_url ~ '^https://[^[:space:]]+$'));
alter table public.djs drop constraint if exists djs_specialties_check;
alter table public.djs add constraint djs_specialties_check check (public.dj_specialties_are_valid(specialties));
alter table public.djs drop constraint if exists djs_influences_check;
alter table public.djs add constraint djs_influences_check check (influences is null or char_length(influences) between 1 and 1000);
alter table public.djs drop constraint if exists djs_interests_check;
alter table public.djs add constraint djs_interests_check check (interests is null or char_length(interests) between 1 and 1000);
alter table public.djs drop constraint if exists djs_social_links_check;
alter table public.djs add constraint djs_social_links_check check (public.dj_social_links_are_valid(social_links));
alter table public.djs drop constraint if exists djs_music_links_check;
alter table public.djs add constraint djs_music_links_check check (public.dj_music_links_are_valid(music_links));

-- music_url stays the first music link, so the deployed single-link editor and
-- player keep working until the new frontend ships. Writing music_links sets
-- music_url; writing only music_url replaces the first slot (clearing it
-- promotes the next link).
create or replace function public.djs_sync_music_links()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    if new.music_links = '{}' and new.music_url is not null then
      new.music_links := array[new.music_url];
    else
      new.music_url := new.music_links[1];
    end if;
  elsif new.music_links is distinct from old.music_links then
    new.music_url := new.music_links[1];
  elsif new.music_url is distinct from old.music_url then
    new.music_links := case
      when new.music_url is null then coalesce(old.music_links[2:], '{}')
      else array[new.music_url] || coalesce(array(
        select x from unnest(old.music_links[2:]) with ordinality as rest(x, n)
         where x <> new.music_url order by n), '{}')
    end;
    new.music_url := new.music_links[1];
  end if;
  return new;
end $$;

drop trigger if exists djs_sync_music_links on public.djs;
create trigger djs_sync_music_links
  before insert or update of music_url, music_links on public.djs
  for each row execute function public.djs_sync_music_links();

-- ------------------------------------------------------------
-- 3. Top 7
-- ------------------------------------------------------------

-- Picks reference existing public profiles; nothing here creates an entity.
-- friend_id is the row id of the picked listing, or profiles.id for a member.
create table if not exists public.dj_top_friends (
  dj_id       uuid not null references public.djs (id) on delete cascade,
  position    smallint not null check (position between 1 and 7),
  friend_kind text not null check (friend_kind in ('dj', 'artist', 'instructor', 'school', 'organizer', 'venue', 'member')),
  friend_id   uuid not null,
  created_at  timestamptz not null default now(),
  primary key (dj_id, position),
  constraint dj_top_friends_unique_friend unique (dj_id, friend_kind, friend_id),
  constraint dj_top_friends_not_self check (not (friend_kind = 'dj' and friend_id = dj_id))
);
create index if not exists dj_top_friends_friend_idx on public.dj_top_friends (friend_kind, friend_id);

alter table public.dj_top_friends enable row level security;
revoke all on table public.dj_top_friends from public, anon, authenticated;

-- The public card for one pick, or null when it is not (or no longer) public.
-- Members follow public_member_profile: public, active, onboarded, with a username.
create or replace function public.dj_top_friend_ref(p_kind text, p_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when p_kind = 'member' then (
      select jsonb_build_object('kind', 'member', 'name', coalesce(nullif(btrim(p.display_name), ''), p.username),
                                'slug', p.username, 'image_url', p.avatar_url)
        from public.profiles p
       where p.id = p_id and p.public_profile and p.status = 'active'
         and p.onboarding_completed_at is not null and p.username ~ '^[A-Za-z0-9_]{3,24}$')
    when p_kind in ('dj', 'artist', 'instructor', 'school', 'organizer', 'venue') then (
      select jsonb_build_object('kind', r->'kind', 'id', r->'id', 'name', r->'name', 'slug', r->'slug', 'image_url', r->'image_url')
        from (select public.entity_access_public_ref(p_kind, p_id) as r) x
       where x.r is not null)
  end
$$;

-- Public extras for one active DJ, appended to public_entity_detail('dj', …).
create or replace function public.dj_public_profile(p_dj_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'tagline', d.tagline,
    'cover_image_url', d.cover_image_url,
    'specialties', to_jsonb(d.specialties),
    'influences', d.influences,
    'interests', d.interests,
    'social_links', d.social_links,
    'music_links', to_jsonb(d.music_links),
    'top_friends', coalesce((
      select jsonb_agg(jsonb_build_object('position', f.position) || x.ref order by f.position)
        from public.dj_top_friends f
        cross join lateral (select public.dj_top_friend_ref(f.friend_kind, f.friend_id) as ref) x
       where f.dj_id = d.id and x.ref is not null), '[]'::jsonb))
  from public.djs d
  where d.id = p_dj_id and d.status = 'active'
$$;

-- The workspace view of the Top 7: unavailable picks stay visible to the team
-- (without any detail) so they can see what a save will drop.
create or replace function public.dj_workspace_top_friends(p_dj_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(
           jsonb_build_object('position', f.position, 'kind', f.friend_kind, 'available', x.ref is not null)
           || coalesce(x.ref, '{}'::jsonb) order by f.position), '[]'::jsonb)
    from public.dj_top_friends f
    cross join lateral (select public.dj_top_friend_ref(f.friend_kind, f.friend_id) as ref) x
   where f.dj_id = p_dj_id
$$;

-- Replaces the whole Top 7 in one transaction. Items:
--   {"position": 1-7, "kind": "dj|artist|instructor|school|organizer|venue", "id": uuid}
--   {"position": 1-7, "kind": "member", "username": text}
-- Every pick must be public at save time; positions and profiles appear once.
create or replace function public.dj_top_friends_save(p_dj_id uuid, p_items jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_item jsonb;
  v_position int;
  v_kind text;
  v_id uuid;
begin
  perform public.entity_workspace_require('dj', p_dj_id, array['owner', 'manager']);
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 7 then
    raise exception 'Your Top 7 holds up to seven picks.' using errcode = '22023';
  end if;
  perform 1 from public.djs where id = p_dj_id for update;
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
      raise exception 'Top 7 picks can be DJs, artists, instructors, schools, organizers, venues or members.' using errcode = '22023';
    end if;
    if v_kind = 'dj' and v_id = p_dj_id then
      raise exception 'Your own profile cannot be in your Top 7.' using errcode = '22023';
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

-- Picker search for the workspace: public listings by name, plus one public
-- member by exact username (member profiles are never listed or searched).
create or replace function public.dj_top_friend_search(p_dj_id uuid, p_query text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_q text := btrim(coalesce(p_query, ''));
  v_like text;
  v_username text;
  v_result jsonb;
begin
  perform public.entity_workspace_require('dj', p_dj_id, array['owner', 'manager']);
  if char_length(v_q) not between 2 and 80 then
    return '[]'::jsonb;
  end if;
  v_like := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  v_username := ltrim(v_q, '@');

  with hits as (
    select 'dj'::text as k, d.id, d.name from public.public_djs d where d.name ilike v_like and d.id <> p_dj_id
    union all select 'artist', a.id, a.name from public.public_artists a where a.name ilike v_like
    union all select 'instructor', i.id, i.name from public.public_instructors i where i.name ilike v_like
    union all select 'school', s.id, s.name from public.public_schools s where s.name ilike v_like
    union all select 'organizer', o.id, o.name from public.organizers o where o.status = 'active' and o.name ilike v_like
    union all select 'venue', v.id, v.name from public.venues v where v.status = 'active' and v.name ilike v_like
  ), picked as (
    select k, id, name, lower(name) = lower(v_q) as exact
      from hits
     order by lower(name) = lower(v_q) desc, name, k, id
     limit 20
  )
  select coalesce(jsonb_agg(x.ref order by p.exact desc, p.name, p.k, p.id), '[]'::jsonb) into v_result
    from picked p
    cross join lateral (select public.dj_top_friend_ref(p.k, p.id) as ref) x
   where x.ref is not null;

  if v_username ~ '^[A-Za-z0-9_]{3,24}$' then
    v_result := coalesce((
      select jsonb_agg(x.ref)
        from public.profiles pr
        cross join lateral (select public.dj_top_friend_ref('member', pr.id) as ref) x
       where lower(pr.username) = lower(v_username) and x.ref is not null), '[]'::jsonb) || v_result;
  end if;
  return v_result;
end $$;

-- ------------------------------------------------------------
-- 4. Save path: payload checks with readable messages
-- ------------------------------------------------------------

-- Turns a JSON array of strings into a trimmed text[] without blanks.
create or replace function public.dj_text_list(p_value jsonb)
returns text[] language sql immutable parallel safe as $fn$
  select case when p_value is null or jsonb_typeof(p_value) <> 'array' then '{}'::text[]
    else coalesce((select array_agg(btrim(e.value #>> '{}') order by e.n)
                     from jsonb_array_elements(p_value) with ordinality as e(value, n)
                    where btrim(e.value #>> '{}') <> ''), '{}'::text[]) end
$fn$;

-- Drops blank values from a JSON object of strings.
create or replace function public.dj_social_links_normalize(p_value jsonb)
returns jsonb language sql immutable parallel safe as $fn$
  select case when p_value is null or jsonb_typeof(p_value) <> 'object' then '{}'::jsonb
    else coalesce((select jsonb_object_agg(e.key, btrim(e.value #>> '{}'))
                     from jsonb_each(p_value) e
                    where btrim(coalesce(e.value #>> '{}', '')) <> ''), '{}'::jsonb) end
$fn$;

create or replace function public.dj_profile_payload_check(p_payload jsonb)
returns void language plpgsql immutable set search_path = public, pg_temp as $$
declare v text;
begin
  if p_payload ? 'tagline' then
    v := nullif(btrim(p_payload->>'tagline'), '');
    if v is not null and (char_length(v) > 140 or v ~ '[[:cntrl:]]') then
      raise exception 'Status must be one line of 140 characters or fewer.' using errcode = '22023';
    end if;
  end if;
  if p_payload ? 'cover_image_url' then
    v := nullif(btrim(p_payload->>'cover_image_url'), '');
    if v is not null and (char_length(v) > 2048 or v !~ '^https://[^[:space:]]+$') then
      raise exception 'Cover image must be a full https:// link.' using errcode = '22023';
    end if;
  end if;
  if p_payload ? 'specialties' and (
       jsonb_typeof(p_payload->'specialties') <> 'array'
       or exists (select 1 from jsonb_array_elements(p_payload->'specialties') e where jsonb_typeof(e) <> 'string')
       or not public.dj_specialties_are_valid(public.dj_text_list(p_payload->'specialties'))) then
    raise exception 'List up to 8 specialties, each 40 characters or fewer, without repeats.' using errcode = '22023';
  end if;
  if p_payload ? 'influences' and char_length(btrim(coalesce(p_payload->>'influences', ''))) > 1000 then
    raise exception 'Influences must be 1,000 characters or fewer.' using errcode = '22023';
  end if;
  if p_payload ? 'interests' and char_length(btrim(coalesce(p_payload->>'interests', ''))) > 1000 then
    raise exception 'Interests must be 1,000 characters or fewer.' using errcode = '22023';
  end if;
  if p_payload ? 'social_links' and (
       jsonb_typeof(p_payload->'social_links') <> 'object'
       or exists (select 1 from jsonb_each(p_payload->'social_links') e where jsonb_typeof(e.value) <> 'string')
       or not public.dj_social_links_are_valid(public.dj_social_links_normalize(p_payload->'social_links'))) then
    raise exception 'Social links must be profile links on Facebook, TikTok, YouTube, SoundCloud, Mixcloud, Spotify, Apple Music or Bandcamp.' using errcode = '22023';
  end if;
  if p_payload ? 'music_links' and (
       jsonb_typeof(p_payload->'music_links') <> 'array'
       or exists (select 1 from jsonb_array_elements(p_payload->'music_links') e where jsonb_typeof(e) <> 'string')
       or not public.dj_music_links_are_valid(public.dj_text_list(p_payload->'music_links'))) then
    raise exception 'Add up to 6 music links from Spotify, SoundCloud, Apple Music, YouTube, Mixcloud or Bandcamp, each once.' using errcode = '22023';
  end if;
end $$;

create or replace function pg_temp.patch_fn(p_src text, p_old text, p_new text)
returns text language plpgsql as $$
begin
  if p_old = '' or (length(p_src) - length(replace(p_src, p_old, ''))) / length(p_old) <> 1 then
    raise exception 'dj profile phase 1 migration: expected exactly one occurrence of: %', p_old;
  end if;
  return replace(p_src, p_old, p_new);
end $$;

do $patch$
declare v text;
begin
  -- Public detail: DJ pages get their profile extras and Top 7.
  v := pg_get_functiondef('public.public_entity_detail(text,text)'::regprocedure);
  if position('dj_public_profile' in v) = 0 then
    v := pg_temp.patch_fn(v,
      $old$return jsonb_build_object('entity',v_ref,'upcoming',v_up,'past',v_past,'related',v_related);$old$,
      $new$return jsonb_build_object('entity',v_ref,'upcoming',v_up,'past',v_past,'related',v_related)
    || case when p_kind='dj' then jsonb_build_object('dj_profile',public.dj_public_profile(v_id)) else '{}'::jsonb end;$new$);
    execute v;
  end if;

  -- Workspace read: the team sees every editable field and the saved Top 7.
  v := pg_get_functiondef('public.entity_workspace(text,uuid)'::regprocedure);
  if position('dj_workspace_top_friends' in v) = 0 then
    v := pg_temp.patch_fn(v,
      $old$'image_url', d.image_url, 'music_url', d.music_url)$old$,
      $new$'image_url', d.image_url, 'music_url', d.music_url,
      'tagline', d.tagline, 'cover_image_url', d.cover_image_url, 'specialties', to_jsonb(d.specialties),
      'influences', d.influences, 'interests', d.interests, 'social_links', d.social_links,
      'music_links', to_jsonb(d.music_links), 'top_friends', public.dj_workspace_top_friends(d.id))$new$);
    execute v;
  end if;

  -- Save: owners and managers write the new fields; checks run before the update.
  v := pg_get_functiondef('public.entity_profile_save(text,uuid,jsonb)'::regprocedure);
  if position('dj_profile_payload_check' in v) = 0 then
    v := pg_temp.patch_fn(v,
      $old$when 'dj' then array['description', 'image_url', 'website', 'instagram', 'music_url']$old$,
      $new$when 'dj' then array['description', 'image_url', 'website', 'instagram', 'music_url',
      'tagline', 'cover_image_url', 'specialties', 'influences', 'interests', 'social_links', 'music_links']$new$);
    v := pg_temp.patch_fn(v, 'update public.djs set', $new$perform public.dj_profile_payload_check(p_payload);
    update public.djs set
      tagline         = case when p_payload ? 'tagline'         then nullif(btrim(p_payload->>'tagline'), '')         else tagline end,
      cover_image_url = case when p_payload ? 'cover_image_url' then nullif(btrim(p_payload->>'cover_image_url'), '') else cover_image_url end,
      specialties     = case when p_payload ? 'specialties'     then public.dj_text_list(p_payload->'specialties')    else specialties end,
      influences      = case when p_payload ? 'influences'      then nullif(btrim(p_payload->>'influences'), '')      else influences end,
      interests       = case when p_payload ? 'interests'       then nullif(btrim(p_payload->>'interests'), '')       else interests end,
      social_links    = case when p_payload ? 'social_links'    then public.dj_social_links_normalize(p_payload->'social_links') else social_links end,
      music_links     = case when p_payload ? 'music_links'     then public.dj_text_list(p_payload->'music_links')    else music_links end,$new$);
    execute v;
  end if;
end $patch$;

-- ------------------------------------------------------------
-- 5. Grants
-- ------------------------------------------------------------

revoke all on function
  public.dj_top_friend_ref(text, uuid),
  public.dj_public_profile(uuid),
  public.dj_workspace_top_friends(uuid),
  public.dj_top_friends_save(uuid, jsonb),
  public.dj_top_friend_search(uuid, text),
  public.djs_sync_music_links()
from public, anon, authenticated;
grant execute on function
  public.dj_top_friends_save(uuid, jsonb),
  public.dj_top_friend_search(uuid, text)
to authenticated;

notify pgrst, 'reload schema';
commit;
