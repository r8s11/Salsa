---
title: DJ profile save failed on a column only instructors have
author: R8S
date: 2026-12-05
branch: main
id: l-0007c94e
scope: repo
status: active
src: agent
touches:
  - ".github/agents/marketing-aeo-foundations.md"
  - ".github/agents/marketing-content-creator.md"
  - ".github/copilot-instructions.md"
  - ".opencode/agents/marketing-aeo-foundations.md"
  - ".opencode/agents/marketing-carousel-growth-engine.md"
  - ".opencode/agents/marketing-content-creator.md"
  - ".opencode/agents/marketing-developer-community-builder.md"
  - ".opencode/agents/marketing-growth-hacker.md"
  - ".opencode/agents/marketing-instagram-curator.md"
  - ".opencode/agents/marketing-seo-specialist.md"
---

## Decided
- Fixed in migration 20261205180000_entity_profile_save_dj_image_position.sql: strip the second `image_position = case …` assignment from entity_profile_save, keeping the instructor one.

## Tried and ruled out
- Suspected the local database was stale. It is not: the acceptance harness applies every file in supabase/migrations in name order, so `column "image_position" does not exist` was a real function bug, not a missing migration.
- Applying the missing migrations by hand and restarting the harness: nothing to apply.

## Watch out
- 20261203120000_instructor_image_position.sql string-patches entity_profile_save with pg_temp.patch_fn, which replaces every match. The `image_url = case …` line it targets also exists in the DJ branch, so instructor-only framing leaked into the DJ UPDATE. Any future patch_fn against that function needs a branch-unique anchor.
- DJ photo framing lives in djs.presentation, not a column. Never add image_position/cover_position columns to djs.
- Event lineup credits: `event_credit_require_manager` only accepts events.posted_by or an event_editors row. Approved events with a null posted_by (e.g. the `paid` fixture) have nobody who can approve a credit request.
- A user may not request a credit on a night they posted, so a walkthrough needs the DJ owner and the night's poster to be different fixture users.
- Admin-created listings default to status needs_review, but "Listing created for:" in the listing-request approve form lists only active listings, so a request cannot be approved until staff publish the new listing.
