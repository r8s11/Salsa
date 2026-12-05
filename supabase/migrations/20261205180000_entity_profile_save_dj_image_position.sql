-- 20261203120000_instructor_image_position.sql added the instructor photo framing to
-- entity_profile_save by string-patching every `image_url = case …` line in the
-- function. That line also exists in the DJ branch, so the DJ UPDATE gained
-- `image_position = …` even though DJ framing lives in djs.presentation and djs has
-- no image_position column. Every DJ profile save then failed with
-- `column "image_position" does not exist`, before this function could update anything.
--
-- Remove the assignment from the DJ branch only: the instructor branch is the first
-- occurrence, the DJ branch the second.
begin;

do $fix$
declare
  v text := pg_get_functiondef('public.entity_profile_save(text,uuid,jsonb)'::regprocedure);
  that text := E'      image_position = case when p_payload ? \'image_position\' then nullif(btrim(p_payload->>\'image_position\'), \'\') else image_position end,\n';
  found_count int := (length(v) - length(replace(v, that, ''))) / length(that);
  first_at int;
  second_at int;
begin
  if found_count <= 1 then
    return;
  end if;
  if found_count <> 2 then
    raise exception 'Expected two image_position assignments in entity_profile_save, found %', found_count;
  end if;

  first_at := position(that in v);
  second_at := first_at + length(that) - 1 + strpos(substr(v, first_at + length(that)), that);
  execute overlay(v placing '' from second_at for length(that));
end
$fix$;

notify pgrst, 'reload schema';

commit;
