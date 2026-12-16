-- Gallery photos can now be uploaded as files from the listing workspace.
-- They land in entity-images under the instructor's own workspace
-- (`instructor/<id>/gallery/<uuid>.webp`), so instructor_gallery_save must
-- accept that prefix. The rule stays as strict as before: only this app's
-- public storage URLs, and an entity-images URL only under this
-- instructor's own folder; alt text stays 1-250 characters.
begin;

create or replace function pg_temp.patch_fn(p_src text, p_old text, p_new text)
returns text language plpgsql as $$
begin
  if p_old = '' or (length(p_src) - length(replace(p_src, p_old, ''))) / length(p_old) <> 1 then
    raise exception 'gallery upload migration: expected exactly one occurrence of: %', p_old;
  end if;
  return replace(p_src, p_old, p_new);
end $$;

do $patch$
declare
  v text;
begin
  v := pg_get_functiondef('public.instructor_gallery_save(uuid,jsonb)'::regprocedure);
  if position('entity-images' in v) = 0 then
    v := pg_temp.patch_fn(v,
      $old$       or (v_photo ->> 'url') !~ '^https?://[^/]+/storage/v1/object/public/instructor-photos/'
$old$,
      $new$       or (
         (v_photo ->> 'url') !~ '^https?://[^/]+/storage/v1/object/public/instructor-photos/'
         and (
           (v_photo ->> 'url') !~ ('^https?://[^/]+/storage/v1/object/public/entity-images/instructor/'
             || p_instructor_id::text || '/gallery/[0-9a-f-]{36}\.webp$')
         )
       )
$new$);
    execute v;
  end if;
end $patch$;

commit;
