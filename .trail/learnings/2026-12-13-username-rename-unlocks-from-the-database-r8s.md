---
title: "Username rename unlocks from the database, not a build flag"
author: R8S
date: 2026-12-13
branch: main
id: l-31b631bf
scope: repo
status: active
src: agent
touches:
  - Findings.md
  - deno.lock
  - docs/foundations/media-access-contract.md
  - docs/foundations/member-usernames.md
  - docs/foundations/username-editor-u08a.md
  - docs/plans/phases-archive.md
  - docs/plans/phases.md
  - docs/user-guides/dancers.md
  - docs/user-guides/improvements.md
  - eslint.config.js
---

## Decided
- Username rename unlocks from runtime evidence: UsernameEditor stays locked until the loaded profile carries username_version. That proves the DB01 migration reached that database. The PREVIOUS_ADDRESS_NAVIGATION_READY build flag was removed because a flag cannot know what the database supports.
- A historical /u/ address is resolved by the database lookup and replaced with the canonical address through <Navigate replace>, the same pattern PublicEntityPage uses for renamed entity slugs.
## Tried and ruled out
- Keeping the editor locked behind a build flag while browser checks were missing. It blocked the feature indefinitely and made the read-only note a forward promise.
- Seeding the canonical React Query entry from the alias response and redirecting in an effect. It worked but duplicated cache logic in a page; the lowercased query key already prevents a reload for a case-only difference.
## Watch out
- The read-only note must stay factual. Do not reintroduce phrases such as "arrives in a later update"; U09 and U10 tests assert the current copy.
- Browser acceptance for the username editor is still unrun: the repository has no browser harness. Do not report it as verified.
