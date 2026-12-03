---
title: "Session 60 migration re-created entity_workspace without its DJ branch, so DJ workspaces crash"
author: R8S
date: 2026-12-03
branch: main
cost: { minutes: 14, tokens: 336032 }
id: l-e8dfe0f7
scope: repo
status: active
src: agent
touches:
  - docs/plans/phases-through-100.md
  - PRODUCT.md
  - docs/operations/events-and-geography.md
  - docs/user-guides/README.md
  - docs/user-guides/artists.md
  - docs/user-guides/dancers.md
  - docs/user-guides/djs.md
  - docs/user-guides/improvements.md
  - docs/user-guides/listing-access.md
  - docs/user-guides/schools.md
---

## Decided
Session 62 browser acceptance is blocked and row 62 stays `todo` until `entity_workspace` is re-patched for the DJ and instructor branches (use `pg_temp.dj_patch`, never a plain `create or replace`).

## Tried and ruled out
Trusting the SQL replay: `verify.mjs` K50-K54, K106-K108 all passed because none calls `entity_workspace` for a DJ.

## Watch out
`supabase/migrations/20261202100000_school_class_series.sql` re-creates `public.entity_workspace` from the original `20261008000000` body (school, venue, instructor `else`). A DJ owner then gets `"entity": null` and `WorkspaceFrame.tsx:125` throws "Page unavailable". Instructor and artist fields from later patches may be lost too. Any session that replaces a live RPC must patch it in place and add a K-case asserting the non-null result for every kind.
