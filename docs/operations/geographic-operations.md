# Geographic operations and rollout

Operational runbook for geographic monitoring, alerting, controlled rollout and
recovery. The SQL migration `supabase/migrations/20261215002200_geographic_operations_governance.sql`
adds these controls without changing public projections, ownership or moderation.

## Signals

| Signal | Source | Read through |
| --- | --- | --- |
| New city creation | `metros.created_at` in the selected window | `newCities` in the snapshot |
| Metro assignment success and unresolved rates | Active schools, venues, artists, instructors and organizers with a recorded city | `assignment.byKind`, `assignment.successRate`, `assignment.unresolvedRate` |
| Integrity findings | `geographic_integrity_findings` from `run_geographic_integrity_check()` | `integrity.open`, `integrity.bySeverity`, `integrity.lastRunAt` |
| Geocoding provider use and errors | `geographic_operation_metrics` rows written by `record_geographic_operation_metric()` with `metric = 'geocoding_request'` | `geocoding.requests`, `geocoding.errors`, `geocoding.providers` |
| Geocoding cache hits | Same table with `metric = 'geocoding_cache_hit'` | `geocoding.cacheHits` |
| Geographic search performance | Same table with `metric = 'search_duration_ms'` and `duration_ms` | `search.samples`, `search.averageMs`, `search.p95Ms`, `search.slowSamples` |

`record_geographic_operation_metric()` accepts only the four metric names above and
rejects unknown metros, invalid durations or non-object details. Anonymous callers
cannot write samples. The table is admin-read only.

## Snapshots and alerts

Administrators call:

```sql
select public.admin_geographic_operations_snapshot(7);
```

A scheduler or service-role job calls:

```sql
select public.run_geographic_operations_check(7);
```

The service check returns the same JSON snapshot and writes an `audit_logs` row with
action `geography.operations_check`. The migration does not enable a scheduler; deploy
configuration must call both `run_geographic_integrity_check()` and
`run_geographic_operations_check(7)` on a schedule. No candidate alert is sent
externally by the database.

Alerts are returned in `alerts` with a stable `code` and `severity`:

| Code | Severity | Condition |
| --- | --- | --- |
| `integrity_critical` | critical | One or more open critical integrity findings |
| `integrity_high` | high | One or more open high integrity findings |
| `integrity_check_overdue` | high | No `geography.integrity_run` audit row, or the latest is older than 36 hours |
| `assignment_unresolved_high` | high | At least 5 located records and unresolved rate of 25% or more |
| `geocoding_failure_rate` | high | At least 4 provider requests, at least 3 failures, and failure rate of 25% or more |
| `search_slow` | medium | At least 5 search samples and p95 of 1500 ms or more |

When no samples exist, rates and latencies are `null`, never zero. Baselines and
thresholds are operational defaults; change them with an owner decision and a new
migration rather than editing alert rows.

## Controlled rollout

`public.geographic_rollout_controls` is admin-readable and changed only through
`admin_set_geographic_rollout(feature_key, stage, metro_slugs, percentage, reason)`.
Every change requires a reason and is recorded in `audit_logs` as
`geography.rollout_updated`.

Stages:

- `off`: disabled everywhere.
- `metros`: enabled only for listed non-archived metro slugs.
- `percentage`: enabled for listed metros plus a deterministic feature-and-metro hash
  bucket below `percentage` (1-99). No person-level identity or assignment is stored.
- `full`: enabled for every metro.

The caller checks `public.geographic_feature_enabled(feature_key, metro_slug)`; unknown
features and missing metro slugs return `false`. Example change:

```sql
select public.admin_set_geographic_rollout(
  'geo_search_v2', 'metros', array['boston'], 0, 'Boston pilot'
);
```

Move to `percentage` for wider sampling, then `full`; roll back at any time with
`stage = 'off'`.

## Rollback and recovery

- **Feature rollback:** call `admin_set_geographic_rollout` with `stage = 'off'` and a
  reason. The evaluator returns `false` immediately; no deploy is needed.
- **Integrity alert rollback:** fix the reported record, rerun
  `run_geographic_integrity_check()`, and rerun the operations check. Findings are
  resolved with a new run row, not deleted.
- **Data corrections:** use `admin_metro_merge`, `admin_metro_rename` or
  `admin_metro_split` with `p_dry_run => true` first, then apply with a reason. The
  reverse operation and previous/new values remain in `geographic_change_log` and
  `audit_logs`. Do not delete a metro or rewrite entity ids manually.
- **Scheduler rollback:** remove the scheduled calls to
  `run_geographic_integrity_check()` and `run_geographic_operations_check(7)`; the
  functions only read and audit, so stopping them does not affect the site. Run them
  manually through the service role to close the gap.
- **Schema rollback:** the metrics and rollout tables are additive. If they must be
  removed, first drop the public `record_geographic_operation_metric`,
  `admin_geographic_operations_snapshot`, `run_geographic_operations_check`,
  `geographic_feature_enabled` and `admin_set_geographic_rollout` functions, then the
  two tables. Keep `audit_logs` and `geographic_integrity_findings` history.
- **Recovery:** for corrupted or missing geographic rows, restore from the normal
  database backup, then use the admin correction RPCs and rerun integrity and
  operations checks. Never apply automatic corrections from findings.

## Limits

The recording RPC is ready but automatic calls from search and geocoding runtime
paths are not wired yet; until instrumentation calls it, provider and search sections
show empty samples as `null`/zero counts. Alert delivery, scheduler activation and
production verification are deployment/owner steps outside this migration. No
individual visitor tracking, provider secrets, production writes or external
distribution are part of this runbook.
