---
title: Event editors are explicit poster grants checked inside member_update_event
author: R8S
date: 2026-12-02
branch: main
id: l-648cf405
scope: repo
status: active
src: agent
touches:
  - ".github/workflows/azure-static-web-apps-lemon-stone-01afe980f.yml"
  - README.md
  - scripts/artist-rsvp-acceptance/verify.mjs
  - scripts/import-ics.mjs
  - src/features/entities/components/EntityDirectorySearch.tsx
  - src/pages/BulkFlyerImportPage.css
  - src/pages/BulkFlyerImportPage.test.tsx
  - src/pages/BulkFlyerImportPage.tsx
  - src/pages/UserEventEditPage.css
  - src/pages/UserEventEditPage.test.tsx
---

## Decided
- Edit delegation is a row in `event_editors` (event, member), written only by poster-only RPCs `event_editor_grant` (by username) and `event_editor_revoke`. It is not a lineup credit and is never public.
- `member_update_event` accepts the poster or a current editor, reading the grant after `select ... for update` on the event, so a revocation fails the next save even if the editor's form was opened earlier.
- Editors load their events through `member_shared_events()`, which returns an allowlist of form columns, never the poster's submitter contact, acknowledgement or request id.
- Editors cannot grant, revoke or list editors; a revoked editor, a stranger and a missing event all get "Event not found" (P0002). The client maps that to a revoked-access message only for shared events.

## Watch out
- Grants exist only for member-posted events (`events.posted_by`); legacy organizer and artist events keep their own management, and artist RSVP rosters stay owner-only.
- `member_shared_events` uses `auth.uid()` without `member_event_require_poster` so unconfirmed members get [] instead of an error on every profile load.

In the code: `supabase/migrations/20261202010000_event_editors.sql`, `src/features/host/components/EventEditorsPanel.tsx`, `src/pages/UserEventEditPage.tsx`, case K52 in `scripts/artist-rsvp-acceptance/verify.mjs`.
