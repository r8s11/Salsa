---
title: Event and entity structured data exist before tasks 272 and 273
author: R8S
date: 2026-12-12
branch: main
id: l-1c3e5aea
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - Findings.md
  - README.md
  - src/features/admin/components/activity/AdminActivityTable.tsx
  - src/features/admin/components/common/AdminToolbar.css
  - src/features/admin/components/overview/OperatorOverview.css
  - src/features/admin/components/shell/EntitySwitcher.css
  - src/features/admin/pages/AdminActivityDetailPage.css
  - src/features/admin/pages/AdminActivityDetailPage.tsx
  - src/features/calendar/Calendar.test.tsx
---

## Decided
Treat backlog 272 (event DanceEvent graph) and 273 (venue, school, instructor, DJ, artist graphs) as verification tasks, not greenfield. `src/utils/seo.ts` builds DanceEvent data and `EventDetailPage.tsx:121` injects it; `src/shared/seo/entityStructuredData.mjs` builds Place, EducationalOrganization and Person graphs and `PublicEntityPage.tsx:263` injects them.

## Watch out
Entity kind dispatch is duplicated in `public_entity_detail`, `public_entity_directory` and `entity_access_public_ref`, and again in TypeScript and `entityStructuredData.mjs`. Check the shipped code before adding a new kind list or schema builder.
