---
title: "plan:assign upgrades legacy tracker rows instead of refusing them"
author: R8S
date: 2026-12-11
branch: main
id: l-8df856aa
scope: repo
status: active
src: agent
touches:
  - ".github/copilot-instructions.md"
  - ".opencode/AGENTS.md"
  - AGENTS.md
  - Findings.md
  - Workflow issues.md
  - docs/operations/analytics.md
  - package.json
  - scripts/artist-rsvp-acceptance/verify.mjs
  - scripts/check-acceptance-evidence.mjs
  - scripts/check-acceptance-evidence.test.mjs
---

## Decided
plan:assign and plan:unassign upgrade a legacy tracker row in place (append Status, Model and Date after Needs) instead of refusing it. The status comes from backlog.yaml, never a guess, and only that line is rewritten.

## Tried and ruled out
Editing only docs/plans/phases.md: the file is git-ignored, so the committed code still refused any table a future session adds. The repair path has to live in applyTrackerAssignment.

## Watch out
A tracker-only repair (backlog already matches, Model cell drifted) needs its own write condition; returning early on `!result.changed` silently left drift in place.
