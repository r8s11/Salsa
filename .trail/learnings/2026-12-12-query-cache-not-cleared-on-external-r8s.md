---
title: Query cache not cleared on external session revocation
author: R8S
date: 2026-12-12
branch: main
id: l-43d3aedd
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - Findings.md
  - README.md
  - scripts/check-docs.mjs
  - scripts/public-routes/prerender-routes.mjs
  - scripts/public-routes/prerender-routes.test.mjs
  - src/features/admin/components/activity/AdminActivityTable.tsx
  - src/features/admin/components/common/AdminToolbar.css
  - src/features/admin/components/overview/OperatorOverview.css
  - src/features/admin/components/shell/EntitySwitcher.css
---

## Decided
Previously authorized protected data remained in the React Query cache after a session was revoked externally (ban, demotion, sign-out on another device): AuthContext.onAuthStateChanged updated session state but never cleared the cache, unlike explicit signOut().

## Tried and ruled out
Clearing only scene/private keys on revocation: too narrow and easy to miss a new protected key. Clearing the whole cache on session null matches existing signOut() behavior and is idempotent on empty cache.

## Watch out
Documented limit (authorization-contract A3): a demoted moderator keeps reviewer RLS until the JWT refreshes, so revocation is eventually consistent, not immediate.

In the code:
src/contexts/AuthContext.tsx — clear queryClient when onAuthStateChange sees a null session.
src/contexts/AuthContext.test.tsx — regression test for protected query state cleared on SIGNED_OUT.
docs/foundations/visibility-and-cache.md — cache invalidation contract.
Commit: 067b2918.
