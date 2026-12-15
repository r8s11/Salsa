-- Reconcile existing geographic data (session 473).
--
-- Before this, a data problem was only visible one row at a time: the
-- integrity check (444) reports it, the merge RPC (437) fixes a metro, the
-- recovery queue (430) handles locations. This adds one audit that classifies
-- every existing problem and one maintenance run that fixes only the safe
-- classes, so an operator can see what is wrong and then act without losing
-- entity relationships or moderation states.
--
-- Safe to fix automatically (nothing references the value, so no relationship
-- or moderation state can be lost):
--   * region names spelled out ("Massachusetts") where the column wants a code;
--   * a missing metro where the city/region resolves to an existing metro;
-- Reported, never changed automatically:
--   * duplicate metros (merge needs a human choice, via the 437 RPC);
--   * entities in an unknown city, a metro with no coordinates, or a
--     different metro than their location implies (an assignment decision).
-- Every change is made through the existing metro trigger (445), so it is
-- audited like any other.

begin;

create or replace function public.audit_geographic_data()
returns jsonb language plpgsql stable security definer
set search_path = public, pg_temp as $$
declare
  v_result jsonb;
begin
  with
  dupes as (
    select metro_identity_key(m.name, m.state_region, m.country_code) as identity,
           count(*) as n, array_agg(m.slug order by m.slug) as slugs
    from public.metros m group by 1 having count(*) > 1
  ),
  missing_coords as (
    select count(*) from public.metros where status = 'active' and (latitude is null or longitude is null)
  ),
  region_name as (
    select count(*) from public.metros
    where state_region ~ '[a-z]' and length(state_region) > 2
  ),
  unknown_city as (
    select count(*) from public.events e
    where e.city is not null and not exists (select 1 from public.metros m where m.slug = e.city)
  ),
  school_missing as (
    select count(*) from public.schools where metro_slug is null
  ),
  venue_missing as (
    select count(*) from public.venues where metro_slug is null
  ),
  location_mismatch as (
    select count(*) from public.entity_locations l
    join public.metros m on m.slug = l.metro_slug
    where m.latitude is not null and l.latitude is not null
      and abs(l.latitude - m.latitude) > 5
  )
  select jsonb_build_object(
    'duplicateMetros', coalesce((select jsonb_agg(jsonb_build_object('identity', identity, 'count', n, 'slugs', slugs)) from dupes), '[]'::jsonb),
    'activeMetrosWithoutCoordinates', (select * from missing_coords),
    'regionStoredAsName', (select * from region_name),
    'eventsInUnknownCity', (select * from unknown_city),
    'schoolsWithoutMetro', (select * from school_missing),
    'venuesWithoutMetro', (select * from venue_missing),
    'locationsFarFromTheirMetro', (select * from location_mismatch)
  ) into v_result;
  return v_result;
end $$;

create or replace function public.reconcile_geographic_data(p_apply boolean default false)
returns jsonb language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  v_before jsonb := public.audit_geographic_data();
  v_region_fixed int := 0;
  v_metro_assigned int := 0;
  v_after jsonb;
begin
  if not p_apply then
    return jsonb_build_object('applied', false, 'audit', v_before);
  end if;

  -- 1. A full region name where a code belongs. Only a US state name maps to
  --    its code; anything else is left for a human.
  update public.metros m set state_region = us.code
  from (values
    ('Alabama','AL'),('Alaska','AK'),('Arizona','AZ'),('Arkansas','AR'),('California','CA'),
    ('Colorado','CO'),('Connecticut','CT'),('Delaware','DE'),('Florida','FL'),('Georgia','GA'),
    ('Hawaii','HI'),('Idaho','ID'),('Illinois','IL'),('Indiana','IN'),('Iowa','IA'),
    ('Kansas','KS'),('Kentucky','KY'),('Louisiana','LA'),('Maine','ME'),('Maryland','MD'),
    ('Massachusetts','MA'),('Michigan','MI'),('Minnesota','MN'),('Mississippi','MS'),('Missouri','MO'),
    ('Montana','MT'),('Nebraska','NE'),('Nevada','NV'),('New Hampshire','NH'),('New Jersey','NJ'),
    ('New Mexico','NM'),('New York','NY'),('North Carolina','NC'),('North Dakota','ND'),('Ohio','OH'),
    ('Oklahoma','OK'),('Oregon','OR'),('Pennsylvania','PA'),('Rhode Island','RI'),('South Carolina','SC'),
    ('South Dakota','SD'),('Tennessee','TN'),('Texas','TX'),('Utah','UT'),('Vermont','VT'),
    ('Virginia','VA'),('Washington','WA'),('West Virginia','WV'),('Wisconsin','WI'),('Wyoming','WY')
  ) as us(name, code)
  where lower(m.state_region) = lower(us.name);
  get diagnostics v_region_fixed = row_count;

  -- 2. Schools whose city/region already name a metro get it, through the
  --    same resolver the trigger uses (no new metro is created here).
  with resolved as (
    select s.id, public.find_metro(s.city, s.state_region, null) as metro
    from public.schools s where s.metro_slug is null and s.city is not null
  )
  update public.schools s set metro_slug = r.metro
  from resolved r where r.id = s.id and r.metro is not null;
  get diagnostics v_metro_assigned = row_count;

  v_after := public.audit_geographic_data();
  insert into public.audit_logs (actor_id, action, entity_type, metadata)
  values (auth.uid(), 'geography.reconcile', 'metro', jsonb_build_object(
    'regionFixed', v_region_fixed,
    'schoolsAssigned', v_metro_assigned, 'before', v_before, 'after', v_after));
  return jsonb_build_object('applied', true,
    'regionFixed', v_region_fixed,
    'schoolsAssigned', v_metro_assigned, 'before', v_before, 'after', v_after);
end $$;

comment on function public.audit_geographic_data() is
  'Classifies existing geographic data problems (duplicates, missing metro, mismatches) without changing anything.';
comment on function public.reconcile_geographic_data(boolean) is
  'With apply=false only audits. With apply=true fixes only classes that cannot lose a relationship or moderation state (region codes, schools resolvable to an existing metro) and logs before/after.';

revoke all on function public.audit_geographic_data() from public, anon, authenticated;
revoke all on function public.reconcile_geographic_data(boolean) from public, anon, authenticated;
grant execute on function public.audit_geographic_data() to service_role;
grant execute on function public.reconcile_geographic_data(boolean) to service_role;

notify pgrst, 'reload schema';
commit;
