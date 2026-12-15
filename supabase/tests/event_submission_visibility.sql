-- Disposable migrated database only; all fixture changes roll back.
-- psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/event_submission_visibility.sql
\set ON_ERROR_STOP on
begin;
create schema ev_test;

create function ev_test.ok(p_ok boolean, p_label text) returns void language plpgsql as $$
begin if p_ok is distinct from true then raise exception 'FAILED: %', p_label; end if; end $$;

-- Runs one statement as a client role with the given JWT app_metadata.role ('' for a normal user).
create function ev_test.run(p_role text, p_uid uuid, p_app_role text, p_sql text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claims', case when p_uid is null then '' else jsonb_build_object(
    'sub', p_uid, 'role', p_role, 'app_metadata', jsonb_build_object('role', p_app_role))::text end, true);
  execute format('set local role %I', p_role);
  execute p_sql into v;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  return v;
end $$;

create function ev_test.fails(p_role text, p_uid uuid, p_app_role text, p_sql text, p_state text, p_label text)
returns void language plpgsql as $$
declare s text; m text;
begin
  begin
    perform ev_test.run(p_role, p_uid, p_app_role, p_sql);
  exception when others then
    get stacked diagnostics s = returned_sqlstate, m = message_text;
    execute 'reset role';
    if s = p_state then return; end if;
    raise exception 'FAILED: % (expected %, got %: %)', p_label, p_state, s, m;
  end;
  raise exception 'FAILED: % (expected %, but it succeeded)', p_label, p_state;
end $$;

do $$
#variable_conflict use_variable
declare
  member uuid := gen_random_uuid(); moderator uuid := gen_random_uuid(); owner uuid := gen_random_uuid();
  tag text := 'ev-' || gen_random_uuid();
  org uuid := gen_random_uuid();
  submission uuid := gen_random_uuid();
  payload jsonb := jsonb_build_object(
    'title', 'Pending Night ' || tag,
    'event_type', 'social',
    'event_types', jsonb_build_array('social'),
    'city', 'boston',
    'event_date', (now() + interval '5 days')::text,
    'rsvp_link', 'https://tickets.example.test/night'
  );
  approved_event uuid; draft_event uuid; count_before bigint;
begin
  insert into auth.users (id, email, email_confirmed_at)
  select u, 'ev-' || u || '@example.test', now()
    from unnest(array[member, moderator, owner]) u;
  insert into public.profiles (id, status) values
    (member, 'active'), (moderator, 'active'), (owner, 'active')
  on conflict (id) do update set status = excluded.status;
  insert into public.organizers (id, name, slug, status) values
    (org, 'Visibility Org ' || tag, 'ev-org-' || tag, 'active');
  insert into public.organizer_members (organizer_id, user_id, member_role, status) values
    (org, owner, 'owner', 'active');

  -- A pending submission creates no event and stays out of the public projection.
  perform ev_test.run('authenticated', member, '', format(
    'insert into public.event_submissions (id, submitter_id, status, submitted_data) values (%L, %L, ''pending'', %L) returning id::text',
    submission, member, payload));
  perform ev_test.ok(
    (select status = 'pending' and approved_event_id is null from public.event_submissions where id = submission),
    'new submission stays pending without an event');
  perform ev_test.ok(
    not exists (select 1 from public.events where title = payload ->> 'title'),
    'pending submission creates no events row');
  perform ev_test.ok(
    ev_test.run('anon', null, '', format('select count(*)::text from public.public_events where title = %L', payload ->> 'title')) = '0',
    'pending submission is hidden from public_events');

  -- Only moderators may approve; approval publishes the one approved event.
  perform ev_test.fails('authenticated', member, '',
    format('select public.approve_event_submission(%L, ''{}'')::text', submission),
    '42501', 'member calls moderator approval');
  perform ev_test.fails('anon', null, '',
    format('select public.approve_event_submission(%L, ''{}'')::text', submission),
    '42501', 'anonymous calls moderator approval');
  approved_event := ev_test.run('authenticated', moderator, 'moderator',
    format('select public.approve_event_submission(%L, ''{}'')::text', submission))::uuid;
  perform ev_test.ok(
    (select status = 'approved' and source_type = 'moderator' from public.events where id = approved_event),
    'approval creates one approved event');
  perform ev_test.ok(
    (select status = 'approved' and approved_event_id = approved_event from public.event_submissions where id = submission),
    'approval records the published event on the submission');
  perform ev_test.ok(
    ev_test.run('anon', null, '', format('select count(*)::text from public.public_events where id = %L', approved_event)) = '1',
    'approved event appears in public_events');
  perform ev_test.ok(
    ev_test.run('anon', null, '', format('select count(*)::text from public.public_events where title = %L', payload ->> 'title')) = '1',
    'public_events exposes exactly the approved submission');

  -- An organizer draft is stored as draft and remains hidden until published.
  count_before := ev_test.run('anon', null, '', 'select count(*)::text from public.public_events')::bigint;
  draft_event := ev_test.run('authenticated', owner, '', format(
    'select public.organizer_create_event(%L, %L, %L::jsonb, false)::text',
    gen_random_uuid(), org, payload || jsonb_build_object('title', 'Draft Night ' || tag)))::uuid;
  perform ev_test.ok(
    (select organizer_id = org and submitter_id = owner and status = 'draft' from public.events where id = draft_event),
    'organizer create stores a draft');
  perform ev_test.ok(
    ev_test.run('anon', null, '', format('select count(*)::text from public.public_events where id = %L', draft_event)) = '0',
    'draft organizer event is hidden from public_events');
  perform ev_test.ok(
    ev_test.run('anon', null, '', 'select count(*)::text from public.public_events')::bigint = count_before,
    'draft creation leaves public_events unchanged');
end $$;
rollback;
