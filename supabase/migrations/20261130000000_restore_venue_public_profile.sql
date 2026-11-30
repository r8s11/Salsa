-- Later entity-reference migrations reset these two public venue fields to null.
-- Keep all other entity branches and the live function's privileges intact.
begin;

do $patch$
declare
  definition text := pg_get_functiondef('public.entity_access_public_ref(text,uuid)'::regprocedure);
  old_fields constant text := $old$'description',null,'image_url',null,'city',v.city$old$;
  new_fields constant text := $new$'description',v.description,'image_url',v.image_url,'city',v.city$new$;
begin
  if strpos(definition, new_fields) > 0 then
    return;
  end if;
  if length(definition) - length(replace(definition, old_fields, '')) <> length(old_fields) then
    raise exception 'Expected exactly one venue projection with null description and image';
  end if;
  execute replace(definition, old_fields, new_fields);
end $patch$;

commit;
