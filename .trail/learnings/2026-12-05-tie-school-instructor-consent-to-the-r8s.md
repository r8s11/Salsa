---
title: Tie school-instructor consent to the relationship revision
author: R8S
date: 2026-12-05
branch: main
id: l-cf41f9ee
scope: repo
status: active
src: agent
touches:
  - scripts/artist-rsvp-acceptance/verify.mjs
---

## Decided
- In `20261205120100_school_instructor_relationships.sql`, serialize actions by pair even before the row exists. Pass the last observed revision on every action; use zero only for a pair with no record.
## Tried and ruled out
- Treating crossed proposals as approval would silently consent to potentially different roles. Both submissions return the first pending proposal, and the counterpart must explicitly approve it. A replacement request must use the latest revision after withdrawal, decline or end.
## Watch out
- Confirmed roles remain active while changes await approval. Use `school_instructor_is_current_appointment` for all roster and discovery decisions; guest-only roles are excluded pending site-owner policy. The school page's existing event-derived related instructors are not appointments.
