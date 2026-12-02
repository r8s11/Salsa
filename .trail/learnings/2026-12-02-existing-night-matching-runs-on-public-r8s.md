---
title: "Existing-night matching runs on public_events in the client, never a new RPC"
author: R8S
date: 2026-12-02
branch: main
id: l-123d0dbc
scope: repo
status: active
src: agent
touches:
  - ".github/workflows/azure-static-web-apps-lemon-stone-01afe980f.yml"
  - Findings.md
  - README.md
  - scripts/artist-rsvp-acceptance/verify.mjs
  - scripts/import-ics.mjs
  - src/features/calendar/components/CalendarSubmissionDialog.test.tsx
  - src/features/calendar/components/CalendarSubmissionDialog.tsx
  - src/features/entities/components/EntityDirectorySearch.tsx
  - src/features/events/components/event-modal/EventModal.test.tsx
  - src/features/workspaces/components/EventJoinRequests.tsx
---

## Decided
- Session 55 finds likely duplicates before posting with `fetchApprovedEventsBetween` (public_events only) plus a pure matcher in `src/features/submit-event/model/existingNights.ts`. Pending submissions and drafts cannot appear because the view only holds approved events.
- Matching needs the same local date (event's own zone) and metro, plus the same venue (venue_id first, then loose name) or a shared title word. Common dance words (salsa, social, night, ...) are ignored, or every listing that day would match.
- Suggestions never block posting: a same-time night in another room stays publishable via "This is a different event".
- From a DJ workspace, `/submit?dj=<id>` routes a matched night to `/host/djs/<id>/requests?event=<eventId>`; the workspace and server still decide authority.

## Watch out
- Page and dialog tests render without a QueryClient: mock `submit-event/hooks/useExistingNights` (returns `{ status: "idle" }`).
- A failed lookup shows an alert with "Check again", distinct from the "No public night ... matches" status.
