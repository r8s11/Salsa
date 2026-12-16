---
title: Archived done rows now satisfy plan prerequisites
author: R8S
date: 2026-12-13
branch: main
id: l-0b075173
scope: repo
status: active
src: agent
touches:
  - Findings.md
  - deno.lock
  - docs/foundations/entity-ownership.md
  - docs/plans/phases.md
  - package.json
  - scripts/check-plan.mjs
  - scripts/check-plan.test.mjs
  - scripts/plan-alias.test.mjs
  - scripts/plan-assign.test.mjs
  - scripts/plan-claim.mjs
---

## Decided
Prerequisite checks now read `docs/plans/phases-archive.md` too (`withArchivedCompletions` in `scripts/check-plan.mjs`). `phases.md` wins when both files list an id. Used by `check-plan`, `plan-claim`, `plan-review` and `plan-owner`.

## Tried and ruled out
Adding a second done row to `phases.md` for each finished earlier-work session. Ruled out: `phases.md` deliberately moves done rows to the archive, so the rows would duplicate and drift.

## Watch out
A finished session with no row in `phases.md` or `phases-archive.md` blocks every dependent with "has no tracker completion row". Session 118 hit this; session 43 did too. A handoff also needs a `- **Checks:** …` bullet with a positive word and no "not run", "blocked" or "failed", or `getPrerequisiteBlocker` reports "has no positive handoff evidence".
