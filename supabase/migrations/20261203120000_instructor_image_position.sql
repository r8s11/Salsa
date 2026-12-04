-- Artist (instructor) profile photo framing.
--
-- DJ pages have stored an image position since 20261201100000_dj_image_positions.sql.
-- Instructors had an image URL but nowhere to keep the owner's framing, so the
-- public artist page always cropped from the centre and the editor's drag had
-- nothing to save. This adds the column and threads it through the three
-- contracts the app already uses: the public ref, the workspace read, and
-- entity_profile_save. The value format is the DJ one: "x% y%", null when centred.

begin;

alter table public.instructors add column if not exists image_position text;

alter table public.instructors drop constraint if exists instructors_image_position_check;
alter table public.instructors add constraint instructors_image_position_check
  check (image_position is null or image_position ~ '^(100|[1-9]?[0-9])% (100|[1-9]?[0-9])%$');

create or replace function pg_temp.patch_fn(p_src text, p_old text, p_new text)
returns text
language plpgsql
as $$
begin
  if position(p_old in p_src) = 0 then
    raise notice 'Patch anchor missing: %', left(p_old, 180);
    return p_src;
  end if;
  return replace(p_src, p_old, p_new);
end $$;

-- Public pages: the artist ref carries the saved framing.
do $patch$
declare v text;
begin
  v := pg_get_functiondef('public.entity_access_public_ref(text,uuid)'::regprocedure);
  if position('i.image_position' in v) = 0 then
    v := pg_temp.patch_fn(v,
      $old$'image_url',i.image_url,'city',i.city$old$,
      $new$'image_url',i.image_url,'image_position',i.image_position,'city',i.city$new$);
    execute v;
  end if;
end
$patch$;

-- Workspace read: the editor shows the saved framing.
do $patch$
declare v text;
begin
  v := pg_get_functiondef('public.entity_workspace(text,uuid)'::regprocedure);
  if position('i.image_position' in v) = 0 then
    v := pg_temp.patch_fn(v,
      $old$'image_url', i.image_url$old$,
      $new$'image_url', i.image_url, 'image_position', i.image_position$new$);
    execute v;
  end if;
end
$patch$;

-- Profile save: owners and managers may set the framing with the photo.
do $patch$
declare v text;
begin
  v := pg_get_functiondef('public.entity_profile_save(text,uuid,jsonb)'::regprocedure);

  v := pg_temp.patch_fn(v,
    $old$when 'instructor' then array['description', 'image_url', 'website', 'instagram', 'organization', 'specialties']$old$,
    $new$when 'instructor' then array['description', 'image_url', 'image_position', 'website', 'instagram', 'organization', 'specialties']$new$);

  v := pg_temp.patch_fn(v,
    $old$image_url    = case when p_payload ? 'image_url'    then nullif(btrim(p_payload->>'image_url'), '')    else image_url end,$old$,
    $new$image_url    = case when p_payload ? 'image_url'    then nullif(btrim(p_payload->>'image_url'), '')    else image_url end,
      image_position = case when p_payload ? 'image_position' then nullif(btrim(p_payload->>'image_position'), '') else image_position end,$new$);

  execute v;
end
$patch$;

notify pgrst, 'reload schema';

commit;