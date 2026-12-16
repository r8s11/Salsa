---
title: "plan:review completion needs an exact '- Files:' bullet"
author: R8S
date: 2026-12-13
branch: main
id: l-7a70c261
scope: repo
status: active
src: agent
touches:
  - Findings.md
  - deno.lock
  - docs/plans/phases-archive.md
  - docs/plans/phases.md
  - eslint.config.js
  - package.json
  - scripts/check-plan.mjs
  - scripts/check-plan.test.mjs
  - scripts/plan-alias.test.mjs
  - scripts/plan-assign.test.mjs
---

## Decided

`npm run plan:review -- --complete <id>` refuses a `todo` task with "record implementation files or behavior in the handoff" unless the first `## Handoff` section holds a line matching `^\s*[-*]\s*(\*\*)?(Files(/symbols)?|Behavior|Deployment)(\*\*)?\s*:\s*\S` (scripts/plan-owner.mjs:174-176). Write `- Files: path` or `- Behavior: sentence` exactly; `- Files written: ...` does not match.

## Watch out

The check reads only the first `## Handoff` heading, so a handoff placed after another section still counts, but a second `## Handoff` does not. `npm run check:evidence` also wants a `**Done when:**` criterion in the playbook and a dated `Findings.md` entry before it reports "nothing — acceptance evidence is complete".
