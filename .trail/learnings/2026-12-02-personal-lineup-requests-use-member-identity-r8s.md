---
title: Personal lineup requests use member identity instead of display name
author: R8S
date: 2026-12-02
branch: main
id: l-0c1434fd
scope: repo
status: active
src: agent
touches:
  - ".github/workflows/azure-static-web-apps-lemon-stone-01afe980f.yml"
  - Findings.md
  - README.md
  - scripts/artist-rsvp-acceptance/verify.mjs
  - scripts/import-ics.mjs
  - src/features/entities/components/EntityDirectorySearch.tsx
  - src/features/events/api/eventCreditsRepo.ts
  - src/features/events/components/event-modal/EventModal.test.tsx
  - src/features/workspaces/pages/EntityWorkspaceRequestsPage.tsx
  - src/pages/BulkFlyerImportPage.css
---

## Decided
- In `supabase/migrations/20261202030000_event_join_requests.sql`, personal credit uniqueness uses `personal_requester_id`, not display name. Different members can share a name, so name-based deduplication silently merges people.
- Reuse `event_credit_request_decide` when a poster invites a listing with a pending self-request. That keeps the removal timestamp check in both approval paths.

## Watch out
- A self-request after removal is consent, but an older pending request must not undo a later removal. K54 in `scripts/artist-rsvp-acceptance/verify.mjs` exercises both cases and concurrent approvals.
