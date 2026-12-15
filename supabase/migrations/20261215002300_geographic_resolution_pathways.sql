-- Close the remaining creation-pathway gaps for geographic resolution (session 467).
--
-- Schools (464), venues/organizers (465), instructors/artists/events (466) and
-- imports/discovery writes to those tables already run the shared resolution
-- trigger. `entity_locations` was the only supported location writer left
-- without it: a member or administrator could insert a branch with a free-text
-- city and no metro. This adds the same resolution trigger there and extends
-- the scheduled integrity monitor so unresolved rows created through these
-- pathways are reported for review.

begin;

create or replace function public.entity_locations_assign_metro()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_slug text;
begin
  -- Keep an explicit value unless the address changed under it.
  if new.metro_slug is not null
     and (tg_op = 'INSERT' or (new.city, new.state_region, new.country)
          is not distinct from (old.city, old.state_region, old.country)) then
    return new;
  end if;

  v_slug := public.metro_slug_for_locality(new.city, new.state_region, new.country);

  if v_slug is null
     and nullif(btrim(coalesce(new.city, '')), '') is not null
     and nullif(btrim(coalesce(new.state_region, '')), '') is not null
     and nullif(btrim(coalesce(new.country, '')), '') is not null
     and split_part(public.metro_identity_key('city', new.state_region, new.country), '|', 2) ~ '^[A-Z]{2}$'
     and split_part(public.metro_identity_key('city', new.state_region, new.country), '|', 3) ~ '^[A-Z]{2}$' then
    v_slug := public.resolve_or_create_metro(new.city, new.state_region, new.country);
  end if;

  new.metro_slug := v_slug;
  return new;
end $$;

comment on function public.entity_locations_assign_metro() is
  'Resolves entity_locations.metro_slug on write through the shared locality lookup or metro creation. Explicit values are kept unless the address changes.';

drop trigger if exists entity_locations_assign_metro on public.entity_locations;
create trigger entity_locations_assign_metro
  before insert or update of city, state_region, country, metro_slug on public.entity_locations
  for each row execute function public.entity_locations_assign_metro();

-- The policy added in 436 read entity_members directly, but that table has no
-- authenticated grant, so member location writes were denied. Check membership
-- through this security-definer helper instead, matching the workspace RPCs.
create or replace function public.entity_location_access(p_kind text, p_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select public.is_platform_admin()
    or (auth.uid() is not null and exists (
      select 1 from public.entity_members m
      where m.entity_kind = p_kind and m.entity_id = p_id
        and m.user_id = auth.uid() and m.status = 'active'
    ));
$$;

revoke all on function public.entity_location_access(text, uuid) from public, anon;
grant execute on function public.entity_location_access(text, uuid) to authenticated;

drop policy if exists entity_locations_member_all on public.entity_locations;
create policy entity_locations_member_all on public.entity_locations
  for all to authenticated
  using (public.entity_location_access(entity_kind, entity_id))
  with check (public.entity_location_access(entity_kind, entity_id));

-- Extend the read-only integrity monitor to the remaining unresolved creation
-- paths: additional locations, artist display cities, organizer primary cities
-- and instructor cities. All checks are report-only and never change data.
create or replace function public.run_geographic_integrity_check()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_run uuid := gen_random_uuid();
  v_created int := 0;
  v_resolved int := 0;
  v_open jsonb;
begin
  -- A scheduled run may reuse one session: start from an empty list.
  drop table if exists _findings;
  create temp table _findings (
    code text, severity text, entity_type text, entity_id uuid, subject text, details jsonb
  ) on commit drop;

  -- Two live metros with one identity (the unique index should prevent it;
  -- this catches rows inserted before it or with a different country casing).
  insert into _findings
  select 'duplicate-metro-identity', 'critical', 'metro', (array_agg(m.id order by m.slug))[1], m2.key,
         jsonb_build_object('slugs', jsonb_agg(m.slug order by m.slug))
  from public.metros m
  cross join lateral (select public.metro_identity_key(m.name, coalesce(m.state_region, ''), m.country_code) as key) m2
  where m.status <> 'archived'
  group by m2.key having count(*) > 1;

  -- A live metro whose region or country is not a two-letter code.
  insert into _findings
  select 'invalid-metro-region', 'high', 'metro', m.id, m.slug,
         jsonb_build_object('state_region', m.state_region, 'country_code', m.country_code)
  from public.metros m
  where m.status <> 'archived'
    and (m.country_code !~ '^[A-Z]{2}$' or (m.state_region is not null and m.state_region !~ '^[A-Z]{2}$'));

  -- A metro with half a coordinate pair, or one outside the valid range.
  insert into _findings
  select 'invalid-metro-coordinates', 'high', 'metro', m.id, m.slug,
         jsonb_build_object('latitude', m.latitude, 'longitude', m.longitude)
  from public.metros m
  where (m.latitude is null) <> (m.longitude is null)
     or m.latitude not between -90 and 90 or m.longitude not between -180 and 180;

  -- Venue/artist metro references that point at an archived metro.
  insert into _findings
  select 'archived-metro-reference', 'medium', 'venue', v.id, v.slug,
         jsonb_build_object('metro_slug', v.metro_slug)
  from public.venues v join public.metros m on m.slug = v.metro_slug
  where m.status = 'archived'
  union all
  select 'archived-metro-reference', 'medium', 'artist', a.id, a.slug,
         jsonb_build_object('metro_slug', a.metro_slug)
  from public.artists a join public.metros m on m.slug = a.metro_slug
  where m.status = 'archived';

  -- A location row pointing at a metro that no longer exists (the FK should
  -- prevent it; a row restored from an old dump would not have it).
  insert into _findings
  select 'orphaned-location-metro', 'high', 'entity_location', l.id, l.label,
         jsonb_build_object('metro_slug', l.metro_slug)
  from public.entity_locations l
  where l.metro_slug is not null and not exists (select 1 from public.metros m where m.slug = l.metro_slug);

  -- Event with a city that is not a metro (inserted before the FK or via a
  -- restored dump).
  insert into _findings
  select 'event-unknown-city', 'high', 'event', e.id, e.title,
         jsonb_build_object('city', e.city)
  from public.events e
  where not exists (select 1 from public.metros m where m.slug = e.city);

  -- School with an address city but no metro: a submission that never resolved.
  insert into _findings
  select 'school-missing-metro', 'medium', 'school', s.id, s.slug,
         jsonb_build_object('city', s.city, 'state_region', s.state_region, 'country', s.country)
  from public.schools s
  where s.metro_slug is null and nullif(btrim(coalesce(s.city, '')), '') is not null;

  -- A US entity whose region text is not a two-letter code.
  insert into _findings
  select 'invalid-us-region', 'medium', 'school', s.id, s.slug,
         jsonb_build_object('state_region', s.state_region, 'country', s.country)
  from public.schools s
  where upper(coalesce(s.country, '')) = 'US' and nullif(btrim(coalesce(s.state_region, '')), '') is not null
    and btrim(s.state_region) !~ '^[A-Za-z]{2}$'
  union all
  select 'invalid-us-region', 'medium', 'venue', v.id, v.slug,
         jsonb_build_object('state_region', v.state_region, 'country', v.country)
  from public.venues v
  where upper(coalesce(v.country, '')) = 'US' and nullif(btrim(coalesce(v.state_region, '')), '') is not null
    and btrim(v.state_region) !~ '^[A-Za-z]{2}$';

  -- A venue with a city but no resolved metro (the 465 trigger did not fire).
  insert into _findings
  select 'venue-missing-metro', 'low', 'venue', v.id, v.slug,
         jsonb_build_object('city', v.city, 'state_region', v.state_region)
  from public.venues v
  where v.metro_slug is null and nullif(btrim(coalesce(v.city, '')), '') is not null;

  -- Additional branch with a city but no resolved metro (467 trigger fallback).
  insert into _findings
  select 'entity-location-missing-metro', 'low', 'entity_location', l.id, coalesce(l.label, l.address_line1),
         jsonb_build_object('city', l.city, 'state_region', l.state_region, 'country', l.country)
  from public.entity_locations l
  where l.metro_slug is null and nullif(btrim(coalesce(l.city, '')), '') is not null;

  -- Artist display city with no resolved metro (466 trigger fallback).
  insert into _findings
  select 'artist-missing-metro', 'low', 'artist', a.id, a.slug,
         jsonb_build_object('city', a.city, 'state_region', a.state_region, 'country', a.country)
  from public.artists a
  where a.metro_slug is null and nullif(btrim(coalesce(a.city, '')), '') is not null;

  -- Organizer locality that stayed free text instead of a registered metro.
  insert into _findings
  select 'organizer-unknown-city', 'medium', 'organizer', o.id, o.slug,
         jsonb_build_object('primary_city', o.primary_city, 'state_region', o.state_region, 'country', o.country)
  from public.organizers o
  where nullif(btrim(coalesce(o.primary_city, '')), '') is not null
    and not exists (select 1 from public.metros m where m.slug = o.primary_city);

  -- Instructor locality that stayed free text instead of a registered metro.
  insert into _findings
  select 'instructor-unknown-city', 'medium', 'instructor', i.id, i.slug,
         jsonb_build_object('city', i.city, 'state_region', i.state_region, 'country', i.country)
  from public.instructors i
  where nullif(btrim(coalesce(i.city, '')), '') is not null
    and not exists (select 1 from public.metros m where m.slug = i.city);

  insert into public.geographic_integrity_findings
    (run_id, code, severity, entity_type, entity_id, subject, details)
  select v_run, f.code, f.severity, f.entity_type, f.entity_id, f.subject, f.details
  from _findings f
  where not exists (
    select 1 from public.geographic_integrity_findings o
    where o.resolved_at is null and o.code = f.code
      and o.entity_type = f.entity_type and o.entity_id is not distinct from f.entity_id
      and o.subject is not distinct from f.subject)
  ;
  get diagnostics v_created = row_count;

  -- Resolve open findings this run no longer reports.
  update public.geographic_integrity_findings o
  set resolved_at = now(), resolved_by_run = v_run
  where o.resolved_at is null
    and not exists (
      select 1 from _findings f
      where f.code = o.code and f.entity_type = o.entity_type
        and f.entity_id is not distinct from o.entity_id and f.subject is not distinct from o.subject)
  ;
  get diagnostics v_resolved = row_count;

  select coalesce(jsonb_agg(jsonb_build_object(
    'code', f.code, 'severity', f.severity, 'entityType', f.entity_type,
    'subject', f.subject, 'details', f.details
  ) order by case f.severity when 'critical' then 0 when 'high' then 1 when 'medium' then 2 else 3 end, f.code, f.subject), '[]'::jsonb)
  into v_open from _findings f;

  insert into public.audit_logs (actor_id, action, entity_type, metadata)
  values (auth.uid(), 'geography.integrity_run', 'metro',
          jsonb_build_object('run_id', v_run, 'created', v_created, 'resolved', v_resolved,
                             'by_severity', v_open));

  return jsonb_build_object('runId', v_run, 'created', v_created, 'resolved', v_resolved,
    'bySeverity', jsonb_build_object(
      'critical', (select count(*) from _findings where severity = 'critical'),
      'high', (select count(*) from _findings where severity = 'high'),
      'medium', (select count(*) from _findings where severity = 'medium'),
      'low', (select count(*) from _findings where severity = 'low')),
    'open', v_open);
end $$;

-- Scheduled runs have no user; the function reads auth.uid() only for the audit row,
-- which may be null, so the scheduler can call it directly.
revoke all on function public.run_geographic_integrity_check() from public;
grant execute on function public.run_geographic_integrity_check() to service_role;

notify pgrst, 'reload schema';
commit;
