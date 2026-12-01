---
title: DJ profile extras extend the existing djs listing and patch live RPCs in place
author: R8S
date: 2026-12-01
branch: main
id: l-00a4eb27
scope: repo
status: active
src: agent
touches:
  - ".opencode/opencode.json"
  - ".opencode/plugins/graphify.js"
  - Findings.md
  - design/components/README.md
  - docs/user-guides/djs.md
  - index.html
  - package-lock.json
  - package.json
  - src/app/App.tsx
  - src/components/desk/Desk.tsx
---

## Decided
- DJ profile Phase 1 adds columns to `djs` and a `dj_top_friends` table instead of a parallel profile system: DJs stay listings managed through entity_members, not user profiles.
- Live functions (`public_entity_detail`, `entity_workspace`, `entity_profile_save`) are patched with pg_get_functiondef + exactly-one-occurrence replace, like the earlier music_url migration, so production ACLs and other kinds' branches stay as deployed.
- `music_url` is kept and mirrored to `music_links[1]` by a trigger so the already-deployed single-link frontend keeps working between migration and frontend deploy; clearing music_url promotes the next link.
- Members enter a Top 7 by exact username only; search never lists members, matching public_member_profile's "not a list or search" rule.
- Bookings were deferred by the owner; no booking email field.

## Tried and ruled out
- Bandcamp embeds: the player needs a numeric album id that page URLs do not carry, so Bandcamp links open externally.

## Watch out
- YouTube embeds show "This video is unavailable" in omp's headless WebKit even without the iframe sandbox; it is the headless environment, not the sandbox. Verify YouTube in a real browser.

In the code: supabase/migrations/20261201000000_dj_profile_phase1.sql, supabase/tests/dj_profile_phase1.sql, src/features/entities/featuredMusic.ts, src/features/entities/components/DjMusicPlayer.tsx, src/features/workspaces/components/DjTopSevenEditor.tsx
