---
title: Changing a Postgres function signature leaves the old overload and PostgREST cannot choose
author: R8S
date: 2026-12-11
branch: main
id: l-3e260d75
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
---

## Decided
Adding parameters to an existing Postgres function creates a second overload, not a replacement: 20261210070000 introduced the 16-argument public_instructor_search while the 13-argument version stayed. PostgREST then answers PGRST203 ("Could not choose the best candidate function") for any call that omits the new parameters, which is what the directory sends. Every signature change needs an explicit drop of the previous signature; 20261210100000 does it for this function.

## Watch out
A migration replay that only checks "did it apply" will not catch this. The tell is a REST call returning 300/PGRST203 while the SQL function works; count overloads with pg_proc after applying a create-or-replace that changed the argument list.
Applied migrations on the parrot dev database are recorded in supabase_migrations.schema_migrations (version, name, statements); insert the version row after applying, as session 49 established.
