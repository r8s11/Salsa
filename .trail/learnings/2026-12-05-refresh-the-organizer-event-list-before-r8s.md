---
title: Refresh the organizer event list before opening a saved poster draft
author: R8S
date: 2026-12-05
branch: main
id: l-801a557c
scope: repo
status: active
src: agent
touches:
  - src/pages/host/HostCreateEventPage.tsx
  - src/features/host/hooks/useMyOrganizerEvents.ts
---

## Decided
- After saving the event and attaching its poster, refresh the exact organizer events query before navigating to the event detail. The detail route looks up the new ID in that query.
## Tried and ruled out
- Filtering series_id alone fixed the SQLSTATE 42501 write, but a browser run from My Events immediately bounced off the new event to the stale list.
## Watch out
- My Events unmounts before the create form saves. Active-only invalidation does not refresh its still-cached list before the detail route reads it.
