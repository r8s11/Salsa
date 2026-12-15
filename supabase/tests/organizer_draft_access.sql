-- Disposable migrated database only; all fixture changes roll back.
-- psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/organizer_draft_access.sql
\set ON_ERROR_STOP on
begin;
create schema da_test;

create function da_test.ok(p_ok boolean, p_label text) returns void language plpgsql as $$
begin if p_ok is distinct from true then raise exception 'FAILED: %', p_label; end if; end $$;

-- Runs one statement as a client role with the given JWT app_metadata.role.
create function da_test.run(p_role text, p_uid uuid, p_app_role text, p_sql text) returns text language plpgsql as $$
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

create function da_test.fails(p_role text, p_uid uuid, p_app_role text, p_sql text, p_state text, p_label text)
returns void language plpgsql as $$
declare s text; m text;
begin
  begin
    perform da_test.run(p_role, p_uid, p_app_role, p_sql);
  exception when others then
    get stacked diagnostics s = returned_sqlstate, m = message_text;
    if s = p_state then return; end if;
    raise exception 'FAILED: % (expected %, got %: %)', p_label, p_state, s, m;
  end;
  raise exception 'FAILED: % (expected %, but it succeeded)', p_label, p_state;
end $$;

do $$
#variable_conflict use_variable
declare
  admin_u uuid := gen_random_uuid();
  owner_u uuid := gen_random_uuid();
  manager_u uuid := gen_random_uuid();
  editor_u uuid := gen_random_uuid();
  removed_u uuid := gen_random_uuid();
  stranger_u uuid := gen_random_uuid();
  tag text := 'da-' || gen_random_uuid();
  org uuid := gen_random_uuid();
  other_org uuid := gen_random_uuid();
  draft_id uuid;
  payload jsonb := jsonb_build_object(
    'title', 'Private Draft ' || tag,
    'event_type', 'social',
    'city', 'boston',
    'event_date', (now() + interval '6 days')::text
  );
begin
  insert into auth.users (id, email, email_confirmed_at)
  select u, 'da-' || u || '@example.test', now()
    from unnest(array[admin_u, owner_u, manager_u, editor_u, removed_u, stranger_u]) u;
  insert into public.profiles (id, status, display_name)
  select u, 'active', 'User ' || left(u::text, 4)
    from unnest(array[admin_u, owner_u, manager_u, editor_u, removed_u, stranger_u]) u
  on conflict (id) do update set status = excluded.status;

  insert into public.organizers (id, name, status) values
    (org, 'Draft Org ' || tag, 'active'),
    (other_org, 'Other Draft Org ' || tag, 'active');
  insert into public.organizer_members (organizer_id, user_id, member_role, status) values
    (org, owner_u, 'owner', 'active'),
    (org, manager_u, 'manager', 'active'),
    (org, editor_u, 'editor', 'active'),
    (org, removed_u, 'owner', 'removed'),
    (other_org, stranger_u, 'owner', 'active');

  -- The owner creates an unpublished draft through the existing organizer RPC.
  draft_id := da_test.run('authenticated', owner_u, '', format(
    'select public.organizer_create_event(%L, %L, %L::jsonb, false)::text',
    gen_random_uuid(), org, payload))::uuid;
  perform da_test.ok(
    (select status = 'draft' and organizer_id = org from public.events where id = draft_id),
    'organizer create did not store a private draft');

  -- Anonymous visitors have no raw-table grant and see no draft in the public projection.
  perform da_test.fails('anon', null, '', 'select count(*)::text from public.events', '42501', 'anonymous raw events read');
  perform da_test.ok(
    da_test.run('anon', null, '', format('select count(*)::text from public.public_events where id = %L', draft_id)) = '0',
    'anonymous public_events leaked draft');
  perform da_test.ok(
    da_test.run('anon', null, '', format('select count(*)::text from public.public_events where title = %L', payload ->> 'title')) = '0',
    'anonymous public_events leaked draft title');

  -- Signed-in users outside the organizer cannot read the draft directly or publicly.
  perform da_test.ok(
    da_test.run('authenticated', stranger_u, '', format('select count(*)::text from public.events where id = %L', draft_id)) = '0',
    'unrelated organizer read draft');
  perform da_test.ok(
    da_test.run('authenticated', stranger_u, '', format('select count(*)::text from public.public_events where id = %L', draft_id)) = '0',
    'unrelated organizer public_events leaked draft');
  perform da_test.ok(
    da_test.run('authenticated', removed_u, '', format('select count(*)::text from public.events where id = %L', draft_id)) = '0',
    'removed organizer member read draft');

  -- Authorized active collaborators and administrators can read the draft on the host surface.
  perform da_test.ok(
    da_test.run('authenticated', owner_u, '', format('select count(*)::text from public.events where id = %L', draft_id)) = '1',
    'organizer owner cannot read own draft');
  perform da_test.ok(
    da_test.run('authenticated', manager_u, '', format('select count(*)::text from public.events where id = %L', draft_id)) = '1',
    'organizer manager cannot read own draft');
  perform da_test.ok(
    da_test.run('authenticated', editor_u, '', format('select count(*)::text from public.events where id = %L', draft_id)) = '1',
    'organizer editor cannot read own draft');
  perform da_test.ok(
    da_test.run('authenticated', admin_u, 'admin', format('select count(*)::text from public.events where id = %L', draft_id)) = '1',
    'admin cannot read draft');

  -- The public projection remains approved-only even for signed-in members of the organizer.
  perform da_test.ok(
    da_test.run('authenticated', owner_u, '', format('select count(*)::text from public.public_events where id = %L', draft_id)) = '0',
    'authenticated public_events leaked draft');

  -- Approved events remain publicly readable as the control case.
  perform da_test.run('authenticated', admin_u, 'admin', format(
    'select public.save_event_with_entities(%L, null, %L::jsonb, true)::text',
    gen_random_uuid(),
    payload || jsonb_build_object('title', 'Public Control ' || tag)));
  perform da_test.ok(
    da_test.run('anon', null, '', format(
      'select count(*)::text from public.public_events where title = %L',
      'Public Control ' || tag)) = '1',
    'approved control event missing from public_events');
  perform da_test.ok(
    da_test.run('anon', null, '', format('select count(*)::text from public.public_events where id = %L', draft_id)) = '0',
    'draft became public after control event');
end $$;
rollback;
\echo 'PASS organizer draft access: anonymous and unauthorized callers cannot read private drafts'
