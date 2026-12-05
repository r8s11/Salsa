---
title: "Instructor inquiry delegation: access decided under the row lock; grants end with authority"
author: R8S
date: 2026-12-05
branch: main
id: l-0e811b1f
scope: repo
status: active
src: agent
touches:
  - ".github/agents/marketing-aeo-foundations.md"
  - ".github/agents/marketing-content-creator.md"
  - ".github/copilot-instructions.md"
  - ".opencode/agents/marketing-aeo-foundations.md"
  - ".opencode/agents/marketing-carousel-growth-engine.md"
  - ".opencode/agents/marketing-content-creator.md"
  - ".opencode/agents/marketing-developer-community-builder.md"
  - ".opencode/agents/marketing-growth-hacker.md"
  - ".opencode/agents/marketing-instagram-curator.md"
  - ".opencode/agents/marketing-seo-specialist.md"
---

## Decided
- Session 107 delegation: per-inquiry access is decided only in instructor_inquiry_access_role; provider_lock locks the inquiry row before deciding so a held revoke/reassign wins. Grants end (authority_ended) via triggers on entity_members, instructors and profiles; restoring never revives a grant.
- Owner-only assign/revoke refuse with one 42501; inquiry-level calls and the owner inbox keep 104's P0002.
## Watch out
- The delegation acceptance case is K107D (K107 is the school-class case).
- Archiving an instructor with an active team is blocked by instructors_block_archive_with_team; tests that need archive alone disable that trigger around the update.
