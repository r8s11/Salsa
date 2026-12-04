---
title: An artist draft save does not owe the publication acknowledgements
author: R8S
date: 2026-12-03
branch: main
id: l-63f27430
scope: repo
status: active
src: agent
touches:
  - scripts/import-ics.mjs
  - src/features/artist-rsvp/artist-rsvp.css
  - src/features/artist-rsvp/components/ArtistRsvpSettings.tsx
  - src/features/artist-rsvp/model.ts
  - src/features/artist-rsvp/pages/ArtistEventEditorPage.test.tsx
  - src/features/artist-rsvp/pages/ArtistEventEditorPage.tsx
  - src/features/events/components/EventResponsibilityChecklist.tsx
---

## Decided
- `artistPublishRequirements(draft, settings, ack)` in `src/features/artist-rsvp/model.ts` is the one list of publish requirements; `validateArtistEvent` is its first unmet item with `ack` null. `ArtistEventEditorPage` passes `publish ? ack : null`, so a draft save is never blocked by the responsibility checklist.
## Tried and ruled out
- Passing the live `ack` on every submit: the first "Save draft" after opening a new event then failed with "Complete all three responsibility acknowledgements before publishing."
## Watch out
- The editor's "Publish requirements" panel always lists the acknowledgements, because it describes publishing, not the save button beside it.
