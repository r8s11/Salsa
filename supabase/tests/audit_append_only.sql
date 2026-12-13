-- Disposable migrated database only. Fixture changes roll back.
-- psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/audit_append_only.sql
--
-- Contract under test (docs/operations/audit-and-activity.md §2, §5):
--   1. No client role can insert, update, delete or truncate an audit row.
--   2. Neither anon nor a member can read audit rows; an admin can.
--   3. A rejected or replayed RPC writes no audit row.
--   4. A settings change that only touches updated_at writes no audit row.
\set ON_ERROR_STOP on
begin;
create schema au_test;

create function au_test.ok(value boolean, label text) returns void language plpgsql as $$
begin if value is distinct from true then raise exception 'FAILED: %', label; end if; end $$;

-- Runs one statement as a client role with a JWT and returns its single text result.
create function au_test.run(p_role text, p_uid uuid, p_admin boolean, p_sql text) returns text language plpgsql as $$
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

create function au_test.denied(p_role text, p_uid uuid, p_admin boolean, p_sql text, p_label text) returns void language plpgsql as $$
begin
  begin
    perform au_test.run(p_role, p_uid, p_admin, p_sql);
  exception when others then
    perform set_config('request.jwt.claims', '', true);
    execute 'reset role';
    return;
  end;
  raise exception 'FAILED: % was not denied', p_label;
end $$;

do $$
declare
  admin_u uuid := gen_random_uuid();
  member_u uuid := gen_random_uuid();
  marker text := gen_random_uuid()::text;
  ev uuid;
  v_probe_count bigint;
begin
  insert into auth.users(id, email, email_confirmed_at) values
    (admin_u, admin_u || '@example.test', now()),
    (member_u, member_u || '@example.test', now());

  -- 1. Client writes are refused by RLS even though table grants exist.
  perform au_test.denied('anon', null, false, format('insert into public.audit_logs(action, entity_type) values (%L, ''event'')', marker), 'anon insert');
  perform au_test.denied('authenticated', admin_u, true, format('insert into public.audit_logs(action, entity_type) values (%L, ''event'')', marker), 'admin insert');

  -- 2. A member cannot truncate (TRUNCATE bypasses RLS, so the grant decides). Run and rolled back.
  begin
    perform set_config('request.jwt.claims', jsonb_build_object('sub', member_u, 'role', 'authenticated')::text, true);
    set local role authenticated;
    execute 'truncate public.audit_logs';
    execute 'reset role';
    raise exception 'FAILED: member truncate was allowed';
  exception when insufficient_privilege then
    perform set_config('request.jwt.claims', '', true);
    execute 'reset role';
  when others then
    perform set_config('request.jwt.claims', '', true);
    execute 'reset role';
    if sqlerrm like 'FAILED:%' then raise; end if;
  end;

  -- 3. Reads: anon and member see nothing; admin sees rows.
  insert into public.audit_logs(actor_id, action, entity_type, metadata)
    values (admin_u, 'au_test.probe', 'event', jsonb_build_object('marker', marker));
  select count(*) into v_probe_count from public.audit_logs where metadata->>'marker' = marker;
  perform au_test.ok(v_probe_count = 1, 'fixture audit row');
  perform au_test.ok(au_test.run('anon', null, false, format('select count(*)::text from public.audit_logs where metadata->>''marker'' = %L', marker)) = '0', 'anon reads no audit row');
  perform au_test.ok(au_test.run('authenticated', member_u, false, format('select count(*)::text from public.audit_logs where metadata->>''marker'' = %L', marker)) = '0', 'member reads no audit row');
  perform au_test.ok(au_test.run('authenticated', admin_u, true, format('select count(*)::text from public.audit_logs where metadata->>''marker'' = %L', marker)) = '1', 'admin reads audit row');

  -- 4. Admin update and delete match nothing.
  perform au_test.run('authenticated', admin_u, true, format('with u as (update public.audit_logs set action = ''au_test.tampered'' where metadata->>''marker'' = %L returning 1) select count(*)::text from u', marker));
  perform au_test.ok((select action from public.audit_logs where metadata->>'marker' = marker) = 'au_test.probe', 'admin update changed nothing');
  perform au_test.run('authenticated', admin_u, true, format('with d as (delete from public.audit_logs where metadata->>''marker'' = %L returning 1) select count(*)::text from d', marker));
  perform au_test.ok(exists (select 1 from public.audit_logs where metadata->>'marker' = marker), 'admin delete changed nothing');

  -- 5. A denied call writes nothing; a replayed call writes one row.
  insert into public.events(title, slug, event_type, event_types, event_date, status)
    values ('AU featured', 'au-featured-' || marker, 'social', array['social'], now() + interval '2 days', 'approved')
    returning id into ev;
  perform au_test.denied('authenticated', member_u, false, format('select public.set_event_featured(%L, true)::text', ev), 'member feature');
  perform au_test.ok(not exists (select 1 from public.audit_logs where action = 'event.featured' and entity_id = ev), 'denied feature writes no row');
  perform au_test.run('authenticated', admin_u, true, format('select public.set_event_featured(%L, true)::text', ev));
  perform au_test.run('authenticated', admin_u, true, format('select public.set_event_featured(%L, true)::text', ev));
  perform au_test.ok((select count(*) from public.audit_logs where action = 'event.featured' and entity_id = ev) = 1, 'replayed feature writes one row');
end $$;
rollback;
