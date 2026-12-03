---
title: School class edits are sparse overlays; Schedule-X event ids cannot contain a colon
author: R8S
date: 2026-12-03
branch: main
cost: { minutes: 12, tokens: 291622 }
id: l-c0e82318
scope: repo
status: active
src: agent
touches:
  - docs/plans/phases-through-100.md
  - scripts/artist-rsvp-acceptance/verify.mjs
  - src/features/calendar/model/schoolClasses.test.ts
  - src/features/calendar/model/schoolClasses.ts
  - src/features/workspaces/api/workspacesRepo.ts
  - src/features/workspaces/components/ClassDates.tsx
  - src/features/workspaces/components/workspace.css
  - src/features/workspaces/hooks/useEntityWorkspace.ts
  - src/features/workspaces/model.ts
  - src/features/workspaces/pages/SchoolTimetablePage.test.tsx
---

## Decided
Session 61 stores class changes in `school_class_changes` (scope `occurrence` = one date, `future` = that date onward) beside the single `school_classes` row, never a row per week and never a base rewrite. A date resolves as base, then future overlays dated on or before it, then its own occurrence overlay (`resolveClassDate` in `src/features/calendar/model/schoolClasses.ts`). Saving a future change deletes only the same-field override on its own boundary date. Weekday changes stay in the whole-class Edit.

## Tried and ruled out
Splitting the series into two rows with effective dates: duplicates the class on `/s/:slug` and in the workspace read.

## Watch out
Calendar event `id` must not contain `:` (Schedule-X throws and the whole calendar crashes), so `schoolClassesToCalendarEvents` uses `_` for `id` and keeps `series:date` in `sourceEventId`. `ScheduleXEvent.id` is `string | number`, so tests need `String(e.id)`. A plpgsql `if ... case ... then ... end then` fails to parse: compute the `case` into a variable first.
