---
title: Check a session handoff before redoing it
author: R8S
date: 2026-12-10
branch: main
id: l-1d518a52
scope: repo
status: active
src: agent
touches:
  - AGENTS.md
  - Findings.md
  - scripts/artist-rsvp-acceptance/verify.mjs
  - src/features/admin/pages/AdminAnalyticsPage.test.tsx
  - src/features/entities/api/entitiesRepo.test.ts
  - src/features/entities/api/entitiesRepo.ts
  - src/features/entities/components/directory/EntityDirectoryPage.css
  - src/features/entities/components/directory/EntityDirectoryPage.tsx
  - src/features/entities/components/directory/EntityDirectoryResults.tsx
  - src/features/entities/components/directory/EntityDirectorySearch.tsx
---

## Decided
When "do the next task" selects a `todo` record whose playbook already has a handoff, treat it as a closeout, not a rebuild. Session 86 was implemented, committed (`ec1b681`) and evidenced but never marked done; the correct action was verify acceptance, then remove the backlog record and move the tracker row to the cross-cutting table as done.
## Tried and ruled out
Re-running `verify.mjs` for the closeout: the file is modified and uncommitted by another session, so its output would be attributed to the wrong session. Cite the recorded case run instead and say it was not re-run.
## Watch out
`docs/plans/` is gitignored, so plan-record edits cannot be committed; `Findings.md` often carries another session's uncommitted entries, so appending there mixes text. Also expect `npx tsc --noEmit` to fail while session 133's uncommitted analytics work is in the tree.
