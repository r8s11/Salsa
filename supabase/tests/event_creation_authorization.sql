-- Disposable migrated database only; all fixture changes roll back.
-- psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/event_creation_authorization.sql
\set ON_ERROR_STOP on
begin;
create schema ec_test;

create function ec_test.ok(p_ok boolean, p_label text) returns void language plpgsql as $$
begin if p_ok is distinct from true then raise exception 'FAILED: %', p_label; end if; end $$;

-- Runs one statement as a client role with the given JWT, returning its single text result.
create function ec_test.run(p_role text, p_uid uuid, p_admin boolean, p_sql text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claims', case when p_uid is null then '' else jsonb_build_object(
    'sub', p_uid, 'role', p_role, 'app_metadata', jsonb_build_object('role', case when p_admin then 'admin' else 'user' end))::text end, true);
  execute format('set local role %I', p_role);
  execute p_sql into v;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  return v;
end $$;

create function ec_test.fails(p_role text, p_uid uuid, p_admin boolean, p_sql text, p_state text, p_label text)
returns void language plpgsql as $$
declare s text; m text;
begin
  begin
    perform ec_test.run(p_role, p_uid, p_admin, p_sql);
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
  admin_u uuid := gen_random_uuid(); owner_u uuid := gen_random_uuid(); manager_u uuid := gen_random_uuid();
  editor_u uuid := gen_random_uuid(); stranger_u uuid := gen_random_uuid(); suspended_u uuid := gen_random_uuid();
  removed_u uuid := gen_random_uuid();
  tag text := 'ec-' || gen_random_uuid();
  org uuid := gen_random_uuid(); other_org uuid := gen_random_uuid(); archived_org uuid := gen_random_uuid();
  payload jsonb := jsonb_build_object(
    'title', 'Authorization Test ' || tag,
    'event_type', 'social',
    'city', 'boston',
    'event_date', '2030-05-01T20:00:00Z'
  );
  created uuid; n_before bigint; n_after bigint;
begin
  insert into auth.users (id, email, email_confirmed_at)
  select u, 'ec-' || u || '@example.test', now()
    from unnest(array[admin_u, owner_u, manager_u, editor_u, stranger_u, suspended_u, removed_u]) u;
  insert into public.profiles (id, status, display_name)
  select u, case when u = suspended_u then 'suspended' else 'active' end, 'User ' || left(u::text, 4)
    from unnest(array[admin_u, owner_u, manager_u, editor_u, stranger_u, suspended_u, removed_u]) u
  on conflict (id) do update set status = excluded.status;

  insert into public.organizers (id, name, slug, status) values
    (org, 'Authorized Org ' || tag, 'ec-org-' || tag, 'active'),
    (other_org, 'Other Org ' || tag, 'ec-other-' || tag, 'active'),
    (archived_org, 'Archived Org ' || tag, 'ec-archived-' || tag, 'archived');
  insert into public.organizer_members (organizer_id, user_id, member_role, status) values
    (org, owner_u, 'owner', 'active'),
    (org, manager_u, 'manager', 'active'),
    (org, editor_u, 'editor', 'active'),
    (org, suspended_u, 'owner', 'active'),
    (org, removed_u, 'owner', 'removed'),
    (other_org, stranger_u, 'owner', 'active'),
    (archived_org, owner_u, 'owner', 'active');

  -- Existing ownership relationships persist, but only active owners and managers may create.
  perform ec_test.ok(public.organizer_member_role(org) is null, 'fixture without JWT has no membership role');
  perform ec_test.fails('anon', null, false,
    format('select public.organizer_create_event(%L, %L, %L::jsonb, false)::text', gen_random_uuid(), org, payload),
    '42501', 'anonymous organizer create');
  perform ec_test.fails('authenticated', stranger_u, false,
    format('select public.organizer_create_event(%L, %L, %L::jsonb, false)::text', gen_random_uuid(), org, payload),
    '42501', 'other organizer owner creates for this organizer');
  perform ec_test.fails('authenticated', editor_u, false,
    format('select public.organizer_create_event(%L, %L, %L::jsonb, false)::text', gen_random_uuid(), org, payload),
    '42501', 'editor creates for organizer');
  perform ec_test.fails('authenticated', removed_u, false,
    format('select public.organizer_create_event(%L, %L, %L::jsonb, false)::text', gen_random_uuid(), org, payload),
    '42501', 'removed member creates for organizer');
  perform ec_test.fails('authenticated', suspended_u, false,
    format('select public.organizer_create_event(%L, %L, %L::jsonb, false)::text', gen_random_uuid(), org, payload),
    '42501', 'suspended member creates for organizer');
  perform ec_test.fails('authenticated', owner_u, false,
    format('select public.organizer_create_event(%L, %L, %L::jsonb, false)::text', gen_random_uuid(), archived_org, payload),
    '42501', 'owner creates for archived organizer');
  perform ec_test.fails('authenticated', stranger_u, false,
    format('select public.organizer_create_event(%L, %L::jsonb, false)::text', org, payload),
    '42501', 'other organizer owner calls direct overload');
  perform ec_test.fails('authenticated', owner_u, false,
    format('insert into public.events (title, event_type, city, event_date, status, organizer_id, submitter_id) values (%L, ''social'', ''boston'', now() + interval ''7 days'', ''draft'', %L, %L) returning id::text',
      'Direct Insert ' || tag, org, owner_u),
    '42501', 'direct authenticated event insert');

  select count(*) into n_before from public.events where organizer_id = org;
  created := ec_test.run('authenticated', owner_u, false,
    format('select public.organizer_create_event(%L, %L, %L::jsonb, false)::text', gen_random_uuid(), org, payload))::uuid;
  perform ec_test.ok((select organizer_id = org and submitter_id = owner_u and status = 'draft' from public.events where id = created),
    'owner creates draft under own organizer');
  created := ec_test.run('authenticated', manager_u, false,
    format('select public.organizer_create_event(%L, %L, %L::jsonb, false)::text', gen_random_uuid(), org, payload))::uuid;
  perform ec_test.ok((select organizer_id = org and submitter_id = manager_u and status = 'draft' from public.events where id = created),
    'manager creates draft under own organizer');
  created := ec_test.run('authenticated', admin_u, true,
    format('select public.organizer_create_event(%L, %L, %L::jsonb, false)::text', gen_random_uuid(), org, payload))::uuid;
  perform ec_test.ok((select organizer_id = org and submitter_id = admin_u and status = 'draft' from public.events where id = created),
    'admin creates on behalf of organizer');
  select count(*) into n_after from public.events where organizer_id = org;
  perform ec_test.ok(n_after = n_before + 3, 'denied attempts added no events');

  -- The admin/moderator composer RPC rejects ordinary organizer owners too.
  perform ec_test.fails('authenticated', owner_u, false,
    format('select public.save_event_with_entities(%L, null, %L::jsonb, true)::text', gen_random_uuid(), payload),
    '42501', 'organizer owner calls composer create RPC');
end $$;
rollback;
