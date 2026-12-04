---
title: A publish message waits for the server to return the event as public
author: R8S
date: 2026-12-04
branch: main
id: l-17e7aa58
scope: repo
status: active
src: agent
touches:
  - ".github/copilot-instructions.md"
  - docs/plans/phases-through-100.md
  - scripts/import-ics.mjs
  - src/features/admin/components/events/AdminEventEditor.composer.test.tsx
  - src/features/admin/components/events/AdminEventEditor.tsx
  - src/features/artist-rsvp/pages/ArtistEventEditorPage.test.tsx
  - src/features/artist-rsvp/pages/ArtistEventEditorPage.tsx
  - src/pages/host/HostEditEventPage.test.tsx
  - src/pages/host/HostEditEventPage.tsx
---

## Decided
- `HostEditEventPage.publish` rereads with `useMyOrganizerEvents().refetch()` after `publishOrganizerEvent`; it opens `/host/events/:id` (which owns the share controls) only when the reread shows `status === "approved"`, otherwise it shows "couldn't confirm" with an Open event link and no public URL.
- `ArtistEventEditorPage` stores the requested outcome (`saved` | `publish`, also passed through navigation state after create) and renders "published" only when the refreshed `event.status` is `approved`. A `publishArtistEvent` failure after `updateArtistEvent` succeeded reports a saved private draft, not a lost one.
- `AdminEventEditor` keys "Published. Your event is live." on `result.status === "approved"`, not on the publish intent.
## Tried and ruled out
- Trusting a resolved publish RPC as proof of public visibility: the RPCs return void, so a resolved call said nothing about what the public could see.
