-- Disposable migrated database only; all fixture changes roll back.
-- psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/geographic_resolution_pathways.sql
\set ON_ERROR_STOP on
begin;
create schema grp_test;

create function grp_test.ok(p_ok boolean, p_label text) returns void language plpgsql as $$
begin if p_ok is distinct from true then raise exception 'FAILED: %', p_label; end if; end $$;

create function grp_test.run(p_uid uuid, p_sql text, p_admin boolean default false, p_role text default 'authenticated')
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', p_uid, 'role', p_role,
    'app_metadata', jsonb_build_object('role', case when p_admin then 'admin' else 'user' end))::text, true);
  execute format('set local role %I', p_role);
  execute p_sql;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

do $$
#variable_conflict use_variable
declare
  admin_u uuid := gen_random_uuid();
  member_u uuid := gen_random_uuid();
  tag text := 'grp-' || substr(md5(gen_random_uuid()::text), 1, 8);
  v_city text := 'Pathway City ' || tag;
  v_slug text;
  v_venue uuid;
  v_artist uuid;
  v_location uuid;
  v_unresolved_location uuid;
  v_unresolved_artist uuid;
  v_unresolved_organizer uuid;
  v_unresolved_instructor uuid;
  v_expected text;
  v_count int;
  v_findings jsonb;
begin
  insert into auth.users (id, email, email_confirmed_at)
  select u, u || '@example.test', now() from unnest(array[admin_u, member_u]) u;
  insert into public.profiles (id, status, display_name)
  select u, 'active', 'Pathway ' || left(u::text, 4) from unnest(array[admin_u, member_u]) u
  on conflict (id) do update set status = excluded.status;

  -- Administrative entity creation through the shared admin RPC (school,
  -- organizer, instructor). All three resolve the same new city to one metro.
  perform grp_test.run(admin_u, format(
    'select public.admin_entity_save(%L, null, %L::jsonb)',
    'school', jsonb_build_object('name', 'Pathway School ' || tag, 'city', v_city,
      'state_region', 'MA', 'country', 'US')), true);
  perform grp_test.run(admin_u, format(
    'select public.admin_entity_save(%L, null, %L::jsonb)',
    'organizer', jsonb_build_object('name', 'Pathway Organizer ' || tag, 'city', v_city,
      'state_region', 'MA', 'country', 'US')), true);
  perform grp_test.run(admin_u, format(
    'select public.admin_entity_save(%L, null, %L::jsonb)',
    'instructor', jsonb_build_object('name', 'Pathway Instructor ' || tag, 'city', v_city,
      'state_region', 'MA', 'country', 'US')), true);

  select s.metro_slug into v_slug from public.schools s
  where s.name = 'Pathway School ' || tag;
  v_expected := v_slug;
  perform grp_test.ok(v_slug is not null and v_slug <> '', 'admin school did not resolve a metro');
  perform grp_test.ok((select count(*) = 1 from public.metros m
    where m.slug = v_expected and m.name = v_city and m.state_region = 'MA' and m.country_code = 'US'),
    'admin entity creation did not create one canonical metro');
  perform grp_test.ok((select o.primary_city = v_expected from public.organizers o
    where o.name = 'Pathway Organizer ' || tag), 'admin organizer did not resolve to the shared metro');
  perform grp_test.ok((select i.city = v_expected from public.instructors i
    where i.name = 'Pathway Instructor ' || tag), 'admin instructor did not resolve to the shared metro');

  -- Admin-editor direct writes for venue and artist (same tables the entity
  -- pages and imports write).
  perform grp_test.run(admin_u, format(
    'insert into public.venues(name, slug, city, state_region, country, status) values (%L, %L, %L, %L, %L, %L)',
    'Pathway Venue ' || tag, 'pv-' || tag, v_city, 'MA', 'US', 'active'), true);
  select v.id into v_venue from public.venues v where v.slug = 'pv-' || tag;
  perform grp_test.ok((select v.metro_slug = v_expected from public.venues v where v.id = v_venue),
    'venue write did not reuse the resolved metro');

  perform grp_test.run(admin_u, format(
    'insert into public.artists(name, slug, city, state_region, country, status, roles) values (%L, %L, %L, %L, %L, %L, array[''instructor''])',
    'Pathway Artist ' || tag, 'pa-' || tag, v_city, 'MA', 'US', 'active'), true);
  select a.id into v_artist from public.artists a where a.slug = 'pa-' || tag;
  perform grp_test.ok((select a.metro_slug = v_expected from public.artists a where a.id = v_artist),
    'artist write did not reuse the resolved metro');

  -- Member-managed additional location: previously the one location writer
  -- without a trigger. It now resolves identically to the home entity.
  insert into public.entity_members (entity_kind, entity_id, user_id, member_role)
  values ('venue', v_venue, member_u, 'owner');
  perform grp_test.run(member_u, format(
    'insert into public.entity_locations(entity_kind, entity_id, role, label, city, state_region, country) values (%L, %L, %L, %L, %L, %L, %L)',
    'venue', v_venue, 'additional', 'Branch ' || tag, v_city, 'MA', 'US'));
  select l.id into v_location from public.entity_locations l where l.label = 'Branch ' || tag;
  perform grp_test.ok((select l.metro_slug = v_expected from public.entity_locations l where l.id = v_location),
    'member location write did not reuse the resolved metro');

  -- Administrative CSV import (direct approved event insert) and automated
  -- flyer discovery (venue-backed draft) both keep the canonical metro key.
  perform grp_test.run(admin_u, format(
    'insert into public.events(title, event_type, city, event_date, status, source_type, venue_id) values (%L, %L, %L, now(), %L, %L, %L)',
    'Pathway CSV ' || tag, 'social', v_expected, 'approved', 'imported', v_venue), true);
  perform grp_test.ok((select e.city = v_expected from public.events e where e.title = 'Pathway CSV ' || tag),
    'approved CSV import did not keep the canonical metro');
  perform grp_test.run(admin_u, format(
    'insert into public.events(title, event_type, city, event_date, status, source_type, venue_id) values (%L, %L, %L, now(), %L, %L, %L)',
    'Pathway flyer ' || tag, 'social', 'Unresolved flyer locality', 'draft', 'imported', v_venue), true);
  perform grp_test.ok((select e.city = v_expected from public.events e where e.title = 'Pathway flyer ' || tag),
    'flyer-discovery event did not inherit the venue metro');

  -- Unresolved geography still writes (never blocks creation) and the
  -- scheduled integrity monitor reports every remaining pathway.
  perform grp_test.run(member_u, format(
    'insert into public.entity_locations(entity_kind, entity_id, role, label, city, state_region, country) values (%L, %L, %L, %L, %L, %L, %L)',
    'venue', v_venue, 'additional', 'Unresolved branch ' || tag, 'Nowhereville', 'Ontario', 'CA'));
  select l.id into v_unresolved_location from public.entity_locations l
  where l.label = 'Unresolved branch ' || tag;
  perform grp_test.ok((select l.metro_slug is null from public.entity_locations l where l.id = v_unresolved_location),
    'non-normalizable location should stay unresolved');

  perform grp_test.run(admin_u, format(
    'insert into public.artists(name, slug, city, state_region, country, status, roles) values (%L, %L, %L, %L, %L, %L, array[''instructor''])',
    'Nowhere Artist ' || tag, 'na-' || tag, 'Nowhereville', 'Ontario', 'CA', 'active'), true);
  select a.id into v_unresolved_artist from public.artists a where a.slug = 'na-' || tag;
  perform grp_test.run(admin_u, format(
    'select public.admin_entity_save(%L, null, %L::jsonb)',
    'organizer', jsonb_build_object('name', 'Nowhere Organizer ' || tag, 'city', 'Nowhereville',
      'state_region', 'Ontario', 'country', 'CA')), true);
  select o.id into v_unresolved_organizer from public.organizers o
  where o.name = 'Nowhere Organizer ' || tag;
  perform grp_test.run(admin_u, format(
    'select public.admin_entity_save(%L, null, %L::jsonb)',
    'instructor', jsonb_build_object('name', 'Nowhere Instructor ' || tag, 'city', 'Nowhereville',
      'state_region', 'Ontario', 'country', 'CA')), true);
  select i.id into v_unresolved_instructor from public.instructors i
  where i.name = 'Nowhere Instructor ' || tag;

  set local role service_role;
  v_findings := public.run_geographic_integrity_check();
  reset role;

  perform grp_test.ok(exists (
    select 1 from jsonb_array_elements(v_findings -> 'open') f
    where f ->> 'code' = 'entity-location-missing-metro' and (f ->> 'subject') = 'Unresolved branch ' || tag),
    'monitor did not report unresolved additional location');
  perform grp_test.ok(exists (
    select 1 from jsonb_array_elements(v_findings -> 'open') f
    where f ->> 'code' = 'artist-missing-metro' and (f ->> 'subject') = 'na-' || tag),
    'monitor did not report unresolved artist');
  perform grp_test.ok(exists (
    select 1 from jsonb_array_elements(v_findings -> 'open') f
    where f ->> 'code' = 'organizer-unknown-city' and (f ->> 'subject') = 'nowhere-organizer-' || tag),
    'monitor did not report unresolved organizer');
  perform grp_test.ok(exists (
    select 1 from jsonb_array_elements(v_findings -> 'open') f
    where f ->> 'code' = 'instructor-unknown-city' and (f ->> 'subject') = 'nowhere-instructor-' || tag),
    'monitor did not report unresolved instructor');
  perform grp_test.ok(not exists (
    select 1 from jsonb_array_elements(v_findings -> 'open') f
    where f ->> 'code' in ('entity-location-missing-metro', 'artist-missing-metro',
                           'organizer-unknown-city', 'instructor-unknown-city')
      and (f ->> 'subject') in ('Branch ' || tag, 'pa-' || tag, 'pathway-organizer-' || tag,
                                'pathway-instructor-' || tag)),
    'resolved pathway rows should not be reported');

  select count(*) into v_count from public.metros m
  where public.metro_identity_key(m.name, coalesce(m.state_region, ''), m.country_code)
        = public.metro_identity_key(v_city, 'MA', 'US');
  perform grp_test.ok(v_count = 1, 'shared metro was duplicated across creation pathways');
end $$;

rollback;
\echo 'PASS geographic resolution pathways: admin entity creation, member locations, imports, discovery and monitor verified'
