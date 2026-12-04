---
title: "First-night path: no event level field exists"
author: R8S
date: 2026-12-04
branch: main
id: l-ad792a30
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
Events have no published level field (only `event_type`; teaching levels belong to instructor lessons), so beginner-friendly labels must come from host-written listing text. The first-night path links to the existing `/calendar` and to `docs/user-guides/dancers.md#your-first-night`.
## Watch out
`npm run check:docs` and `HelpPages.test.tsx` can fail from other agents' uncommitted `AGENTS.md` / `guides.json` edits; check `git diff` before attributing them to your change.
