---
title: "Calendar Free filter: explicit free only"
author: R8S
date: 2026-12-04
branch: main
id: l-8ce0a3e7
scope: repo
status: active
src: agent
touches:
  - ".github/copilot-instructions.md"
  - docs/plans/phases-through-100.md
  - src/components/desk/desk.css
  - src/content/help/guides.json
  - src/content/help/uiLabels.json
  - src/features/calendar/Calendar.css
  - src/features/calendar/Calendar.tsx
  - src/features/calendar/components/CalendarSidebar.test.tsx
  - src/features/calendar/components/CalendarSidebar.tsx
  - src/features/help/help.css
---

## Decided
The calendar "Free" filter is `filterEventsByPrice` in `src/utils/filterEvents.ts` and matches only `priceType === "free"`; school-class occurrences are excluded while it is on because they carry no explicit free marker. It lives in the existing pill/sidebar controls and resets with the empty-state "Show all events".
## Watch out
At 390 the calendar filters sit inside a collapsed `<details>`: a pill click times out until `.calendar-filter-toggle` is opened. `.pill` already had 44px min-height; hover is now gated to fine pointers.
