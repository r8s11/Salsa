---
title: Check the calendar’s rendered event wrapper and sample motion at more than one instant
author: R8S
date: 2026-12-12
branch: main
id: l-5e991fa9
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - Findings.md
  - README.md
  - scripts/check-docs.mjs
  - src/features/admin/components/activity/AdminActivityTable.tsx
  - src/features/admin/components/common/AdminToolbar.css
  - src/features/admin/components/overview/OperatorOverview.css
  - src/features/admin/components/shell/EntitySwitcher.css
  - src/features/admin/pages/AdminActivityDetailPage.css
  - src/features/admin/pages/AdminActivityDetailPage.tsx
---

## Decided
Inspect the outer Schedule-X event button on desktop and the native list button on mobile. Sample the home heading through a full beat as well as at rest.

## Tried and ruled out
Reading the month title renderer alone missed the inline logical border added by Schedule-X. One clean desktop scan missed a glow during the struck letter frames; the next scan caught it. The mobile Arial warning came from native buttons, not a failed font download.

## Watch out
The detector can exit silently with status 0. Its JSON output distinguishes no findings from a warning-only pass. Changed-file scans also include historical HTML evidence, unlike the requested source and live targets.

In the code: src/features/calendar/Calendar.css, src/components/marketing/Hero.css. Run npx impeccable detect http://localhost:5173/calendar --viewport 390x844 --json and repeat the home scan.
