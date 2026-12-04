---
title: Keep destination routing separate from a saved home metro
author: R8S
date: 2026-12-04
branch: main
id: l-73dbb89b
scope: repo
status: active
src: agent
touches:
  - ".github/copilot-instructions.md"
  - docs/operations/seo-and-itineraries.md
  - docs/plans/phases-through-100.md
  - docs/user-guides/dancers.md
  - scripts/prerender-routes.mjs
  - scripts/prerender-routes.test.mjs
  - src/components/desk/desk.css
  - src/components/layout/public/Header.tsx
  - src/components/layout/public/MobileTabBar.tsx
  - src/components/marketing/FirstNight.tsx
---

## Decided
- In PublicMetroScope, a metro page, city calendar query, or itinerary supplies display and query context only. Keep the real preference provider above it so leaving the route restores the saved area.
## Tried and ruled out
- Calling setCity from a route mount used the picker’s persistence path. Simply taking out that call without scoping calendar links makes the existing hero, calendar navigation, and feed links revert to the home metro.
## Watch out
- Preserve borough and neighborhood for scoped calendar links from filtered pages. The visitor call to action intentionally opens the whole destination calendar.
