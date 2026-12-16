---
title: Restyle the Docusaurus help site from DESIGN.md
author: R8S
date: 2026-12-14
branch: main
id: l-4cd5446c
scope: repo
status: active
src: agent
touches:
  - ".github/copilot-instructions.md"
  - DESIGN.md
  - Findings.md
  - deno.lock
  - docs/foundations/eligibility-and-evidence.md
  - docs/foundations/entity-ownership.md
  - docs/foundations/idempotency-and-reversals.md
  - docs/foundations/media-access-contract.md
  - docs/foundations/moderation-contract.md
---

Restyled website/ (Docusaurus help site) from DESIGN.md. Tokens live in website/src/css/custom.css as --ss-* plus the Infima --ifm-* mapping; Gold is the Infima primary ramp (links, active row) and rose-plum --ss-surface-action marks procedures. Site is dark only (disableSwitch). Content comes from docs/user-guides via sync-docs.mjs in prebuild, so website/docs is generated and gitignored.

## Decided
- One CSS file, no Docusaurus swizzle: every theme surface is reachable from Infima variables plus a few class selectors.
- Numbered procedures sit on the rose-plum action surface, the same meaning DESIGN.md gives the Help pages task block. Bullets stay on navy.
- website/docusaurus.config.js loads Epilogue, Be Vietnam Pro and Great Vibes through headTags, not a local font pipeline.

## Tried and ruled out
- A bar down one side of the blockquote: craft-floor refusal, replaced with a full --ss-gold-dim hairline and the md radius.
- Per-file layout patch for 404: the page shares .hero__title inside .container.margin-vert--xl, so one selector covers it.

## Watch out
- npx docusaurus serve only survives in a persistent shell (BACKGROUND); a backgrounded subshell dies when the tool call returns.
- `impeccable shot` writes <viewport>.png, so two shots into one --out folder overwrite each other; give each page its own folder.
