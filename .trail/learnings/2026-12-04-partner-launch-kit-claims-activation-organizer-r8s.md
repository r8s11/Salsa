---
title: "Partner launch kit: claims, activation, organizer create denial"
author: R8S
date: 2026-12-04
branch: main
id: l-1f50ca1c
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - docs/plans/phases-through-100.md
  - src/components/desk/desk.css
  - src/content/help/guides.json
  - src/content/help/uiLabels.json
  - src/features/help/help.css
  - src/features/host/components/HostDashboard.css
  - src/features/host/components/HostDashboard.tsx
  - src/layouts/AdminLayout.css
  - src/layouts/AdminLayout.test.tsx
---

## Decided
Partner launch drafts live in `../marketing/Salsasegura/partner-launch/` (not this repo, not a git repo). Activation is a confirmed first authorized listing action (first `approved` claim or first confirmed public event), never a click; no baseline or target is recorded until the owner approves one.
## Watch out
On the isolated `verify.mjs --serve` stack the organizer fixture cannot create an event ("You don't have permission to create events for this organizer."), and session 79 hit SQLSTATE 42501 `series_id` on parrot dev. Two denials, two stacks: report as a pattern, not a product-wide proof. Event type is required but only reported at save time.
