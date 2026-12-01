-- Production-only history row 20261028210057 (event_neighborhood_drift_safe), removed from schema_migrations on 2026-12-01.
-- Repo equivalent: supabase/migrations/20261028120200_event_neighborhoods.sql
-- Statements as recorded by production (1). Archive only: do not run.

set local lock_timeout='3s';
set local statement_timeout='15s';
-- Recovery for the untracked neighborhood SQL attempted in Dashboard on 2026-10-28.
-- NOT a replacement for 20261025120000_nyc_event_sublocations.sql.
-- Prerequisites: deployed event types, multiple flyers, and borough support.
-- Execute inside ONE transaction; unknown drift aborts without partial changes.
-- No migration-history repair or school/instructor changes are included.

-- Curated event neighborhoods. Existing rows stay NULL; no location is inferred.
-- This migration extends the established sublocation RPC patching pattern so
-- authorization, provenance, entity review, and existing grants remain intact.

alter table public.events add column if not exists neighborhood text;

create or replace function public.event_neighborhood_catalog()
returns table(city text, borough text, slug text)
language sql
immutable
set search_path = public, pg_temp
as $$
  values
    ('new-york-city','manhattan','harlem'),('new-york-city','manhattan','washington-heights'),('new-york-city','manhattan','east-village'),('new-york-city','manhattan','chelsea'),('new-york-city','manhattan','midtown'),
    ('new-york-city','brooklyn','williamsburg'),('new-york-city','brooklyn','bushwick'),('new-york-city','brooklyn','downtown-brooklyn'),('new-york-city','brooklyn','park-slope'),
    ('new-york-city','queens','astoria'),('new-york-city','queens','long-island-city'),('new-york-city','queens','jackson-heights'),('new-york-city','queens','flushing'),
    ('new-york-city','bronx','mott-haven'),('new-york-city','bronx','fordham'),('new-york-city','bronx','kingsbridge'),
    ('new-york-city','staten-island','st-george'),('new-york-city','staten-island','tompkinsville'),('new-york-city','staten-island','stapleton'),
    ('boston',null,'allston'),('boston',null,'brighton'),('boston',null,'back-bay'),('boston',null,'south-end'),('boston',null,'jamaica-plain'),('boston',null,'dorchester'),('boston',null,'roxbury'),('boston',null,'east-boston'),
    ('atlanta',null,'midtown-atlanta'),('atlanta',null,'downtown-atlanta'),('atlanta',null,'buckhead'),('atlanta',null,'old-fourth-ward'),
    ('los-angeles',null,'hollywood'),('los-angeles',null,'downtown-los-angeles'),('los-angeles',null,'silver-lake'),('los-angeles',null,'echo-park'),
    ('miami',null,'little-havana'),('miami',null,'wynwood'),('miami',null,'brickell'),('miami',null,'downtown-miami'),
    ('orlando',null,'downtown-orlando'),('orlando',null,'mills-50'),('orlando',null,'college-park'),('orlando',null,'thornton-park'),
    ('san-francisco',null,'mission-district'),('san-francisco',null,'soma'),('san-francisco',null,'castro'),('san-francisco',null,'north-beach'),
    ('washington-dc',null,'adams-morgan'),('washington-dc',null,'columbia-heights'),('washington-dc',null,'dupont-circle'),('washington-dc',null,'u-street')
$$;
revoke all on function public.event_neighborhood_catalog() from public, anon, authenticated;

create or replace function public.event_neighborhood_valid(p_city text, p_borough text, p_value text)
returns boolean
language sql
immutable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.event_neighborhood_catalog() n
    where n.city = p_city and n.borough is not distinct from p_borough and n.slug = p_value
  )
$$;
revoke all on function public.event_neighborhood_valid(text,text,text) from public;
grant execute on function public.event_neighborhood_valid(text,text,text) to anon, authenticated, service_role;

create or replace function public.event_neighborhood_resolve(
  p_city text, p_borough text, p_value text, p_stale_ok boolean default false
)
returns text
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v text := nullif(btrim(p_value), '');
begin
  if v is null then return null; end if;
  if public.event_neighborhood_valid(p_city, p_borough, v) then return v; end if;
  if coalesce(p_stale_ok, false) then return null; end if;
  raise exception 'invalid neighborhood for city and borough: %', v using errcode = '22023';
end $$;
revoke all on function public.event_neighborhood_resolve(text,text,text,boolean) from public, anon, authenticated;

alter table public.events drop constraint if exists events_neighborhood_check;
alter table public.events add constraint events_neighborhood_check check (
  neighborhood is null or public.event_neighborhood_valid(city, sublocation, neighborhood)
);
create index if not exists events_approved_city_sublocation_neighborhood_event_date_idx
  on public.events (city, sublocation, neighborhood, event_date) where status = 'approved';
grant update (neighborhood) on public.events to authenticated;
comment on column public.events.neighborhood is
  'Optional curated neighborhood slug valid only for its catalog city and borough; NULL means unassigned.';

-- Direct owner writes (including submitter edits) cannot retain a stale child
-- when a city or borough moves. An explicit replacement is validated by CHECK.
create or replace function public.events_normalize_neighborhood()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.neighborhood := nullif(btrim(new.neighborhood), '');
  if (new.city is distinct from old.city or new.sublocation is distinct from old.sublocation)
     and new.neighborhood is not distinct from old.neighborhood then
    new.neighborhood := null;
  end if;
  return new;
end $$;
revoke all on function public.events_normalize_neighborhood() from public, anon, authenticated;

create or replace function public.events_validate_neighborhood()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.neighborhood := nullif(btrim(new.neighborhood), '');
  if new.neighborhood is not null
     and not public.event_neighborhood_valid(new.city, new.sublocation, new.neighborhood) then
    raise exception 'invalid neighborhood for city and borough: %', new.neighborhood using errcode = '22023';
  end if;
  return new;
end $$;
revoke all on function public.events_validate_neighborhood() from public, anon, authenticated;
drop trigger if exists events_neighborhood_validate on public.events;
create trigger events_neighborhood_validate before insert or update of neighborhood on public.events
for each row execute function public.events_validate_neighborhood();
drop trigger if exists events_normalize_neighborhood on public.events;
create trigger events_normalize_neighborhood before update of city, sublocation on public.events
for each row execute function public.events_normalize_neighborhood();

-- Preserve the live projection, filters, column ordinals, options and grants.
-- Append only the new field; never reconstruct a potentially drifted view.
do $view$
declare definition text;
begin
  if not exists (select 1 from pg_attribute where attrelid='public.public_events'::regclass
      and attname='neighborhood' and attnum>0 and not attisdropped) then
    definition := rtrim(pg_get_viewdef('public.public_events'::regclass, true), E'; \n');
    execute 'create or replace view public.public_events as select projection.*, event.neighborhood from ('
      || definition || ') projection join public.events event on event.id=projection.id';
  end if;
end $view$;

create or replace function pg_temp.neighborhood_patch(p_src text, p_old text, p_new text)
returns text language plpgsql as $$
declare
  pattern text := '';
  ch text;
  quoted boolean := false;
  hits text[];
  matched text;
begin
  if coalesce(p_old, '') = '' then
    raise exception 'event neighborhood migration: empty anchor';
  end if;
  -- Escape regex syntax; tolerate formatting only outside SQL string literals.
  -- Keep the exact-one guard: missing/duplicate anchors abort the transaction.
  for i in 1..length(p_old) loop
    ch := substr(p_old, i, 1);
    if ch = chr(39) then quoted := not quoted; end if;
    if not quoted and ch ~ '[[:space:]]' then
      pattern := pattern || '[[:space:]]*';
    elsif position(ch in E'\\.^$|()[]{}*+?') > 0 then
      pattern := pattern || chr(92) || ch;
      if not quoted and ch = '(' then pattern := pattern || '[[:space:]]*'; end if;
    else
      pattern := pattern || ch;
    end if;
  end loop;
  select array_agg(m[1]) into hits
  from regexp_matches(p_src, '(' || pattern || ')', 'g') m;
  if coalesce(cardinality(hits), 0) <> 1 then
    raise exception 'event neighborhood migration: expected exactly one occurrence of: %', p_old;
  end if;
  matched := hits[1];
  return replace(p_src, matched, p_new);
end $$;

do $patch$
declare
  v text;
begin
  -- Admin/moderator create and edit, bulk imports, and CSV all use this RPC.
  v := pg_get_functiondef('public.save_event_with_entities(uuid,jsonb,boolean)'::regprocedure);
  if v !~ 'event_neighborhood_resolve' then
    v := pg_temp.neighborhood_patch(v, 'v_sublocation text;', 'v_sublocation text; v_neighborhood text;');
    v := pg_temp.neighborhood_patch(v,
      'v_sublocation:=nullif(btrim(p_payload->>''sublocation''),'''');',
      'v_sublocation:=nullif(btrim(p_payload->>''sublocation''),''''); v_neighborhood:=nullif(btrim(p_payload->>''neighborhood''),'''');');
    v := pg_temp.neighborhood_patch(v,
      'v_sublocation:=public.event_sublocation_resolve(case when p_payload?''city'' then v_city when p_event_id is not null then e.city end, case when p_payload?''sublocation'' then v_sublocation when p_event_id is not null then e.sublocation end, p_event_id is not null and not p_payload?''sublocation'');',
      'v_sublocation:=public.event_sublocation_resolve(case when p_payload?''city'' then v_city when p_event_id is not null then e.city end, case when p_payload?''sublocation'' then v_sublocation when p_event_id is not null then e.sublocation end, p_event_id is not null and not p_payload?''sublocation''); v_neighborhood:=public.event_neighborhood_resolve(case when p_payload?''city'' then v_city when p_event_id is not null then e.city end, v_sublocation, case when p_payload?''neighborhood'' then v_neighborhood when p_event_id is not null and ((case when p_payload?''city'' then v_city else e.city end) is distinct from e.city or v_sublocation is distinct from e.sublocation) then null when p_event_id is not null then e.neighborhood end, p_event_id is not null and not p_payload?''neighborhood'');');
    v := pg_temp.neighborhood_patch(v, 'host,image_url,image_urls,sublocation,recurrence,contact_email', 'host,image_url,image_urls,sublocation,neighborhood,recurrence,contact_email');
    v := pg_temp.neighborhood_patch(v, 'v_host,v_images[1],v_images,v_sublocation,v_recurrence,', 'v_host,v_images[1],v_images,v_sublocation,v_neighborhood,v_recurrence,');
    v := pg_temp.neighborhood_patch(v,
      'image_urls=case when p_payload?''image_urls'' or p_payload?''image_url'' then v_images else image_urls end,sublocation=v_sublocation,',
      'image_urls=case when p_payload?''image_urls'' or p_payload?''image_url'' then v_images else image_urls end,sublocation=v_sublocation,neighborhood=v_neighborhood,');
    execute v;
  end if;

  -- Submission approval materializes only the trusted effective JSON snapshot.
  v := pg_get_functiondef('public.approve_event_submission(uuid,uuid[])'::regprocedure);
  if v !~ 'event_neighborhood_resolve' then
    v := pg_temp.neighborhood_patch(v, 'image_urls, sublocation)', 'image_urls, sublocation, neighborhood)');
    v := pg_temp.neighborhood_patch(v,
      'public.event_sublocation_resolve(d ->> ''city'', d ->> ''sublocation'', s.edited_data_by is not null and jsonb_exists(coalesce(s.edited_data, ''{}''::jsonb), ''city'') and not jsonb_exists(coalesce(s.edited_data, ''{}''::jsonb), ''sublocation'') and (s.edited_data ->> ''city'') is distinct from (s.submitted_data ->> ''city'')))',
      'public.event_sublocation_resolve(d ->> ''city'', d ->> ''sublocation'', s.edited_data_by is not null and jsonb_exists(coalesce(s.edited_data, ''{}''::jsonb), ''city'') and not jsonb_exists(coalesce(s.edited_data, ''{}''::jsonb), ''sublocation'') and (s.edited_data ->> ''city'') is distinct from (s.submitted_data ->> ''city'')), public.event_neighborhood_resolve(d ->> ''city'', d ->> ''sublocation'', case when s.edited_data_by is not null and not jsonb_exists(coalesce(s.edited_data, ''{}''::jsonb), ''neighborhood'') and ((d ->> ''city'') is distinct from (s.submitted_data ->> ''city'') or (d ->> ''sublocation'') is distinct from (s.submitted_data ->> ''sublocation'')) then null else d ->> ''neighborhood'' end, false))');
    execute v;
  end if;

  -- Host create remains SECURITY DEFINER with its original allowlist and grants.
  v := pg_get_functiondef('public.organizer_create_event(uuid,jsonb,boolean)'::regprocedure);
  if v !~ 'event_neighborhood_resolve' then
    v := pg_temp.neighborhood_patch(v, 'any(v_allowed)', 'any(v_allowed || array[''neighborhood''])');
    v := pg_temp.neighborhood_patch(v, 'image_url, image_urls, sublocation, host, dance_styles,', 'image_url, image_urls, sublocation, neighborhood, host, dance_styles,');
    v := pg_temp.neighborhood_patch(v,
      'public.event_sublocation_resolve(coalesce(nullif(p_payload ->> ''city'', ''''), ''boston''), p_payload ->> ''sublocation''),',
      'public.event_sublocation_resolve(coalesce(nullif(p_payload ->> ''city'', ''''), ''boston''), p_payload ->> ''sublocation''), public.event_neighborhood_resolve(coalesce(nullif(p_payload ->> ''city'', ''''), ''boston''), public.event_sublocation_resolve(coalesce(nullif(p_payload ->> ''city'', ''''), ''boston''), p_payload ->> ''sublocation''), p_payload ->> ''neighborhood''),');
    execute v;
  end if;

  -- Host edits retain only explicit valid neighborhoods; stale children clear.
  v := pg_get_functiondef('public.organizer_update_event(uuid,jsonb)'::regprocedure);
  if v !~ 'event_neighborhood_resolve' then
    v := pg_temp.neighborhood_patch(v, 'any(v_allowed)', 'any(v_allowed || array[''neighborhood''])');
    v := pg_temp.neighborhood_patch(v,
      'sublocation        = public.event_sublocation_resolve(case when p_payload ? ''city'' then p_payload ->> ''city'' else e.city end, case when p_payload ? ''sublocation'' then p_payload ->> ''sublocation'' else e.sublocation end, not (p_payload ? ''sublocation'')),',
      'sublocation        = public.event_sublocation_resolve(case when p_payload ? ''city'' then p_payload ->> ''city'' else e.city end, case when p_payload ? ''sublocation'' then p_payload ->> ''sublocation'' else e.sublocation end, not (p_payload ? ''sublocation'')), neighborhood = public.event_neighborhood_resolve(case when p_payload ? ''city'' then p_payload ->> ''city'' else e.city end, case when p_payload ? ''sublocation'' then p_payload ->> ''sublocation'' else e.sublocation end, case when p_payload ? ''neighborhood'' then p_payload ->> ''neighborhood'' when (case when p_payload ? ''city'' then p_payload ->> ''city'' else e.city end) is distinct from e.city or (case when p_payload ? ''sublocation'' then p_payload ->> ''sublocation'' else e.sublocation end) is distinct from e.sublocation then null else e.neighborhood end, not (p_payload ? ''neighborhood'')),');
    execute v;
  end if;
end $patch$;

notify pgrst, 'reload schema';
