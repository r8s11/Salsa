---
title: "website/src/css/custom.css: glass navbar is a containing block for fixed overlays"
author: R8S
date: 2026-12-14
branch: main
id: l-e1dc8f30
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

In website/src/css/custom.css the navbar uses backdrop-filter for its glass. That makes the fixed navbar a containing block, so every position:fixed child inside it (the mobile drawer and .navbar-sidebar__backdrop) sizes against the 60px bar, not the window. The drawer and the scrim each need their own block-size: 100dvh.

## Watch out
- Docusaurus slides the drawer panels with a pixel transform measured from the theme width (83%). Forcing .navbar-sidebar__item to 100% width breaks the slide, so keep the sheet width and fix height only.
- Sticky topic labels in the doc sidebar hide the active guide row while the rail scrolls; they were tried and removed.
- The 404 page has no .theme-doc-markdown wrapper: it uses .hero__title inside .container.margin-vert--xl.
