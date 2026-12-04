---
title: Keep venue visit access notes in published detail only
author: R8S
date: 2026-12-04
branch: main
id: l-bc669aa4
scope: repo
status: active
src: agent
touches:
  - ".github/copilot-instructions.md"
  - docs/plans/phases-through-100.md
  - docs/user-guides/venues.md
  - scripts/artist-rsvp-acceptance/verify.mjs
  - src/components/desk/desk.css
  - src/content/help/guides.json
  - src/content/help/uiLabels.json
  - src/features/entities/components/profiles/ProfileShell.css
  - src/features/entities/components/profiles/VenueProfile.tsx
  - src/features/entities/model/index.ts
---

## Decided
Store visit_access_note on the venue and publish it only through public_entity_detail for active venues. Do not add venue-specific prose to entity_access_public_ref: directories, event links, and related cards reuse that ref.
## Tried and ruled out
Description is already public profile copy, not arrival information. The older venue_profile_editing.sql fixture fails its unrelated description/image assertion because later migrations replaced the reference branch. Use K86 for scoped venue access-note acceptance on a fully replayed database.
## Watch out
Keep the workspace patch and projection aligned. Omitted visit_access_note preserves the value; whitespace or explicit JSON null clears it. An unpublished workspace may store a note, but the public detail must still return null.
