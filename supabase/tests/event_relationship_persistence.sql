-- Disposable migrated database only; all fixture changes roll back.
-- psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/event_relationship_persistence.sql
\set ON_ERROR_STOP on
begin;
create schema er_test;

create function er_test.ok(p_ok boolean, p_label text) returns void language plpgsql as $$
begin if p_ok is distinct from true then raise exception 'FAILED: %', p_label; end if; end $$;

create function er_test.run(p_role text, p_uid uuid, p_sql text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claims', case when p_uid is null then '' else jsonb_build_object(
    'sub', p_uid, 'role', p_role, 'app_metadata', jsonb_build_object('role', 'admin'))::text end, true);
  execute format('set local role %I', p_role);
  execute p_sql into v;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  return v;
end $$;

do $$
#variable_conflict use_variable
declare
  admin_u uuid := gen_random_uuid();
  tag text := 'er-' || gen_random_uuid();
  org uuid := gen_random_uuid();
  venue uuid := gen_random_uuid();
  school uuid := gen_random_uuid();
  instructor_a uuid := gen_random_uuid();
  instructor_b uuid := gen_random_uuid();
  artist uuid := gen_random_uuid();
  dj uuid := gen_random_uuid();
  event_id uuid;
  payload jsonb;
begin
  insert into auth.users (id, email, email_confirmed_at) values (admin_u, 'er-' || admin_u || '@example.test', now());
  insert into public.profiles (id, status, display_name) values (admin_u, 'active', 'Admin')
    on conflict (id) do update set status = excluded.status;

  insert into public.organizers (id, name, slug, status) values (org, 'Organizer ' || tag, 'org-' || tag, 'active');
  insert into public.venues (id, name, slug, city, status) values (venue, 'Venue ' || tag, 'venue-' || tag, 'boston', 'active');
  insert into public.schools (id, name, slug, city, status) values (school, 'School ' || tag, 'school-' || tag, 'boston', 'active');
  insert into public.instructors (id, name, slug, status) values
    (instructor_a, 'Instructor A ' || tag, 'ia-' || tag, 'active'),
    (instructor_b, 'Instructor B ' || tag, 'ib-' || tag, 'active');
  insert into public.artists (id, name, slug, roles, status) values
    (artist, 'Performer ' || tag, 'perf-' || tag, array['band'], 'active');
  insert into public.djs (id, name, slug, status) values (dj, 'DJ ' || tag, 'dj-' || tag, 'active');

  payload := jsonb_build_object(
    'title', 'Relationship Event ' || tag,
    'event_type', 'social',
    'city', 'boston',
    'event_date', (now() + interval '9 days')::text,
    'venue_id', venue,
    'organizer_id', org,
    'entity_review', jsonb_build_object(
      'venue', null,
      'organizer', null,
      'school', jsonb_build_object(
        'candidate', jsonb_build_object('name', 'School ' || tag),
        'state', 'MATCHED',
        'matches', jsonb_build_array(jsonb_build_object('id', school, 'name', 'School ' || tag)),
        'decision', 'existing',
        'selected_id', school,
        'explicit', true),
      'instructors', jsonb_build_array(
        jsonb_build_object(
          'candidate', jsonb_build_object('name', 'Instructor A ' || tag),
          'state', 'MATCHED',
          'matches', jsonb_build_array(jsonb_build_object('id', instructor_a, 'name', 'Instructor A ' || tag)),
          'decision', 'existing',
          'selected_id', instructor_a,
          'explicit', true),
        jsonb_build_object(
          'candidate', jsonb_build_object('name', 'Instructor B ' || tag),
          'state', 'MATCHED',
          'matches', jsonb_build_array(jsonb_build_object('id', instructor_b, 'name', 'Instructor B ' || tag)),
          'decision', 'existing',
          'selected_id', instructor_b,
          'explicit', true))
    )
  );

  event_id := er_test.run('authenticated', admin_u, format(
    'select public.save_event_with_entities(%L, null, %L::jsonb, false)::text',
    gen_random_uuid(), payload))::uuid;

  perform er_test.ok(
    (select venue_id = venue and organizer_id = org from public.events where id = event_id),
    'saved event lost venue or organizer canonical id');
  perform er_test.ok(
    (select count(*) = 2
        and count(*) filter (where ei.instructor_id = instructor_a and ei.position = 0) = 1
        and count(*) filter (where ei.instructor_id = instructor_b and ei.position = 1) = 1
       from public.event_instructors ei where ei.event_id = event_id),
    'saved event did not retain ordered instructor links');
  perform er_test.ok(
    (select count(*) = 1 and bool_and(es.school_id = school) from public.event_schools es where es.event_id = event_id),
    'saved event did not retain school link');

  -- Performer and DJ join rows use the same canonical records.
  perform er_test.run('authenticated', admin_u, format(
    'insert into public.event_artists (event_id, artist_id, position) values (%L, %L, 0) returning artist_id::text',
    event_id, artist));
  perform er_test.run('authenticated', admin_u, format(
    'insert into public.event_djs (event_id, dj_id, position) values (%L, %L, 0) returning dj_id::text',
    event_id, dj));

  -- An unrelated event edit keeps every existing relationship.
  perform er_test.run('authenticated', admin_u, format(
    'select public.save_event_with_entities(%L, %L, %L::jsonb, null)::text',
    gen_random_uuid(), event_id, jsonb_build_object('title', 'Renamed ' || tag)));

  perform er_test.ok(
    (select title = 'Renamed ' || tag and venue_id = venue and organizer_id = org
       from public.events where id = event_id),
    'unrelated edit changed canonical event links');
  perform er_test.ok(
    (select count(*) = 2 from public.event_instructors ei where ei.event_id = event_id),
    'unrelated edit lost instructor links');
  perform er_test.ok(
    (select count(*) = 1 and bool_and(es.school_id = school) from public.event_schools es where es.event_id = event_id),
    'unrelated edit lost school link');
  perform er_test.ok(
    (select count(*) = 1 and bool_and(ea.artist_id = artist) from public.event_artists ea where ea.event_id = event_id),
    'unrelated edit lost performer link');
  perform er_test.ok(
    (select count(*) = 1 and bool_and(ed.dj_id = dj) from public.event_djs ed where ed.event_id = event_id),
    'unrelated edit lost DJ link');
end $$;
rollback;
\echo 'PASS event relationship persistence: canonical entity links persist through save and unrelated edits'
