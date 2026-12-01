---
title: "Catch up old migrations from the repo end state, never by replaying their files"
author: R8S
date: 2026-12-01
branch: main
id: l-b644e39e
scope: repo
status: active
src: agent
touches:
  - ".opencode/opencode.json"
  - ".opencode/plugins/graphify.js"
  - deno.lock
  - design/components/README.md
  - index.html
  - package-lock.json
  - package.json
  - src/components/desk/Desk.tsx
---

## Decided
- The 10 repo migrations production lacked (20260830000000-02, 20260902000010, 20260902000013, 20260914000000, 20261012000000, 20261109000300, 20261109130000, 20261121235000) were caught up with targeted SQL built from the repo end state (pg_get_functiondef, constraint and policy defs, column ACLs from a local replay), then recorded in supabase_migrations.schema_migrations in the same transaction. Production history now equals supabase/migrations/.
- Applied: profiles_display_name_nonempty and the reject_display_name_blanking trigger, platform_settings default_* checks, the events source_type policies, column-level UPDATE on events for authenticated (table-wide UPDATE revoked), and the repo definitions of admin_analytics_timeseries, entity_access_event_summary, my_entity_claims and seven helper search_paths.
- Kept production's own equivalents: is_active_organizer_member(target_organizer_id), its own-profile, organizer-read and staff-taxonomy policies, and its stricter anon grants.

## Tried and ruled out
- Replaying the migration files: later migrations redefined their functions (phase6_host_organizer_access defines ~90 objects), so a replay would roll production back.
- Adding taxonomy_terms.usage_count: nothing maintains it; admin_taxonomy_directory and admin_taxonomy_search compute usage live, so the column would always read 0.

## Watch out
- supabase db query reports a JSON null key as present: in plpgsql guards use result->>'key' is not null, not result->'key'.
- Supabase's query gateway returns intermittent 502s; empty output is not empty data.
