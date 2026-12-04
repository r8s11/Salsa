---
title: "Weekend picks strip: dance week and fallback"
author: R8S
date: 2026-12-04
branch: main
id: l-1116970a
scope: repo
status: active
src: agent
touches:
  - ".github/copilot-instructions.md"
  - docs/plans/phases-through-100.md
  - scripts/artist-rsvp-acceptance/verify.mjs
  - src/components/desk/desk.css
  - src/content/help/guides.json
  - src/content/help/uiLabels.json
  - src/features/help/help.css
  - src/features/host/components/HostDashboard.css
  - src/features/host/components/HostDashboard.tsx
  - src/layouts/AdminLayout.css
---

## Decided
The homepage "This weekend" strip reuses `usePublishedItinerary(city, weekStart)` with `weekStartFor(danceNightOf(now))`; it promises the itinerary only with a published row and a future Fri/Sat/Sun night, else it links `/events/<city>`. `browserStack()` seeds one published itinerary for the current week so the live path is testable.
## Watch out
`Temporal.Instant` cannot be compared with `>=` (throws "Cannot use valueOf"); use `Temporal.Instant.compare(a,b)`. `useMetroName()` returns a function, not a string.
