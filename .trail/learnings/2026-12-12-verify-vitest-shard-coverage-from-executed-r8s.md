---
title: "Verify Vitest shard coverage from executed reports, not file listings"
author: R8S
date: 2026-12-12
branch: main
id: l-3896cfc0
scope: repo
status: active
src: agent
touches:
  - ".github/workflows/azure-static-web-apps-lemon-stone-01afe980f.yml"
  - AGENTS.md
  - Findings.md
  - README.md
  - scripts/check-docs.mjs
  - src/components/marketing/Hero.css
  - src/components/marketing/Hero.responsive.css
  - src/components/marketing/Hero.test.tsx
  - src/components/marketing/Hero.tsx
  - src/features/admin/components/activity/AdminActivityTable.tsx
---

## Decided
Compare the multiset of executed test file paths across shard reports with the unsharded file list. On December 12 all 400 files ran exactly once across four shards (4,494 tests).
## Tried and ruled out
The installed Vitest 5.0.4 listed all 400 files for each shard with --filesOnly, even though real test execution splits them. That listing alone falsely suggests duplicates.
## Watch out
Keep DOM files serial inside each runner. Hosted wall time depends on runner availability and the slowest shard, not the average.

In the code: use `npx vitest list --filesOnly --json=all.json` and `npx vitest run --shard=1/4 --reporter=json --outputFile=run1.json` through `4/4`. Compare `file` to `testResults[].name` in the same checkout.
