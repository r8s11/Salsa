---
title: Workspace revisits must wait for an authorized read
author: R8S
date: 2026-12-12
branch: main
id: l-dee5f44d
scope: repo
status: active
src: agent
touches:
  - Findings.md
  - docs/foundations/visibility-and-cache.md
  - src/contexts/AuthContext.test.tsx
  - src/contexts/AuthContext.tsx
  - src/features/workspaces/components/WorkspaceFrame.tsx
  - src/features/workspaces/hooks/useEntityWorkspace.ts
  - src/features/workspaces/pages/EntityWorkspaceOverviewPage.test.tsx
---

## Decided
- `WorkspaceFrame` remounts the observer by entity and waits for `useEntityWorkspace` to finish a fresh read because a workspace that was visible before can lose access while the user is away.

## Tried and ruled out
- Different entity query keys alone isolate A from B but do not isolate the earlier and later visit to A. The regression initially found A's heading on reentry after access changed.

## Watch out
- This does not push a permission change into already-open idle screens. RLS/RPCs remain authoritative; test the new request, not disappearance of bytes already downloaded.
