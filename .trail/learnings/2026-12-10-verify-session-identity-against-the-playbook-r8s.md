---
title: Verify session identity against the playbook before dispatch
author: R8S
date: 2026-12-10
branch: main
id: l-13b994b5
scope: repo
status: active
src: agent
touches:
  - Findings.md
  - docs/user-guides/venues.md
  - src/features/workspaces/pages/EntityWorkspaceProfilePage.tsx
---

## Decided
- Match each backlog and tracker ID to the linked playbook heading and use the playbook's Needs for prerequisites. Keep existing playbook paths and IDs.
## Tried and ruled out
- Tracker/backlog agreement and file existence alone missed 28 wrong IDs because both records inherited the same stale numbering.
## Watch out
- In the code: compare `docs/plans/backlog.yaml` and `docs/plans/phases.md` with `docs/plans/sessions/158-extraction-filled-feedback.md`: session 158 needs 70; 134 is the revenue design. These local plan files are gitignored. Do not dispatch while the references disagree.
