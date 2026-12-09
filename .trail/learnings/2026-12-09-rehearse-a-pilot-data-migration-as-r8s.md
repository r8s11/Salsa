---
title: "Rehearse a pilot data migration as a read-only diff, not a writer"
author: R8S
date: 2026-12-09
branch: main
id: l-37515abe
scope: repo
status: active
src: agent
touches:
  - calendar-redesign-mobile-v3.webp
  - calendar-redesign-mobile.webp
  - calendar-redesign-v2.webp
  - calendar-redesign-v3.webp
  - calendar-redesign.webp
  - docs/plans/phases-through-100.md
---

## Decided

- Session 135 rehearses Roosevelt's in-place pilot mapping as a read-only projection, `instructor_pilot_mapping(uuid, slug)` (stable, `service_role` only), not a data migration and not a new write RPC. It returns `status` (`ready`/`unchanged`/`conflict`/`refused`), the literal owner mapping, `changes` with ready payloads, `conflicts` with both stored and desired text, `current` rows a writer must merge, and `preserved` fields. It refuses unless exactly one active listing matches the audited UUID and slug.
- The live run applies `changes` through the existing account-scoped saves (`instructor_profile_basics_save`, `_selections_save`, `_training_save`, `instructor_offer_save`), so no new privileged writer exists and production stays untouched.
- Groups that replace their whole list (basics, selections, training) must be merged from `current` plus `changes`. Applying only `changes` clears the other prose fields, replaces the style set and drops training entries.
- The taxonomy has `salsa` and `bachata` only. Salsa On1, Salsa On2 and Dominican bachata stay in the biography and are reported under `not_stored.style_substyles`; an exact dancing or teaching year is a conflict, never an overwrite.

## Tried and ruled out

- Adding a migration or RPC that UPDATEs the pilot row: cannot be authorized separately from the rehearsal, and a dev fixture proves nothing about production equivalence.
- Replaying the test's own fixed payloads: re-running duplicates offers and drops list groups, so the second diff never reaches `unchanged`.
- Patching the existing save RPCs to accept biography prose: unnecessary once the diff reports current values for the merge.

## Watch out

- `instructor_profile_training_save` takes `p_entries`, not `p_payload`; the wrong name fails with PGRST202 from the schema cache.
- In `checks-advanced.mjs`, a helper that runs SQL returns the query output. Keep a separate SQL-text builder (`snapshotSql`) when embedding the snapshot in a `begin; ... rollback;` rehearsal, or the JSON output gets interpolated as SQL.
- `to_jsonb(levels)` is `[]` for an empty array but the whole profile object is `null` when no `instructor_profiles` row exists. Seed the empty profile row or the undo snapshot never matches the pre-apply one.
- Assert idempotence on `changes: []` rather than the status word: a row with an unresolved conflict still reports `conflict` after a correct apply, because that text is the owner decision and not a failed rehearsal.
