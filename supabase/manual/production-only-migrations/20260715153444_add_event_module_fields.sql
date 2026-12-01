-- Production-only history row 20260715153444 (add_event_module_fields), removed from schema_migrations on 2026-12-01.
-- Repo equivalent: supabase/migrations/20260714000000_add_event_module_fields.sql
-- Statements as recorded by production (1). Archive only: do not run.

-- Event module redesign: host, recurrence, gallery (all nullable; UI is
-- conditional on presence, so this is safe to apply before or after deploy).
alter table events
  add column if not exists host text,
  add column if not exists recurrence text,
  add column if not exists gallery text[];
