-- Session 119: validated profile media on the existing instructor row.
--
-- * Gallery photos point at storage objects written only by the instructor
--   image function; alt text is required and position is explicit.
-- * Instructional videos are allowlisted provider links parsed to provider/id;
--   raw markup is never stored. Social links reuse the DJ network allowlist
--   and canonical forms (src/features/entities/model/dj/socialLinks.ts).
-- * Cover and portrait URLs live on instructors, set only by the image
--   function after it re-encodes the pixels.
-- * Writes: owner/manager (admins pass entity_workspace_require). Editors,
--   delegates and unrelated members cannot. A refused group changes nothing.
-- * Public read: public_instructor_profile gains gallery, videos and links,
--   active listings only. Existing keys and grants are unchanged.

begin;

alter table public.instructors
  add column if not exists cover_image_url text,
  add column if not exists cover_image_position text;

create table public.instructor_gallery_photos (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  url text not null check (url ~ '^https?://'),
  alt text not null check (char_length(alt) between 1 and 250),
  position integer not null,
  unique (instructor_id, url)
);
create index instructor_gallery_photos_idx on public.instructor_gallery_photos (instructor_id, position);

create table public.instructor_videos (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  provider text not null check (provider in ('youtube', 'vimeo')),
  video_id text not null check (video_id ~ '^[A-Za-z0-9_-]{1,40}$'),
  title text check (title is null or char_length(title) between 1 and 160),
  position integer not null,
  unique (instructor_id, provider, video_id)
);
create index instructor_videos_idx on public.instructor_videos (instructor_id, position);

create table public.instructor_social_links (
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  network text not null check (network in (
    'facebook', 'tiktok', 'youtube', 'soundcloud', 'mixcloud', 'spotify', 'apple_music', 'bandcamp')),
  url text not null check (char_length(url) between 1 and 512),
  primary key (instructor_id, network)
);

alter table public.instructor_gallery_photos enable row level security;
alter table public.instructor_videos enable row level security;
alter table public.instructor_social_links enable row level security;
revoke all on table public.instructor_gallery_photos, public.instructor_videos,
  public.instructor_social_links from public, anon, authenticated;

-- The image function checks owner/manager access before it stores anything.
create or replace function public.instructor_photo_authorize(p_id uuid)
returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.entity_workspace_require('instructor', p_id, array['owner', 'manager']);
end $$;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('instructor-photos', 'instructor-photos', true, 4194304, array['image/jpeg'])
on conflict (id) do nothing;
create policy instructor_processor_only_insert on storage.objects as restrictive for insert to authenticated, anon with check (bucket_id <> 'instructor-photos');
create policy instructor_processor_only_update on storage.objects as restrictive for update to authenticated, anon using (bucket_id <> 'instructor-photos') with check (bucket_id <> 'instructor-photos');
create policy instructor_processor_only_delete on storage.objects as restrictive for delete to authenticated, anon using (bucket_id <> 'instructor-photos');

-- ------------------------------------------------------------
-- Shared readers and validators
-- ------------------------------------------------------------

create or replace function public.instructor_gallery_json(p_instructor_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'url', g.url, 'alt', g.alt, 'position', g.position)
    order by g.position, g.id), '[]'::jsonb)
  from public.instructor_gallery_photos g where g.instructor_id = p_instructor_id;
$$;

create or replace function public.instructor_videos_json(p_instructor_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('provider', v.provider, 'video_id', v.video_id,
      'title', v.title, 'position', v.position) order by v.position, v.id), '[]'::jsonb)
  from public.instructor_videos v where v.instructor_id = p_instructor_id;
$$;

-- Mirrors socialLink() in model/dj/socialLinks.ts: https only, canonical host
-- and path per network, no credentials, ports, whitespace or backslashes.
create or replace function public.instructor_social_link(p_network text, p_value text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v text := btrim(p_value);
  v_host text;
  v_path text;
  v_query text := '';
begin
  if v is null or char_length(v) > 512 or v !~ '^https://' or v ~ '[\s\\]' then return null; end if;
  v_host := lower(split_part(regexp_replace(v, '^https://', ''), '/', 1));
  v_host := regexp_replace(v_host, '[?].*$', '');
  if v_host ~ '[:@]' then return null; end if;
  v_path := regexp_replace(regexp_replace(v, '^https://', ''), '^[^/]*', '');
  if v_path = '' then v_path := '/'; elsif v_path !~ '^/' then v_path := '/' || v_path; end if;
  if p_network = 'facebook' then
    if v_host not in ('facebook.com', 'www.facebook.com', 'm.facebook.com') then return null; end if;
    v_host := 'www.facebook.com';
    if v_path = '/profile.php' and regexp_replace(v, '^.*id=', '') ~ '^[0-9]+' then
      v_query := '?id=' || regexp_replace(v, '^.*id=', '');
    end if;
  elsif p_network = 'tiktok' then
    if v_host not in ('tiktok.com', 'www.tiktok.com', 'm.tiktok.com') then return null; end if;
    v_host := 'www.tiktok.com';
  elsif p_network = 'youtube' then
    if v_host not in ('youtube.com', 'www.youtube.com', 'm.youtube.com') then return null; end if;
    v_host := 'www.youtube.com';
  elsif p_network = 'soundcloud' then
    if v_host not in ('soundcloud.com', 'www.soundcloud.com') then return null; end if;
    v_host := 'soundcloud.com';
  elsif p_network = 'mixcloud' then
    if v_host not in ('mixcloud.com', 'www.mixcloud.com') then return null; end if;
    v_host := 'www.mixcloud.com';
  elsif p_network = 'spotify' then
    if v_host <> 'open.spotify.com' then return null; end if;
    v_path := regexp_replace(v_path, '^/intl-[a-z-]+', '');
  elsif p_network = 'apple_music' then
    if v_host <> 'music.apple.com' then return null; end if;
  elsif p_network = 'bandcamp' then
    if v_host !~ '^[a-z0-9-]+\.bandcamp\.com$' or v_host = 'www.bandcamp.com' then return null; end if;
  else
    return null;
  end if;
  v_path := regexp_replace(v_path, '/+$', '');
  if p_network = 'mixcloud' then v_path := v_path || '/'; end if;
  case p_network
    when 'facebook' then
      if v_path !~ '^/[A-Za-z0-9.]{5,}$' and v_path <> '/profile.php' then return null; end if;
    when 'tiktok' then
      if v_path !~ '^/@[A-Za-z0-9._]{2,24}$' then return null; end if;
    when 'youtube' then
      if v_path !~ '^/(@[A-Za-z0-9._-]{3,30}|channel/UC[A-Za-z0-9_-]{22}|c/[A-Za-z0-9._-]+|user/[A-Za-z0-9]+)$' then return null; end if;
    when 'soundcloud' then
      if v_path !~ '^/[A-Za-z0-9_-]+$' then return null; end if;
    when 'mixcloud' then
      if v_path !~ '^/[A-Za-z0-9_-]+/$' then return null; end if;
    when 'spotify' then
      if v_path !~ '^/(artist|user)/[A-Za-z0-9._-]+$' then return null; end if;
    when 'apple_music' then
      if v_path !~ '^/[a-z]{2}/(artist|curator)/[A-Za-z0-9._~%-]+/[0-9]+$' then return null; end if;
    when 'bandcamp' then
      if v_path not in ('/', '') then return null; end if;
  end case;
  return 'https://' || v_host || v_path || v_query;
end $$;

create or replace function public.instructor_social_links_json(p_instructor_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_object_agg(s.network, s.url), '{}'::jsonb)
  from public.instructor_social_links s where s.instructor_id = p_instructor_id;
$$;

-- ------------------------------------------------------------
-- Team read
-- ------------------------------------------------------------

create or replace function public.instructor_media_manage(p_instructor_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.entity_workspace_require('instructor', p_instructor_id, array['owner', 'manager']);
  return jsonb_build_object(
    'photo_url', (select i.image_url from public.instructors i where i.id = p_instructor_id),
    'cover_url', (select i.cover_image_url from public.instructors i where i.id = p_instructor_id),
    'gallery', public.instructor_gallery_json(p_instructor_id),
    'videos', public.instructor_videos_json(p_instructor_id),
    'links', public.instructor_social_links_json(p_instructor_id));
end $$;

-- ------------------------------------------------------------
-- Group saves
-- ------------------------------------------------------------

-- Gallery order and alt text replace the whole list. URLs must be http(s)
-- paths under instructor-photos: clients cannot point the gallery elsewhere.
create or replace function public.instructor_gallery_save(p_instructor_id uuid, p_photos jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_photo jsonb; v_index integer := 0; v_alt text;
begin
  perform public.entity_workspace_require('instructor', p_instructor_id, array['owner', 'manager']);
  if p_photos is null or jsonb_typeof(p_photos) <> 'array' then
    raise exception 'Send the gallery as a list.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_photos) > 12 then
    raise exception 'A gallery holds up to 12 photos.' using errcode = '22023';
  end if;
  delete from public.instructor_gallery_photos where instructor_id = p_instructor_id;
  for v_photo in select value from jsonb_array_elements(p_photos) loop
    if jsonb_typeof(v_photo) <> 'object' or jsonb_typeof(v_photo -> 'url') <> 'string'
       or (v_photo ->> 'url') !~ '^https?://[^/]+/storage/v1/object/public/instructor-photos/'
    then
      raise exception 'Choose photos uploaded to this listing.' using errcode = '22023';
    end if;
    if jsonb_typeof(v_photo -> 'alt') <> 'string' then
      raise exception 'Describe each photo for readers who cannot see it.' using errcode = '22023';
    end if;
    v_alt := btrim(v_photo ->> 'alt');
    if char_length(v_alt) not between 1 and 250 then
      raise exception 'Describe each photo in 1 to 250 characters.' using errcode = '22023';
    end if;
    begin
      insert into public.instructor_gallery_photos (instructor_id, url, alt, position)
      values (p_instructor_id, v_photo ->> 'url', v_alt, v_index);
    exception when unique_violation then
      raise exception 'Each photo can be listed once.' using errcode = '22023';
    end;
    v_index := v_index + 1;
  end loop;
  return public.instructor_gallery_json(p_instructor_id);
end $$;

-- Videos replace the whole ordered list; provider/id are parsed, never markup.
create or replace function public.instructor_videos_save(p_instructor_id uuid, p_videos jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_video jsonb; v_index integer := 0; v_title text;
begin
  perform public.entity_workspace_require('instructor', p_instructor_id, array['owner', 'manager']);
  if p_videos is null or jsonb_typeof(p_videos) <> 'array' then
    raise exception 'Send videos as a list.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_videos) > 6 then
    raise exception 'List up to 6 instructional videos.' using errcode = '22023';
  end if;
  delete from public.instructor_videos where instructor_id = p_instructor_id;
  for v_video in select value from jsonb_array_elements(p_videos) loop
    if jsonb_typeof(v_video) <> 'object'
       or jsonb_typeof(v_video -> 'provider') <> 'string'
       or (v_video ->> 'provider') not in ('youtube', 'vimeo')
       or jsonb_typeof(v_video -> 'video_id') <> 'string'
       or (v_video ->> 'video_id') !~ '^[A-Za-z0-9_-]{1,40}$'
    then
      raise exception 'Use a YouTube or Vimeo video link.' using errcode = '22023';
    end if;
    v_title := public.instructor_profile_text(v_video, 'title', 160, 'Video title');
    begin
      insert into public.instructor_videos (instructor_id, provider, video_id, title, position)
      values (p_instructor_id, v_video ->> 'provider', v_video ->> 'video_id', v_title, v_index);
    exception when unique_violation then
      raise exception 'Each video can be listed once.' using errcode = '22023';
    end;
    v_index := v_index + 1;
  end loop;
  return public.instructor_videos_json(p_instructor_id);
end $$;

-- Links replace the whole map; every value is canonicalised or refused.
create or replace function public.instructor_links_save(p_instructor_id uuid, p_links jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_key text; v_url text;
begin
  perform public.entity_workspace_require('instructor', p_instructor_id, array['owner', 'manager']);
  if p_links is null or jsonb_typeof(p_links) <> 'object' then
    raise exception 'Send links as an object.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_object_keys(p_links) k
              where k not in ('facebook', 'tiktok', 'youtube', 'soundcloud', 'mixcloud', 'spotify', 'apple_music', 'bandcamp')) then
    raise exception 'Choose a supported network.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_each_text(p_links) e
              where btrim(e.value) <> '' and public.instructor_social_link(e.key, e.value) is null) then
    raise exception 'Use the full profile link on each network.' using errcode = '22023';
  end if;
  delete from public.instructor_social_links where instructor_id = p_instructor_id;
  for v_key, v_url in select key, value from jsonb_each_text(p_links) loop
    if btrim(v_url) = '' then continue; end if;
    v_url := public.instructor_social_link(v_key, v_url);
    if v_url is null then
      raise exception 'Use the full profile link on %.', v_key using errcode = '22023';
    end if;
    insert into public.instructor_social_links (instructor_id, network, url) values (p_instructor_id, v_key, v_url);
  end loop;
  return public.instructor_social_links_json(p_instructor_id);
end $$;

-- ------------------------------------------------------------
-- Public read
-- ------------------------------------------------------------

create or replace function public.public_instructor_profile(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_id uuid;
  v_profile jsonb;
begin
  if p_slug is null or char_length(p_slug) > 200 then
    raise exception 'Invalid slug' using errcode = '22023';
  end if;
  select p.id into v_id from public.public_instructors p where p.slug = p_slug;
  if v_id is null then
    return null;
  end if;
  v_profile := public.instructor_profile_json(v_id, false)
    || jsonb_build_object(
         'photo_url', (select i.image_url from public.instructors i where i.id = v_id),
         'cover_url', (select i.cover_image_url from public.instructors i where i.id = v_id),
         'gallery', public.instructor_gallery_json(v_id),
         'videos', public.instructor_videos_json(v_id),
         'links', public.instructor_social_links_json(v_id),
         'specialties', to_jsonb(coalesce((select a.roles from public.artists a where a.instructor_id = v_id and a.status = 'active' limit 1),
           array['instructor']::text[])),
         'listed_by_instructor', true);
  return (select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
            from jsonb_each(v_profile)
           where value <> 'null'::jsonb and value <> '[]'::jsonb and value <> '{}'::jsonb);
end $$;

revoke all on function public.instructor_photo_authorize(uuid) from public, anon, authenticated;
revoke all on function public.instructor_gallery_json(uuid) from public, anon, authenticated;
revoke all on function public.instructor_videos_json(uuid) from public, anon, authenticated;
revoke all on function public.instructor_social_link(text, text) from public, anon, authenticated;
revoke all on function public.instructor_social_links_json(uuid) from public, anon, authenticated;
revoke all on function public.instructor_media_manage(uuid) from public, anon, authenticated;
revoke all on function public.instructor_gallery_save(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.instructor_videos_save(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.instructor_links_save(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.public_instructor_profile(text) from public, anon, authenticated;

grant execute on function public.instructor_photo_authorize(uuid) to authenticated;
grant execute on function public.instructor_media_manage(uuid) to authenticated;
grant execute on function public.instructor_gallery_save(uuid, jsonb) to authenticated;
grant execute on function public.instructor_videos_save(uuid, jsonb) to authenticated;
grant execute on function public.instructor_links_save(uuid, jsonb) to authenticated;
grant execute on function public.public_instructor_profile(text) to anon, authenticated;

notify pgrst, 'reload schema';
commit;