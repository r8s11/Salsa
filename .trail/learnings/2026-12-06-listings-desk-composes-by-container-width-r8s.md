---
title: "Listings Desk composes by container width, not viewport"
author: R8S
date: 2026-12-06
branch: main
id: l-40940808
scope: repo
status: active
src: agent
touches:
  - src/components/desk/desk.css
  - src/features/host/components/HostDashboard.css
  - src/features/workspaces/components/WorkspaceFrame.tsx
  - src/features/workspaces/components/workspace.css
  - DESIGN.md
---

## Decided
- `.desk` is a container (`container: desk / inline-size`). Its rule and measures respond to `@container desk (...)` at 1080px (rule drops to two columns, counts take their own row), 940px (measures stack) and 620px (single column).
- Reason: the admin shell spends up to 260px on the sidebar, so a viewport media query cannot know the desk's real width. At viewport 1024-1300 the old `max-width: 1023.98px` rule did not apply, yet the desk had only 716-980px: counts stacked one per line, the date wrapped to three lines and the galley column fell to ~200px.
- Host desk's "next step" is a ruled row, not a card: the Desk divides with rules and DESIGN.md rules out nested operator cards.

## Tried and ruled out
- Keeping viewport breakpoints and just lowering the stack threshold to 1023.98 content-equivalent (764). It re-breaks as soon as a page sits in a different column width (workspace caps at 72rem, admin at 1440).

## Watch out
- A container cannot query itself, so `.desk`'s own phone padding stays on a viewport media query.
- Count dividers come from `.desk__counts > li + li`; resetting them in a narrower block needs equal specificity (`.desk__counts > li + li`), or the dividers survive on phones.
- `.host-desk__listing a` also matched the row's action links and stripped their horizontal padding. Scope row-link styles to `.host-desk__listing-main a`.
