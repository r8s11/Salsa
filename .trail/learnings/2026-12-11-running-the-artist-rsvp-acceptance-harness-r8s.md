---
title: Running the artist RSVP acceptance harness on parrot through docker shims
author: R8S
date: 2026-12-11
branch: main
id: l-8688aedb
scope: repo
status: active
src: agent
touches:
  - Findings.md
  - README.md
  - scripts/check-plan.mjs
  - scripts/check-plan.test.mjs
  - scripts/plan-assign.mjs
  - scripts/plan-claim.mjs
  - scripts/plan-claim.test.mjs
  - scripts/plan-review.mjs
  - scripts/plan-review.test.mjs
  - supabase/migrations/20261210070000_instructor_discovery_extensions.sql
---

## Decided
Parrot has Docker (postgres:17, postgrest v16.1 images) but no host initdb/pg_ctl/psql/postgrest and no deno, so verify.mjs cannot run there as-is. It works through shims in /tmp/salsa-k133/bin that exec those tools inside containers: --user "$(id -u):$(id -g)" plus a bind-mounted /etc/passwd (initdb needs a passwd entry for the uid), /tmp bind-mounted at the same path so absolute PGDATA and postgrest config paths resolve, --network host, and --entrypoint overrides (initdb, postgres, psql, postgrest) because the images have no useful ENTRYPOINT. psql must go through `docker exec -i salsa-k133-pg psql`; a container per call made a full replay take 9 minutes instead of under 2.

## Watch out
The postgrest image has no ENTRYPOINT, so `docker run image <config>` tries to exec the config file. Pass --entrypoint postgrest.
initdb refuses to run as root and also fails as an unknown uid, hence the passwd mount rather than --user postgres.
`node scripts/artist-rsvp-acceptance/verify.mjs --case K999 --serve` does NOT reject an unknown case: --serve skips the case check, so it starts a full harness. Do not use it as a usage test.
