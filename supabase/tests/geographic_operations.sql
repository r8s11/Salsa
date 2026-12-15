-- Disposable migrated database only; all fixture changes roll back.
-- psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/geographic_operations.sql
\set ON_ERROR_STOP on
begin;
create schema go_test;

create function go_test.ok(p_ok boolean, p_label text) returns void language plpgsql as $$
begin if p_ok is distinct from true then raise exception 'FAILED: %', p_label; end if; end $$;

create function go_test.run(p_role text, p_uid uuid, p_app_role text, p_sql text) returns text language plpgsql as $$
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

create function go_test.fails(p_role text, p_uid uuid, p_app_role text, p_sql text, p_state text, p_label text)
returns void language plpgsql as $$
declare s text; m text;
begin
  begin
    perform go_test.run(p_role, p_uid, p_app_role, p_sql);
  exception when others then
    get stacked diagnostics s = returned_sqlstate, m = message_text;
    execute 'reset role';
    perform set_config('request.jwt.claims', '', true);
    if s = p_state then return; end if;
    raise exception 'FAILED: % (expected %, got %: %)', p_label, p_state, s, m;
  end;
  raise exception 'FAILED: % (expected %, but it succeeded)', p_label, p_state;
end $$;

do $$
#variable_conflict use_variable
declare
  admin_u uuid := gen_random_uuid();
  member_u uuid := gen_random_uuid();
  tag text := 'go-' || gen_random_uuid();
  slug text := 'ops-city-' || substr(md5(tag), 1, 8);
  snapshot jsonb;
  checked jsonb;
  enabled boolean;
begin
  insert into auth.users (id, email, email_confirmed_at)
  select u, 'go-' || u || '@example.test', now() from unnest(array[admin_u, member_u]) u;
  insert into public.profiles (id, status, display_name)
  select u, 'active', 'User ' || left(u::text, 4) from unnest(array[admin_u, member_u]) u
  on conflict (id) do update set status = excluded.status;

  -- Fixtures: a new city, one resolved school, one unresolved school, and open findings.
  insert into public.metros (slug, name, state_region, country_code)
  values (slug, 'Ops Test City ' || tag, 'MA', 'US');
  insert into public.schools (name, slug, city, state_region, country, status, source_type)
  values ('Resolved School ' || tag, 'rs-' || tag, 'Boston', 'MA', 'US', 'active', 'admin');
  insert into public.schools (name, slug, city, state_region, country, status, source_type)
  values ('Unresolved School ' || tag, 'us-' || tag, 'Toronto', 'Ontario', 'CA', 'active', 'admin');
  insert into public.geographic_integrity_findings
    (run_id, code, severity, entity_type, entity_id, subject, details)
  values (gen_random_uuid(), 'invalid-region-' || tag, 'critical', 'school', gen_random_uuid(),
          'fixture-' || tag, '{}'::jsonb);
  insert into public.audit_logs (action, entity_type, metadata)
  values ('geography.integrity_run', 'metro', '{}'::jsonb);

  -- Metric writes work for active members, reject anonymous and invalid samples.
  perform go_test.run('authenticated', member_u, '', format(
    'select public.record_geographic_operation_metric(%L, null, %L, %L, %L, %L::jsonb)::text',
    'geocoding_request', 'test-provider', 'boston', true, '{}'));
  perform go_test.fails('anon', null, '', format(
    'select public.record_geographic_operation_metric(%L, null, %L, %L, %L, %L::jsonb)::text',
    'geocoding_request', 'test-provider', 'boston', true, '{}'),
    '42501', 'anonymous metric write');
  perform go_test.fails('authenticated', member_u, '', format(
    'select public.record_geographic_operation_metric(%L, null, %L, %L, %L, %L::jsonb)::text',
    'not_a_metric', 'test-provider', 'boston', true, '{}'),
    '22023', 'unknown metric');
  perform go_test.fails('authenticated', member_u, '', format(
    'select public.record_geographic_operation_metric(%L, 100, null, %L, true, %L::jsonb)::text',
    'search_duration_ms', 'atlantis', '{}'),
    '22023', 'unknown metric metro');

  -- Geocoding errors and slow search samples surface in the snapshot and alerts.
  perform go_test.run('authenticated', member_u, '', format(
    'select public.record_geographic_operation_metric(%L, null, %L, %L, false, %L::jsonb)::text',
    'geocoding_request', 'test-provider', 'boston', '{}'));
  perform go_test.run('authenticated', member_u, '', format(
    'select public.record_geographic_operation_metric(%L, null, %L, %L, false, %L::jsonb)::text',
    'geocoding_request', 'test-provider', 'boston', '{}'));
  perform go_test.run('authenticated', member_u, '', format(
    'select public.record_geographic_operation_metric(%L, null, %L, %L, false, %L::jsonb)::text',
    'geocoding_request', 'test-provider', 'boston', '{}'));
  perform go_test.run('authenticated', member_u, '', format(
    'select public.record_geographic_operation_metric(%L, null, null, %L, true, %L::jsonb)::text',
    'geocoding_cache_hit', 'boston', '{}'));
  for i in 1..5 loop
    perform go_test.run('authenticated', member_u, '', format(
      'select public.record_geographic_operation_metric(%L, 2000, null, %L, true, %L::jsonb)::text',
      'search_duration_ms', 'boston', '{}'));
  end loop;

  -- Only admins read the snapshot; the service check records an audit row.
  perform go_test.fails('authenticated', member_u, '', 'select public.admin_geographic_operations_snapshot(7)::text',
    '42501', 'non-admin snapshot');
  snapshot := go_test.run('authenticated', admin_u, 'admin',
    'select public.admin_geographic_operations_snapshot(7)::text')::jsonb;
  perform go_test.ok(
    exists (select 1 from jsonb_array_elements(snapshot -> 'newCities' -> 'cities') c
             where c ->> 'slug' = slug),
    'new city missing from snapshot');
  perform go_test.ok((snapshot -> 'assignment' -> 'unresolved')::bigint >= 1,
    'unresolved assignment fixture missing');
  perform go_test.ok((snapshot -> 'assignment' -> 'resolved')::bigint >= 1,
    'resolved assignment fixture missing');
  perform go_test.ok((snapshot -> 'integrity' -> 'bySeverity' ->> 'critical')::int >= 1,
    'critical integrity finding missing');
  perform go_test.ok((snapshot -> 'geocoding' -> 'requests')::bigint >= 4
    and (snapshot -> 'geocoding' -> 'errors')::bigint >= 3,
    'geocoding counters missing');
  perform go_test.ok((snapshot -> 'geocoding' -> 'providers' -> 'test-provider' ->> 'errors')::int >= 3,
    'provider usage missing');
  perform go_test.ok((snapshot -> 'search' -> 'samples')::bigint >= 5
    and (snapshot -> 'search' -> 'p95Ms')::numeric >= 2000,
    'search latency summary missing');
  perform go_test.ok(exists (select 1 from jsonb_array_elements(snapshot -> 'alerts') a
                              where a ->> 'code' = 'integrity_critical'),
    'critical integrity alert missing');
  perform go_test.ok(exists (select 1 from jsonb_array_elements(snapshot -> 'alerts') a
                              where a ->> 'code' = 'geocoding_failure_rate'),
    'geocoding failure alert missing');
  perform go_test.ok(exists (select 1 from jsonb_array_elements(snapshot -> 'alerts') a
                              where a ->> 'code' = 'search_slow'),
    'slow search alert missing');

  checked := public.run_geographic_operations_check(7);
  perform go_test.ok(checked ? 'alerts', 'service check did not return snapshot');
  perform go_test.ok(
    exists (select 1 from public.audit_logs where action = 'geography.operations_check'
            and metadata ? 'alerts'),
    'service check did not write audit row');

  -- Metrics and rollout tables stay admin-only for reads.
  perform go_test.ok(
    go_test.run('authenticated', member_u, '',
      'select count(*)::text from public.geographic_operation_metrics') = '0',
    'non-admin metric table read returned rows');
  perform go_test.ok(
    go_test.run('authenticated', member_u, '',
      'select count(*)::text from public.geographic_rollout_controls') = '0',
    'non-admin rollout table read returned rows');
  -- Rollout defaults off, rejects non-admin writes, and evaluates stages.
  enabled := go_test.run('anon', null, '', 'select public.geographic_feature_enabled(''geo_search_v2'', ''boston'')::text')::boolean;
  perform go_test.ok(enabled is false, 'unknown feature enabled by default');
  perform go_test.fails('authenticated', member_u, '', format(
    'select public.admin_set_geographic_rollout(%L, %L, %L::text[], %L, %L)::text',
    'geo_search_v2', 'metros', array['boston'], 0, 'pilot'),
    '42501', 'non-admin rollout write');
  perform go_test.fails('authenticated', admin_u, 'admin', format(
    'select public.admin_set_geographic_rollout(%L, %L, %L::text[], %L, %L)::text',
    'geo_search_v2', 'metros', array['atlantis'], 0, 'pilot'),
    '22023', 'rollout with unknown metro');
  perform go_test.fails('authenticated', admin_u, 'admin', format(
    'select public.admin_set_geographic_rollout(%L, %L, %L::text[], %L, %L)::text',
    'geo_search_v2', 'half', '{}'::text[], 0, 'pilot'),
    '22023', 'rollout with bad stage');
  perform go_test.run('authenticated', admin_u, 'admin', format(
    'select public.admin_set_geographic_rollout(%L, %L, %L::text[], %L, %L)::text',
    'geo_search_v2', 'metros', array['boston'], 0, 'Boston pilot'));
  enabled := go_test.run('anon', null, '', 'select public.geographic_feature_enabled(''geo_search_v2'', ''boston'')::text')::boolean;
  perform go_test.ok(enabled is true, 'metro allowlist did not enable Boston');
  enabled := go_test.run('anon', null, '', 'select public.geographic_feature_enabled(''geo_search_v2'', ''miami'')::text')::boolean;
  perform go_test.ok(enabled is false, 'metro allowlist enabled another metro');
  perform go_test.run('authenticated', admin_u, 'admin', format(
    'select public.admin_set_geographic_rollout(%L, %L, %L::text[], %L, %L)::text',
    'geo_search_v2', 'full', '{}'::text[], 0, 'Full rollout'));
  enabled := go_test.run('anon', null, '', 'select public.geographic_feature_enabled(''geo_search_v2'', ''miami'')::text')::boolean;
  perform go_test.ok(enabled is true, 'full stage did not enable all metros');
  perform go_test.ok(
    exists (select 1 from public.audit_logs where action = 'geography.rollout_updated'
            and metadata ->> 'feature' = 'geo_search_v2'),
    'rollout change not audited');
  perform go_test.run('authenticated', admin_u, 'admin', format(
    'select public.admin_set_geographic_rollout(%L, %L, %L::text[], %L, %L)::text',
    'geo_search_v2', 'off', '{}'::text[], 0, 'Rollback'));
  enabled := go_test.run('anon', null, '', 'select public.geographic_feature_enabled(''geo_search_v2'', ''miami'')::text')::boolean;
  perform go_test.ok(enabled is false, 'off stage did not disable feature');
end $$;
rollback;
\echo 'PASS geographic operations: metrics, alerts, rollout controls and rollback state verified'
