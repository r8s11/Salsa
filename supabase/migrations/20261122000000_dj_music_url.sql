-- One optional featured music link per DJ (public). Owners/managers save or clear it
-- through the existing entity_profile_save; no new function, grant or policy. The
-- validator accepts only canonical https links to supported pages (Spotify
-- track/album/playlist, Apple Music album/song/playlist, SoundCloud track/set,
-- YouTube watch or youtu.be) with no userinfo, whitespace, port or tracking query.
-- Existing function ACLs are preserved by patching live definitions in place.
begin;

create or replace function public.dj_music_url_is_valid(p_url text)
returns boolean language sql immutable parallel safe as $fn$
  select p_url is null or (
    char_length(p_url) <= 2048 and (
      p_url ~ '^https://open\.spotify\.com/(track|album|playlist)/[A-Za-z0-9]{22}$'
      or p_url ~ '^https://soundcloud\.com/[A-Za-z0-9_-]+/(sets/[A-Za-z0-9_-]+|(?!sets$)[A-Za-z0-9_-]+)$'
      or p_url ~ '^https://music\.apple\.com/[a-z]{2}/(album/[A-Za-z0-9._~%!$&()*+,;=-]+/[0-9]+(\?i=[0-9]+)?|song/[A-Za-z0-9._~%!$&()*+,;=-]+/[0-9]+|playlist/[A-Za-z0-9._~%!$&()*+,;=-]+/pl\.[A-Za-z0-9_-]+)$'
      or p_url ~ '^https://(www\.)?youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$'
      or p_url ~ '^https://youtu\.be/[A-Za-z0-9_-]{11}$'
    )
  )
$fn$;

alter table public.djs add column if not exists music_url text;
alter table public.djs drop constraint if exists djs_music_url_supported_check;
alter table public.djs add constraint djs_music_url_supported_check check (public.dj_music_url_is_valid(music_url));

create or replace function pg_temp.patch_fn(p_src text, p_old text, p_new text)
returns text language plpgsql as $$
begin
  if p_old = '' or (length(p_src) - length(replace(p_src, p_old, ''))) / length(p_old) <> 1 then
    raise exception 'dj music_url migration: expected exactly one occurrence of: %', p_old;
  end if;
  return replace(p_src, p_old, p_new);
end $$;

do $patch$
declare v text;
begin
  v := pg_get_functiondef('public.entity_profile_save(text,uuid,jsonb)'::regprocedure);
  if position('music_url' in v) = 0 then
    v := pg_temp.patch_fn(v,
      $old$when 'dj' then array['description', 'image_url', 'website', 'instagram']$old$,
      $new$when 'dj' then array['description', 'image_url', 'website', 'instagram', 'music_url']$new$);
    v := pg_temp.patch_fn(v, 'update public.djs set', $new$
    if p_payload ? 'music_url' and nullif(btrim(p_payload->>'music_url'), '') is not null
       and not public.dj_music_url_is_valid(p_payload->>'music_url') then
      raise exception 'Music link must be a Spotify, Apple Music, SoundCloud or YouTube https:// link.' using errcode = '22023';
    end if;
    update public.djs set
      music_url    = case when p_payload ? 'music_url'    then nullif(btrim(p_payload->>'music_url'), '')    else music_url end,$new$);
    execute v;
  end if;

  v := pg_get_functiondef('public.entity_workspace(text,uuid)'::regprocedure);
  if position($new$'music_url', d.music_url$new$ in v) = 0 then
    v := pg_temp.patch_fn(v,
      $old$'instagram', d.instagram, 'description', d.description, 'image_url', d.image_url)$old$,
      $new$'instagram', d.instagram, 'description', d.description, 'image_url', d.image_url, 'music_url', d.music_url)$new$);
    execute v;
  end if;

  v := pg_get_functiondef('public.entity_access_public_ref(text,uuid)'::regprocedure);
  if position($new$'music_url',d.music_url$new$ in v) = 0 then
    v := pg_temp.patch_fn(v,
      $old$'website',d.website,'instagram',d.instagram,'origin',null,'category',null) into r from djs d$old$,
      $new$'website',d.website,'instagram',d.instagram,'origin',null,'category',null,'music_url',d.music_url) into r from djs d$new$);
    execute v;
  end if;
end $patch$;

notify pgrst, 'reload schema';
commit;
