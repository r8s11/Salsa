---
title: "School timetable: weekly class and one-off event are separate starts"
author: R8S
date: 2026-12-04
branch: main
id: l-90e0a48c
scope: repo
status: active
src: agent
touches:
  - ".github/copilot-instructions.md"
  - docs/plans/phases-through-100.md
  - scripts/import-ics.mjs
  - src/features/workspaces/components/OfferingFormShell.tsx
  - src/features/workspaces/components/WorkspaceFrame.tsx
  - src/features/workspaces/components/workspace.css
  - src/features/workspaces/pages/EntityWorkspaceOverviewPage.test.tsx
  - src/features/workspaces/pages/SchoolTimetablePage.test.tsx
  - src/features/workspaces/pages/SchoolTimetablePage.tsx
---

## Decided
- The school timetable opens with "What are you adding?": Weekly class (opens the existing class editor) and One-off event (`postingPath` to `/submit?school=<slug>`, only when the listing is published). No second recurrence model: weekly work stays in `school_classes` + date overlays.
- Whole-class Edit rewrites every week, so its form carries an `aria-describedby` note pointing to Dates for one date or one date onward (`OfferingFormShell` `note` prop).
- School masthead link reads "Post a one-off event"; other kinds keep "Post an event".

## Watch out
- Headless WebKit keeps stale tiles after `setViewport`: text can look blank in screenshots although `elementFromPoint` finds it. Reload after resizing before taking evidence screenshots.
- The o2ctl service runner made `verify.mjs --serve` fail at initdb with no stderr; starting it with `nohup … &` in bash (TMPDIR on the USB when the system disk is full) worked.
