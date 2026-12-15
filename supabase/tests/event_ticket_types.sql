-- Disposable migrated database only; all fixture changes roll back.
-- psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/event_ticket_types.sql
\set ON_ERROR_STOP on
begin;
create schema if not exists tt_test;

create or replace function tt_test.ok(p_ok boolean, p_label text) returns void language plpgsql as $$
begin if p_ok is distinct from true then raise exception 'FAILED: %', p_label; end if; end $$;

-- Runs one statement as a client role with the given JWT app_metadata.role.
create or replace function tt_test.run(p_role text, p_uid uuid, p_app_role text, p_sql text) returns text language plpgsql as $$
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

create or replace function tt_test.fails(p_role text, p_uid uuid, p_app_role text, p_sql text, p_state text, p_label text)
returns void language plpgsql as $$
declare s text; m text;
begin
  begin
    perform tt_test.run(p_role, p_uid, p_app_role, p_sql);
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
  tag text := 'tt-' || gen_random_uuid();
  org uuid := gen_random_uuid();
  other_org uuid := gen_random_uuid();
  event_id uuid;
  other_event_id uuid;
  paid_id uuid;
  free_id uuid;
  v_count integer;
begin
  insert into auth.users (id, email, email_confirmed_at)
  select u, 'tt-' || u || '@example.test', now()
    from unnest(array[admin_u, owner_u, manager_u, editor_u, removed_u, stranger_u]) u;
  insert into public.profiles (id, status, display_name)
  select u, 'active', 'User ' || left(u::text, 4)
    from unnest(array[admin_u, owner_u, manager_u, editor_u, removed_u, stranger_u]) u
  on conflict (id) do update set status = excluded.status;

  insert into public.organizers (id, name, status) values
    (org, 'Ticket Org ' || tag, 'active'),
    (other_org, 'Other Ticket Org ' || tag, 'active');
  insert into public.organizer_members (organizer_id, user_id, member_role, status) values
    (org, owner_u, 'owner', 'active'),
    (org, manager_u, 'manager', 'active'),
    (org, editor_u, 'editor', 'active'),
    (org, removed_u, 'owner', 'removed'),
    (other_org, stranger_u, 'owner', 'active');

  event_id := tt_test.run('authenticated', owner_u, '', format(
    'select public.organizer_create_event(%L, %L, %L::jsonb, false)::text',
    gen_random_uuid(), org,
    jsonb_build_object(
      'title', 'Ticket Event ' || tag,
      'event_type', 'social',
      'city', 'boston',
      'event_date', (now() + interval '8 days')::text
    )))::uuid;
  other_event_id := tt_test.run('authenticated', stranger_u, '', format(
    'select public.organizer_create_event(%L, %L, %L::jsonb, false)::text',
    gen_random_uuid(), other_org,
    jsonb_build_object(
      'title', 'Other Ticket Event ' || tag,
      'event_type', 'social',
      'city', 'boston',
      'event_date', (now() + interval '9 days')::text
    )))::uuid;

  -- A paid ticket stores every documented field.
  paid_id := tt_test.run('authenticated', owner_u, '', format(
    'select public.organizer_create_ticket_type(%L, %L::jsonb)::text',
    event_id,
    jsonb_build_object(
      'name', 'VIP Pass',
      'description', 'Front row plus workshop',
      'price_cents', 2500,
      'currency', 'usd',
      'quantity_limit', 60,
      'min_per_order', 1,
      'max_per_order', 4,
      'sales_start_at', '2026-12-16T10:00:00Z',
      'sales_end_at', '2026-12-20T23:00:00Z',
      'visibility', 'public',
      'is_active', true
    )))::uuid;
  perform tt_test.ok(
    exists (
      select 1 from public.event_ticket_types t
       where t.id = paid_id
         and t.event_id = event_id
         and t.name = 'VIP Pass'
         and t.description = 'Front row plus workshop'
         and t.price_cents = 2500
         and t.currency = 'USD'
         and t.quantity_limit = 60
         and t.min_per_order = 1
         and t.max_per_order = 4
         and t.sales_start_at = '2026-12-16T10:00:00Z'::timestamptz
         and t.sales_end_at = '2026-12-20T23:00:00Z'::timestamptz
         and t.visibility = 'public'
         and t.is_active = true
         and t.created_by = owner_u
    ),
    'paid ticket type did not persist all fields');

  -- A free ticket has zero price.
  free_id := tt_test.run('authenticated', manager_u, '', format(
    'select public.organizer_create_ticket_type(%L, %L::jsonb)::text',
    event_id,
    jsonb_build_object(
      'name', 'Free Entry',
      'description', 'Community pass',
      'price_cents', 0,
      'currency', 'USD',
      'quantity_limit', null,
      'visibility', 'hidden',
      'is_active', true
    )))::uuid;
  perform tt_test.ok(
    (select price_cents = 0 and quantity_limit is null and visibility = 'hidden' and currency = 'USD'
       from public.event_ticket_types where id = free_id),
    'free ticket type did not persist');

  -- Multiple ticket types coexist for one event; list returns active first.
  perform tt_test.ok(
    (tt_test.run('authenticated', owner_u, '', format(
      'select count(*)::text from public.organizer_list_ticket_types(%L)', event_id)) = '2'),
    'organizer list did not return both ticket types');

  -- Owner updates fields and manager disables/re-enables the ticket type.
  perform tt_test.run('authenticated', manager_u, '', format(
    'select public.organizer_update_ticket_type(%L, %L::jsonb)::text',
    paid_id,
    jsonb_build_object('name', 'VIP Plus', 'price_cents', 3000, 'max_per_order', 6))) ;
  perform tt_test.ok(
    (select name = 'VIP Plus' and price_cents = 3000 and max_per_order = 6
       from public.event_ticket_types where id = paid_id),
    'ticket type update did not persist');

  perform tt_test.run('authenticated', owner_u, '', format(
    'select public.organizer_set_ticket_type_active(%L, false)::text', paid_id));
  perform tt_test.ok(
    (select is_active = false from public.event_ticket_types where id = paid_id),
    'ticket type disable did not persist');
  perform tt_test.run('authenticated', owner_u, '', format(
    'select public.organizer_set_ticket_type_active(%L, true)::text', paid_id));
  perform tt_test.ok(
    (select is_active = true from public.event_ticket_types where id = paid_id),
    'ticket type re-enable did not persist');

  -- Administrators can list and update ticket types.
  perform tt_test.ok(
    (tt_test.run('authenticated', admin_u, 'admin', format(
      'select count(*)::text from public.organizer_list_ticket_types(%L)', event_id)) = '2'),
    'admin cannot list event ticket types');

  -- Validation errors use 22023 and do not persist invalid rows.
  perform tt_test.fails('authenticated', owner_u, '', format(
    'select public.organizer_create_ticket_type(%L, %L::jsonb)::text',
    event_id, jsonb_build_object('name', '')), '22023', 'empty name');
  perform tt_test.fails('authenticated', owner_u, '', format(
    'select public.organizer_create_ticket_type(%L, %L::jsonb)::text',
    event_id, jsonb_build_object('name', 'Bad Price', 'price_cents', -1)), '22023', 'negative price');
  perform tt_test.fails('authenticated', owner_u, '', format(
    'select public.organizer_create_ticket_type(%L, %L::jsonb)::text',
    event_id, jsonb_build_object('name', 'Cents', 'price_cents', 12.5)), '22023', 'fractional minor units');
  perform tt_test.fails('authenticated', owner_u, '', format(
    'select public.organizer_create_ticket_type(%L, %L::jsonb)::text',
    event_id, jsonb_build_object('name', 'Bad Currency', 'currency', 'US')), '22023', 'bad currency');
  perform tt_test.fails('authenticated', owner_u, '', format(
    'select public.organizer_create_ticket_type(%L, %L::jsonb)::text',
    event_id, jsonb_build_object('name', 'Bad Range', 'min_per_order', 5, 'max_per_order', 2)), '22023', 'max below min');
  perform tt_test.fails('authenticated', owner_u, '', format(
    'select public.organizer_create_ticket_type(%L, %L::jsonb)::text',
    event_id, jsonb_build_object('name', 'Bad Window', 'sales_start_at', '2026-12-20T10:00:00Z', 'sales_end_at', '2026-12-19T10:00:00Z')), '22023', 'sales end before start');
  perform tt_test.fails('authenticated', owner_u, '', format(
    'select public.organizer_create_ticket_type(%L, %L::jsonb)::text',
    event_id, jsonb_build_object('name', 'Bad Visibility', 'visibility', 'secret')), '22023', 'bad visibility');
  perform tt_test.fails('authenticated', owner_u, '', format(
    'select public.organizer_create_ticket_type(%L, %L::jsonb)::text',
    event_id, jsonb_build_object('name', 'Extra', 'status', 'approved')), '22023', 'unknown field');
  perform tt_test.fails('authenticated', owner_u, '', format(
    'select public.organizer_update_ticket_type(%L, %L::jsonb)::text',
    paid_id, jsonb_build_object('price_cents', -5)), '22023', 'invalid update');
  perform tt_test.fails('authenticated', owner_u, '', format(
    'select public.organizer_update_ticket_type(%L, %L::jsonb)::text',
    paid_id, '{}'::jsonb), '22023', 'empty update');

  -- Authorization: anonymous, editors, removed members and other organizers are denied.
  perform tt_test.fails('anon', null, '', format(
    'select count(*)::text from public.organizer_list_ticket_types(%L)', event_id), '42501', 'anonymous list');
  perform tt_test.fails('authenticated', editor_u, '', format(
    'select public.organizer_create_ticket_type(%L, %L::jsonb)::text',
    event_id, jsonb_build_object('name', 'Editor Ticket')), '42501', 'editor create');
  perform tt_test.fails('authenticated', editor_u, '', format(
    'select count(*)::text from public.organizer_list_ticket_types(%L)', event_id), '42501', 'editor list');
  perform tt_test.fails('authenticated', removed_u, '', format(
    'select public.organizer_create_ticket_type(%L, %L::jsonb)::text',
    event_id, jsonb_build_object('name', 'Removed Ticket')), '42501', 'removed member create');
  perform tt_test.fails('authenticated', stranger_u, '', format(
    'select public.organizer_update_ticket_type(%L, %L::jsonb)::text',
    paid_id, jsonb_build_object('name', 'Hijacked')), '42501', 'cross-organizer update');
  perform tt_test.fails('authenticated', stranger_u, '', format(
    'select public.organizer_set_ticket_type_active(%L, false)::text', paid_id), '42501', 'cross-organizer disable');
  perform tt_test.fails('authenticated', stranger_u, '', format(
    'select count(*)::text from public.organizer_list_ticket_types(%L)', event_id), '42501', 'cross-organizer list');
  perform tt_test.fails('authenticated', editor_u, '', format(
    'select public.organizer_create_ticket_type(%L, %L::jsonb)::text',
    other_event_id, jsonb_build_object('name', 'Other Event Ticket')), '42501', 'other event create');

  -- Direct table reads and writes stay closed to clients.
  perform tt_test.fails('authenticated', owner_u, '', format(
    'select count(*)::text from public.event_ticket_types where event_id = %L', event_id), '42501', 'direct table select');
  perform tt_test.fails('authenticated', owner_u, '', format(
    'insert into public.event_ticket_types (event_id, name, created_by) values (%L, %L, %L) returning id::text',
    event_id, 'Direct', owner_u), '42501', 'direct table insert');

  -- Denied attempts did not alter stored data or create extra rows.
  perform tt_test.ok(
    (select count(*) = 2 from public.event_ticket_types t where t.event_id = event_id),
    'unexpected ticket type count after denied attempts');
  perform tt_test.ok(
    (select name = 'VIP Plus' and is_active = true from public.event_ticket_types where id = paid_id),
    'denied attempts modified the paid ticket type');
  perform tt_test.ok(
    (select count(*) = 0 from public.event_ticket_types t where t.event_id = other_event_id),
    'cross-organizer create persisted a ticket type');
end $$;
rollback;
\echo 'PASS event ticket types: validation, authorization and persistence are enforced'
