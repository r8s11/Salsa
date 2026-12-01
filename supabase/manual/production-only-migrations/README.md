# Production-only migration history

Migrations that were applied to production (project `tlajzziavbnfomhfwofw`) from the dashboard or SQL editor under versions that have no file in `supabase/migrations/`.
Their rows were removed from `supabase_migrations.schema_migrations` on 2026-12-01 so `supabase db push` can compare history again.
Each file holds the statements exactly as production recorded them; the schema they changed is still in production.

These files are not migrations: never move them into `supabase/migrations/`. To restore a history row, insert its version, name and statements back into `supabase_migrations.schema_migrations`.

| Version | Name | Repo equivalent |
| --- | --- | --- |
| `20260715153444` | `add_event_module_fields` | `20260714000000_add_event_module_fields` |
| `20260914014737` | `function_search_path_hardening` | none |
| `20260914014819` | `rpc_execute_hardening` | none |
| `20260914014850` | `add_public_data_projections` | none |
| `20260914014904` | `storage_policy_hardening` | none |
| `20260914014916` | `anon_table_grant_hardening` | none |
| `20260914014927` | `service_only_rpc_hardening` | none |
| `20260914015104` | `rpc_execute_hardening` | none |
| `20261005000240` | `event_series_draft_occurrences` | none |
| `20261005004148` | `event_entity_materialization` | none |
| `20261005004325` | `event_entity_materialization_private_core` | none |
| `20261006003733` | `fix_public_entity_series_logo_column` | none |
| `20261007004951` | `school_instructor_entity_relationship` | none |
| `20261007010532` | `fix_admin_entity_directory_series_logo_reference` | none |
| `20261019174222` | `fix_save_event_with_entities_timezone` | none |
| `20261022160934` | `miami_discovery_entity_city_aliases` | none |
| `20261028161359` | `public_schools_instructors_discovery` | `20261028120000_public_schools_instructors_discovery` |
| `20261028161430` | `public_entity_directory_use_safe_views` | `20261028120100_public_entity_directory_use_safe_views` |
| `20261028210057` | `event_neighborhood_drift_safe` | `20261028120200_event_neighborhoods` |
