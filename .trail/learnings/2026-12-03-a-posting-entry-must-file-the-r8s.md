---
title: A posting entry must file the event under the identity the caller manages
author: R8S
date: 2026-12-03
branch: main
id: l-fd5603a9
scope: repo
status: active
src: agent
touches:
  - scripts/import-ics.mjs
  - src/features/host/components/HostDashboard.test.tsx
  - src/features/host/components/HostDashboard.tsx
  - src/features/submit-event/hooks/useSubmitEventForm.test.ts
  - src/features/submit-event/hooks/useSubmitEventForm.ts
  - src/features/workspaces/components/WorkspaceFrame.tsx
  - src/features/workspaces/components/workspace.css
  - src/features/workspaces/model.ts
  - src/features/workspaces/pages/EntityWorkspaceOverviewPage.test.tsx
---

## Decided
- `postingPath` in `src/features/workspaces/model.ts` is the only place a listing's posting link is built. An artist (`instructor`) owner or manager goes to `/host/instructors/:id/events/new`; every other role and kind goes to the flyer-first `/submit?kind=slug` (DJs add `&djId=`), which files a reviewed suggestion.
- `PostingStart` (`src/features/workspaces/components/PostingStart.tsx`) offers only the starts that identity really has: `blank` for a scoped composer, `poster` for the flyer-first page, `bulk` for organizers. The organizer entry never links to `/submit`, because a submission is not filed under the organizer.
## Tried and ruled out
- Sending every kind to `/submit?kind=slug` (session 59): an artist owner then files a public suggestion instead of a private draft in their own composer, and an editor loses the only path they have.
- A poster link for organizers: `/submit` files a moderated submission, so the event would not belong to the organizer that asked for it.
## Watch out
- `useSubmitEventForm.prefillWorkspaceContext` drops the previous listing's city and MATCHED review entry when the identity key changes; a submitter-typed value that happens to equal the old prefill is cleared too.
