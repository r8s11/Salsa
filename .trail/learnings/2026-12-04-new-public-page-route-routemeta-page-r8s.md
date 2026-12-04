---
title: "New public page: route + routeMeta + PAGE_KEYS"
author: R8S
date: 2026-12-04
branch: main
id: l-777113cd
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
A new public page needs three registrations: a lazy route in `src/app/App.tsx` inside `MainLayout`, a `routeMeta` entry, and the key in `PAGE_KEYS` in `scripts/public-routes.mjs` (sitemap + prerender both read that list, generic `type: "page"` renderer).
## Watch out
Entity claim controls exist on school, venue, instructor (presented as Artist) and dj profiles, not on artist pages separately; the missing-listing query param is the workspace kind, so artists are `kind=instructor`.
