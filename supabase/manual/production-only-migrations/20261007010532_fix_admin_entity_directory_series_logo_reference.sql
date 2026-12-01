-- Production-only history row 20261007010532 (fix_admin_entity_directory_series_logo_reference), removed from schema_migrations on 2026-12-01.
-- Repo equivalent: none; this change exists only in production.
-- Statements as recorded by production (1). Archive only: do not run.

do $migration$
declare v_definition text;
begin
  select pg_get_functiondef('public.admin_entity_directory(text,text,text)'::regprocedure) into v_definition;
  if strpos(v_definition, 's.description,s.image_url,s.city,s.venue_id') = 0 then
    raise exception 'Expected original event_series image reference was not found; aborting safe patch';
  end if;
  v_definition := replace(v_definition,
    's.description,s.image_url,s.city,s.venue_id',
    's.description,s.logo_url AS image_url,s.city,s.venue_id');
  execute v_definition;
end
$migration$;
