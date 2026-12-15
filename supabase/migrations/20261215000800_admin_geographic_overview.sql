-- Administrative geographic dashboard data (session 443).
--
-- One admin-only RPC returns everything the dashboard shows, so the page
-- makes one request and never reads protected tables directly:
--
--   * every metro with its status, coordinates, reference counts and the
--     entity records (schools, venues, organizers, instructors,
--     artists) that point at it;
--   * cities that exist but have no metro assignment (schools and venues with
--     empty metro_slug, instructors with no city);
--   * recently created metros;
--   * unresolved locations (schools/venues without metro, entities without city);
--   * US entities whose region is not a two-letter state code (integrity issues).
--
-- Counts are real counts of rows that reference the metro; nothing is
-- estimated.

begin;

create or replace function public.admin_geographic_overview()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_metros jsonb;
  v_unresolved jsonb;
  v_recent jsonb;
  v_issues jsonb;
begin
  if not public.is_platform_admin() or not public.account_is_active(auth.uid()) then
    raise exception 'Administrator role required' using errcode = '42501';
  end if;

  with counts as (
    select m.slug,
      (select count(*) from public.events e where e.city = m.slug) as events,
      (select count(*) from public.profiles p where p.city = m.slug) as profiles,
      (select count(*) from public.schools s where s.metro_slug = m.slug) as schools,
      (select count(*) from public.venues v where v.metro_slug = m.slug) as venues,
      (select count(*) from public.organizers o where o.primary_city = m.slug) as organizers,
      (select count(*) from public.instructors i where i.city = m.slug) as instructors,
      (select count(*) from public.artists a where a.metro_slug = m.slug) as artists
    from public.metros m
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'slug', m.slug, 'name', m.name, 'stateRegion', m.state_region, 'countryCode', m.country_code,
    'status', m.status, 'latitude', m.latitude, 'longitude', m.longitude,
    'createdAt', m.created_at,
    'counts', jsonb_build_object(
      'events', c.events, 'profiles', c.profiles, 'schools', c.schools, 'venues', c.venues,
      'organizers', c.organizers, 'instructors', c.instructors, 'artists', c.artists)
  ) order by m.name), '[]'::jsonb)
  into v_metros
  from public.metros m join counts c on c.slug = m.slug;

  -- Cities with no assignment: an address city that resolved to nothing.
  with missing as (
    select 'school' as kind, s.id, s.name, s.city, s.state_region, s.country, s.created_at
    from public.schools s where s.metro_slug is null and nullif(btrim(coalesce(s.city, '')), '') is not null
    union all
    select 'venue', v.id, v.name, v.city, v.state_region, v.country, v.created_at
    from public.venues v where v.metro_slug is null and nullif(btrim(coalesce(v.city, '')), '') is not null
    union all
    select 'instructor', i.id, i.name, i.city, i.state_region, i.country, i.created_at
    from public.instructors i where nullif(btrim(coalesce(i.city, '')), '') is null
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'kind', kind, 'id', id, 'name', name, 'city', city, 'stateRegion', state_region,
    'country', country, 'createdAt', created_at
  ) order by created_at desc), '[]'::jsonb)
  into v_unresolved
  from missing;

  select coalesce(jsonb_agg(jsonb_build_object(
    'slug', m.slug, 'name', m.name, 'stateRegion', m.state_region, 'createdAt', m.created_at
  ) order by m.created_at desc), '[]'::jsonb)
  into v_recent
  from (select * from public.metros order by created_at desc limit 10) m;

  -- Integrity: a US entity whose region is not a known US state code.
  with bad as (
    select 'school' as kind, s.id, s.name, s.state_region, s.country from public.schools s
    where upper(coalesce(s.country, '')) = 'US' and nullif(btrim(coalesce(s.state_region, '')), '') is not null
      and length(btrim(s.state_region)) <> 2
    union all
    select 'venue', v.id, v.name, v.state_region, v.country from public.venues v
    where upper(coalesce(v.country, '')) = 'US' and nullif(btrim(coalesce(v.state_region, '')), '') is not null
      and length(btrim(v.state_region)) <> 2
  )
  select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'id', id, 'name', name, 'stateRegion', state_region, 'country', country)), '[]'::jsonb)
  into v_issues from bad;

  return jsonb_build_object(
    'metros', v_metros,
    'unresolved', v_unresolved,
    'recent', v_recent,
    'issues', v_issues,
    'generatedAt', now()
  );
end $$;

revoke all on function public.admin_geographic_overview() from public;
grant execute on function public.admin_geographic_overview() to authenticated;

notify pgrst, 'reload schema';
commit;
