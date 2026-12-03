---
title: "entity_workspace DJ, instructor and venue branches restored by 20261203020000; K109 guards every kind"
author: R8S
date: 2026-12-03
branch: main
cost: { minutes: 8, tokens: 254434 }
id: l-402c5b1b
scope: repo
status: active
replaces: l-e8dfe0f7
src: agent
touches:
  - scripts/artist-rsvp-acceptance/verify.mjs
  - supabase/migrations/20261203020000_entity_workspace_restore_branches.sql
---

## Decided
`supabase/migrations/20261203020000_entity_workspace_restore_branches.sql` re-patches the live `entity_workspace` in place with `pg_temp.dj_patch` (DJ branch, instructor `specialties` with an `elsif`, venue `description`/`image_url`). Case K109 in `scripts/artist-rsvp-acceptance/verify.mjs` asserts a non-null entity for dj, instructor, venue and school. Row 62 still stays `todo`: poster invite and accept/decline were not driven in the browser.

## Tried and ruled out
Trusting the replay alone: K50-K54 and K106-K108 never called `entity_workspace` for a DJ. To find what a rewrite dropped, dump `pg_get_functiondef` after the replay up to the previous migration and after the full replay, then diff.

## Watch out
`EventJoinRequests.tsx` still labels an approved-then-removed request "On the lineup" with a Remove credit button, because the status comes from the old request row, not the credit. `verify.mjs` carries other people's uncommitted edits; commit only your hunks.
