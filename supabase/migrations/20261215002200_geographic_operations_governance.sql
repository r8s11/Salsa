-- Geographic operations monitoring, alerts and controlled rollout (session 447).
--
-- Builds on the existing geographic observability foundations:
--   * `run_geographic_integrity_check()` (444) records integrity findings;
--   * `metros_change_audit` / `geographic_change_log` (445) record changes;
--   * the metro assignment triggers (456-466) fill canonical metro slugs.
--
-- Adds:
--   1. `geographic_operation_metrics` + a narrow write RPC for search duration
--      and geocoding provider/cache outcomes (admin reads only).
--   2. `geographic_rollout_controls`, an admin-only per-feature rollout
--      configuration with a public boolean evaluator.
--   3. Admin and service snapshots that report new city creation, metro
--      assignment success/unresolved rates, open integrity findings, provider
--      use/errors, search latency and derived alerts.

begin;

create table if not exists public.geographic_operation_metrics (
  id          uuid primary key default gen_random_uuid(),
  metric      text not null check (metric in (
                'geocoding_request', 'geocoding_failure', 'geocoding_cache_hit', 'search_duration_ms')),
  provider_id text check (provider_id is null or char_length(provider_id) between 1 and 100),
  metro_slug  text references public.metros (slug) on update cascade,
  duration_ms numeric(10,2) check (duration_ms is null or (duration_ms >= 0 and duration_ms <= 60000)),
  success     boolean not null default true,
  details     jsonb not null default '{}'::jsonb,
  recorded_at timestamptz not null default now(),
  check (jsonb_typeof(details) = 'object' and octet_length(details::text) <= 4096)
);

comment on table public.geographic_operation_metrics is
  'Append-only geographic operation samples (geocoding provider/cache outcomes and geographic search duration). Admin reads only.';

create index if not exists geographic_operation_metrics_time_metric_idx
  on public.geographic_operation_metrics (metric, recorded_at desc);
create index if not exists geographic_operation_metrics_provider_idx
  on public.geographic_operation_metrics (provider_id, recorded_at desc)
  where provider_id is not null;

alter table public.geographic_operation_metrics enable row level security;
create policy geographic_operation_metrics_admin_read on public.geographic_operation_metrics
  for select to authenticated using (public.is_platform_admin());
revoke all on table public.geographic_operation_metrics from anon, authenticated;
grant select on table public.geographic_operation_metrics to authenticated;
grant all on table public.geographic_operation_metrics to service_role;

create or replace function public.record_geographic_operation_metric(
  p_metric text,
  p_duration_ms numeric default null,
  p_provider_id text default null,
  p_metro_slug text default null,
  p_success boolean default true,
  p_details jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_metric text := lower(btrim(coalesce(p_metric, '')));
  v_provider text := nullif(btrim(coalesce(p_provider_id, '')), '');
  v_metro text := nullif(btrim(coalesce(p_metro_slug, '')), '');
  v_details jsonb := coalesce(p_details, '{}'::jsonb);
  v_id uuid;
begin
  if auth.uid() is not null and not public.account_is_active(auth.uid()) then
    raise exception 'An active account is required' using errcode = '42501';
  end if;
  if v_metric not in ('geocoding_request', 'geocoding_failure', 'geocoding_cache_hit', 'search_duration_ms') then
    raise exception 'Unsupported geographic metric' using errcode = '22023';
  end if;
  if jsonb_typeof(v_details) <> 'object' or octet_length(v_details::text) > 4096 then
    raise exception 'Metric details must be a small JSON object' using errcode = '22023';
  end if;
  if v_metro is not null and not exists (select 1 from public.metros where slug = v_metro) then
    raise exception 'Unknown metro in geographic metric' using errcode = '22023';
  end if;
  if v_metric = 'search_duration_ms' then
    if p_duration_ms is null or p_duration_ms < 0 or p_duration_ms > 60000 then
      raise exception 'Search duration must be between 0 and 60000 milliseconds' using errcode = '22023';
    end if;
  elsif v_metric in ('geocoding_request', 'geocoding_failure') and v_provider is null then
    raise exception 'A provider id is required for geocoding metrics' using errcode = '22023';
  end if;

  insert into public.geographic_operation_metrics
    (metric, provider_id, metro_slug, duration_ms, success, details)
  values (v_metric, v_provider, v_metro, p_duration_ms, coalesce(p_success, true), v_details)
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.record_geographic_operation_metric(text, numeric, text, text, boolean, jsonb)
  from public, anon;
grant execute on function public.record_geographic_operation_metric(text, numeric, text, text, boolean, jsonb)
  to authenticated, service_role;

-- Controlled rollout ---------------------------------------------------------

create table if not exists public.geographic_rollout_controls (
  feature_key text primary key check (feature_key ~ '^[a-z][a-z0-9_]{1,63}$'),
  stage       text not null default 'off' check (stage in ('off', 'metros', 'percentage', 'full')),
  metro_slugs text[] not null default '{}'::text[],
  percentage  integer not null default 0 check (percentage between 0 and 100),
  reason      text,
  updated_by  uuid references auth.users (id) on delete set null,
  updated_at  timestamptz not null default now(),
  check (array_position(metro_slugs, null::text) is null)
);

comment on table public.geographic_rollout_controls is
  'Admin-controlled geographic feature rollout by metro allowlist and deterministic metro percentage.';

alter table public.geographic_rollout_controls enable row level security;
create policy geographic_rollout_controls_admin_read on public.geographic_rollout_controls
  for select to authenticated using (public.is_platform_admin());
revoke all on table public.geographic_rollout_controls from anon, authenticated;
grant select on table public.geographic_rollout_controls to authenticated;
grant all on table public.geographic_rollout_controls to service_role;

create or replace function public.geographic_feature_enabled(
  p_feature text,
  p_metro_slug text default null
)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_feature text := lower(btrim(coalesce(p_feature, '')));
  v_metro text := nullif(btrim(coalesce(p_metro_slug, '')), '');
  r public.geographic_rollout_controls%rowtype;
begin
  select * into r from public.geographic_rollout_controls where feature_key = v_feature;
  if not found or r.stage = 'off' then return false; end if;
  if r.stage = 'full' then return true; end if;
  if v_metro is null then return false; end if;
  if v_metro = any (r.metro_slugs) then return true; end if;
  if r.stage = 'metros' then return false; end if;
  -- Deterministic by feature and metro: no per-person identity is stored or
  -- needed for geographic rollout.
  return mod(abs(hashtext(v_feature || ':' || v_metro)::bigint), 100) < r.percentage;
end $$;

revoke all on function public.geographic_feature_enabled(text, text) from public;
grant execute on function public.geographic_feature_enabled(text, text) to anon, authenticated, service_role;

create or replace function public.admin_set_geographic_rollout(
  p_feature text,
  p_stage text,
  p_metro_slugs text[] default '{}'::text[],
  p_percentage integer default 0,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_feature text := lower(btrim(coalesce(p_feature, '')));
  v_stage text := lower(btrim(coalesce(p_stage, '')));
  v_slugs text[];
  v_pct integer := coalesce(p_percentage, 0);
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_bad text;
begin
  if not public.is_platform_admin() or v_actor is null or not public.account_is_active(v_actor) then
    raise exception 'Administrator role required' using errcode = '42501';
  end if;
  if v_feature !~ '^[a-z][a-z0-9_]{1,63}$' then
    raise exception 'Feature key must be lowercase letters, digits and underscores' using errcode = '22023';
  end if;
  if v_stage not in ('off', 'metros', 'percentage', 'full') then
    raise exception 'Rollout stage must be off, metros, percentage or full' using errcode = '22023';
  end if;
  if v_reason is null then
    raise exception 'A reason is required for a rollout change' using errcode = '22023';
  end if;

  select array_agg(distinct s order by s) into v_slugs
  from (
    select btrim(x) as s from unnest(coalesce(p_metro_slugs, '{}'::text[])) as x
    where nullif(btrim(x), '') is not null
  ) cleaned;

  select s into v_bad
  from unnest(coalesce(v_slugs, '{}'::text[])) as s
  where not exists (select 1 from public.metros m where m.slug = s and m.status <> 'archived')
  limit 1;
  if v_bad is not null then
    raise exception 'Unknown or archived metro in rollout: %', v_bad using errcode = '22023';
  end if;

  if v_stage = 'metros' and coalesce(cardinality(v_slugs), 0) = 0 then
    raise exception 'A metro allowlist is required for stage metros' using errcode = '22023';
  end if;
  if v_stage = 'percentage' and (v_pct < 1 or v_pct > 99) then
    raise exception 'Percentage stage requires 1 to 99' using errcode = '22023';
  end if;

  if v_stage in ('off', 'full') then
    v_slugs := '{}'::text[];
    v_pct := 0;
  elsif v_stage = 'metros' then
    v_pct := 0;
  end if;

  insert into public.geographic_rollout_controls
    (feature_key, stage, metro_slugs, percentage, reason, updated_by, updated_at)
  values (v_feature, v_stage, coalesce(v_slugs, '{}'::text[]), v_pct, v_reason, v_actor, now())
  on conflict (feature_key) do update set
    stage = excluded.stage,
    metro_slugs = excluded.metro_slugs,
    percentage = excluded.percentage,
    reason = excluded.reason,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at;

  insert into public.audit_logs (actor_id, action, entity_type, metadata, reason)
  values (v_actor, 'geography.rollout_updated', 'metro',
          jsonb_build_object('feature', v_feature, 'stage', v_stage,
                             'metro_slugs', coalesce(v_slugs, '{}'::text[]),
                             'percentage', v_pct), v_reason);

  return jsonb_build_object('feature', v_feature, 'stage', v_stage,
                            'metroSlugs', coalesce(v_slugs, '{}'::text[]),
                            'percentage', v_pct, 'reason', v_reason);
end $$;

revoke all on function public.admin_set_geographic_rollout(text, text, text[], integer, text)
  from public, anon;
grant execute on function public.admin_set_geographic_rollout(text, text, text[], integer, text)
  to authenticated;

-- Operations snapshot --------------------------------------------------------

create or replace function public.geographic_operations_snapshot_internal(p_days integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_days integer := coalesce(p_days, 7);
  v_since timestamptz;
  v_new_cities jsonb;
  v_new_city_count integer;
  v_assignment jsonb;
  v_total bigint;
  v_resolved bigint;
  v_unresolved bigint;
  v_open_by_severity jsonb;
  v_open_total bigint;
  v_critical_open bigint;
  v_high_open bigint;
  v_last_integrity_run timestamptz;
  v_geo_requests bigint;
  v_geo_failures bigint;
  v_geo_cache_hits bigint;
  v_provider_usage jsonb;
  v_search_samples bigint;
  v_search_avg numeric;
  v_search_p95 numeric;
  v_search_slow bigint;
  v_alerts jsonb := '[]'::jsonb;
  v_unresolved_rate numeric;
begin
  if v_days < 1 or v_days > 90 then
    raise exception 'Window days must be between 1 and 90' using errcode = '22023';
  end if;
  v_since := now() - make_interval(days => v_days);

  select count(*), coalesce(jsonb_agg(jsonb_build_object(
    'slug', m.slug, 'name', m.name, 'stateRegion', m.state_region,
    'countryCode', m.country_code, 'createdAt', m.created_at
  ) order by m.created_at desc), '[]'::jsonb)
  into v_new_city_count, v_new_cities
  from (
    select * from public.metros m where m.created_at >= v_since order by m.created_at desc limit 50
  ) m;

  with assignment as (
    select 'school' as kind, count(*) as total,
           count(*) filter (where metro_slug is not null) as resolved,
           count(*) filter (where metro_slug is null) as unresolved
    from public.schools
    where status <> 'archived' and nullif(btrim(coalesce(city, '')), '') is not null
    union all
    select 'venue', count(*), count(*) filter (where metro_slug is not null),
           count(*) filter (where metro_slug is null)
    from public.venues
    where status <> 'archived' and nullif(btrim(coalesce(city, '')), '') is not null
    union all
    select 'artist', count(*), count(*) filter (where metro_slug is not null),
           count(*) filter (where metro_slug is null)
    from public.artists
    where status <> 'archived' and nullif(btrim(coalesce(city, '')), '') is not null
    union all
    select 'instructor', count(*),
           count(*) filter (where exists (select 1 from public.metros m where m.slug = i.city)),
           count(*) filter (where not exists (select 1 from public.metros m where m.slug = i.city))
    from public.instructors i
    where status <> 'archived' and nullif(btrim(coalesce(i.city, '')), '') is not null
    union all
    select 'organizer', count(*),
           count(*) filter (where exists (select 1 from public.metros m where m.slug = o.primary_city)),
           count(*) filter (where not exists (select 1 from public.metros m where m.slug = o.primary_city))
    from public.organizers o
    where status <> 'archived' and nullif(btrim(coalesce(o.primary_city, '')), '') is not null
  ),
  totals as (
    select coalesce(sum(total), 0)::bigint as total,
           coalesce(sum(resolved), 0)::bigint as resolved,
           coalesce(sum(unresolved), 0)::bigint as unresolved
    from assignment
  )
  select
    coalesce(jsonb_agg(jsonb_build_object(
      'kind', a.kind, 'total', a.total, 'resolved', a.resolved, 'unresolved', a.unresolved,
      'successRate', case when a.total = 0 then null else round(a.resolved::numeric / a.total, 4) end,
      'unresolvedRate', case when a.total = 0 then null else round(a.unresolved::numeric / a.total, 4) end
    ) order by a.kind), '[]'::jsonb),
    t.total, t.resolved, t.unresolved
  into v_assignment, v_total, v_resolved, v_unresolved
  from assignment a cross join totals t
  group by t.total, t.resolved, t.unresolved;
  v_unresolved_rate := case when v_total = 0 then null else round(v_unresolved::numeric / v_total, 4) end;

  select jsonb_build_object(
      'critical', count(*) filter (where severity = 'critical'),
      'high', count(*) filter (where severity = 'high'),
      'medium', count(*) filter (where severity = 'medium'),
      'low', count(*) filter (where severity = 'low')
    ),
    count(*),
    count(*) filter (where severity = 'critical'),
    count(*) filter (where severity = 'high')
  into v_open_by_severity, v_open_total, v_critical_open, v_high_open
  from public.geographic_integrity_findings
  where resolved_at is null;

  select max(created_at) into v_last_integrity_run
  from public.audit_logs
  where action = 'geography.integrity_run';

  select count(*) filter (where metric in ('geocoding_request', 'geocoding_failure')),
         count(*) filter (where metric in ('geocoding_request', 'geocoding_failure') and success = false),
         count(*) filter (where metric = 'geocoding_cache_hit')
  into v_geo_requests, v_geo_failures, v_geo_cache_hits
  from public.geographic_operation_metrics
  where metric in ('geocoding_request', 'geocoding_failure', 'geocoding_cache_hit')
    and recorded_at >= v_since;

  select coalesce(jsonb_object_agg(provider_id, jsonb_build_object(
    'requests', n, 'errors', e, 'lastRequestAt', last_req
  )), '{}'::jsonb)
  into v_provider_usage
  from (
    select provider_id, count(*) as n,
           count(*) filter (where success = false) as e,
           max(recorded_at) as last_req
    from public.geographic_operation_metrics
    where metric in ('geocoding_request', 'geocoding_failure')
      and provider_id is not null and recorded_at >= v_since
    group by provider_id
  ) usage;

  select count(*), round(avg(duration_ms), 2),
         round((percentile_cont(0.95) within group (order by duration_ms))::numeric, 2),
         count(*) filter (where duration_ms > 1500)
  into v_search_samples, v_search_avg, v_search_p95, v_search_slow
  from public.geographic_operation_metrics
  where metric = 'search_duration_ms' and recorded_at >= v_since;

  if v_critical_open > 0 then
    v_alerts := v_alerts || jsonb_build_array(jsonb_build_object(
      'code', 'integrity_critical', 'severity', 'critical',
      'message', format('%s critical geographic integrity finding(s) open', v_critical_open)));
  end if;
  if v_high_open > 0 then
    v_alerts := v_alerts || jsonb_build_array(jsonb_build_object(
      'code', 'integrity_high', 'severity', 'high',
      'message', format('%s high geographic integrity finding(s) open', v_high_open)));
  end if;
  if v_last_integrity_run is null or v_last_integrity_run < now() - interval '36 hours' then
    v_alerts := v_alerts || jsonb_build_array(jsonb_build_object(
      'code', 'integrity_check_overdue', 'severity', 'high',
      'message', 'The scheduled geographic integrity check has not run in the last 36 hours'));
  end if;
  if v_total >= 5 and v_unresolved_rate >= 0.25 then
    v_alerts := v_alerts || jsonb_build_array(jsonb_build_object(
      'code', 'assignment_unresolved_high', 'severity', 'high',
      'message', format('%s of %s located records have no metro assignment', v_unresolved, v_total)));
  end if;
  if v_geo_requests >= 4 and v_geo_failures >= 3
     and v_geo_failures::numeric / v_geo_requests >= 0.25 then
    v_alerts := v_alerts || jsonb_build_array(jsonb_build_object(
      'code', 'geocoding_failure_rate', 'severity', 'high',
      'message', format('%s of %s geocoding provider requests failed', v_geo_failures, v_geo_requests)));
  end if;
  if v_search_samples >= 5 and v_search_p95 >= 1500 then
    v_alerts := v_alerts || jsonb_build_array(jsonb_build_object(
      'code', 'search_slow', 'severity', 'medium',
      'message', format('Geographic search p95 is %s ms across %s samples', v_search_p95, v_search_samples)));
  end if;

  return jsonb_build_object(
    'windowDays', v_days,
    'generatedAt', now(),
    'newCities', jsonb_build_object('count', v_new_city_count, 'cities', v_new_cities),
    'assignment', jsonb_build_object(
      'byKind', v_assignment,
      'total', v_total, 'resolved', v_resolved, 'unresolved', v_unresolved,
      'successRate', case when v_total = 0 then null else round(v_resolved::numeric / v_total, 4) end,
      'unresolvedRate', v_unresolved_rate),
    'integrity', jsonb_build_object(
      'open', v_open_total, 'bySeverity', v_open_by_severity,
      'lastRunAt', v_last_integrity_run),
    'geocoding', jsonb_build_object(
      'requests', v_geo_requests,
      'errors', v_geo_failures,
      'cacheHits', v_geo_cache_hits,
      'errorRate', case when v_geo_requests = 0 then null
                        else round(v_geo_failures::numeric / v_geo_requests, 4) end,
      'providers', v_provider_usage),
    'search', jsonb_build_object(
      'samples', v_search_samples,
      'averageMs', v_search_avg,
      'p95Ms', v_search_p95,
      'slowSamples', v_search_slow),
    'alerts', v_alerts
  );
end $$;

revoke all on function public.geographic_operations_snapshot_internal(integer)
  from public, anon, authenticated;

create or replace function public.admin_geographic_operations_snapshot(p_days integer default 7)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_platform_admin() or auth.uid() is null or not public.account_is_active(auth.uid()) then
    raise exception 'Administrator role required' using errcode = '42501';
  end if;
  return public.geographic_operations_snapshot_internal(p_days);
end $$;

revoke all on function public.admin_geographic_operations_snapshot(integer) from public, anon;
grant execute on function public.admin_geographic_operations_snapshot(integer) to authenticated;

create or replace function public.run_geographic_operations_check(p_days integer default 7)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_snapshot jsonb;
begin
  v_snapshot := public.geographic_operations_snapshot_internal(p_days);
  insert into public.audit_logs (actor_id, action, entity_type, metadata)
  values (null, 'geography.operations_check', 'metro',
          jsonb_build_object(
            'window_days', v_snapshot -> 'windowDays',
            'new_cities', v_snapshot -> 'newCities' -> 'count',
            'unresolved', v_snapshot -> 'assignment' -> 'unresolved',
            'open_findings', v_snapshot -> 'integrity' -> 'open',
            'alert_count', jsonb_array_length(coalesce(v_snapshot -> 'alerts', '[]'::jsonb)),
            'alerts', v_snapshot -> 'alerts'));
  return v_snapshot;
end $$;

revoke all on function public.run_geographic_operations_check(integer) from public, anon, authenticated;
grant execute on function public.run_geographic_operations_check(integer) to service_role;

notify pgrst, 'reload schema';
commit;
