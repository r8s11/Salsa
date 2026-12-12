---
title: A task closes only with declared mandatory checks and one passing line each
author: R8S
date: 2026-12-12
branch: main
id: l-6016d44b
scope: repo
status: active
src: agent
---

## Decided
`npm run plan:review -- --complete <id>` refuses with "record unambiguous mandatory check IDs" unless the playbook or acceptance doc holds a `Mandatory checks: C1, C2` line, and refuses with "mandatory check C1 needs one passing evidence entry" unless the handoff holds exactly one line per ID in the shape `- Check C1: passed — <detail>` (em dash, "passed " first).

## Watch out
`scripts/plan-owner.mjs` also runs `hasHandoffEvidence`: the handoff needs a line starting `- Checks:` or `- Evidence:` with "passed", "exit code 0" or "0 errors", and no word "failed", "not run", "blocked", "incomplete" or "unknown" anywhere in it. The evidence checker separately flags any body line containing "cannot" or "could not" as a check not run, so wording like "so a second block cannot appear" blocks completion.
