---
title: Admin drawer stays non-modal so both navigation landmarks exist
author: R8S
date: 2026-12-09
branch: main
id: l-42424d1d
scope: repo
status: active
src: agent
touches:
  - src/components/profile/DjIdentity.tsx
  - src/components/profile/ProfileEyebrow.tsx
  - src/components/profile/VerifiedBadge.tsx
  - src/features/admin/pages/AdminUserDetailPage.test.tsx
  - src/features/admin/pages/AdminUserDetailPage.tsx
  - src/features/host/model/hostEvents.ts
  - src/layouts/AdminLayout.css
  - src/layouts/AdminLayout.tsx
---

## Decided
AdminLayout renders the mobile drawer as a div[role=dialog] labelled "Navigation", wrapped in .admin-drawer[data-open]. AdminSidebar therefore renders two named navigation landmarks (fixed + drawer) at all times.
## Tried and ruled out
Native <dialog> + showModal(): jsdom hides the closed dialog subtree, so only one navigation landmark was exposed and AdminLayout.test.tsx failed on getAllByRole(navigation).
## Watch out
Do not swap the drawer back to native <dialog> without updating AdminLayout.test.tsx expectations; the breadcrumb landmark name is "Breadcrumb" (singular).
