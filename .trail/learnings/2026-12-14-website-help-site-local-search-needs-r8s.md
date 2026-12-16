---
title: "website help site: local search needs body-prefixed CSS rules"
author: R8S
date: 2026-12-14
branch: main
id: l-69add74f
scope: repo
status: active
src: agent
touches:
  - ".github/copilot-instructions.md"
  - DESIGN.md
  - Findings.md
  - deno.lock
  - docs/plans/phases-archive.md
  - eslint.config.js
  - package.json
  - scripts/check-plan.mjs
  - scripts/check-plan.test.mjs
  - scripts/plan-alias.test.mjs
---

## Decided
- Added `@easyops-cn/docusaurus-search-local` (v0.55.3) so a dancer can type a word instead of walking the rail. Config: `docsRouteBasePath: "/"`, `indexBlog: false`, hashed index, English only.
- The plugin writes `build/search-index.json` and a `/search` route. The inline bar navigates to `/search?q=…`; there is no overlay sheet in this setup, so do not hunt for one.
- Dev server (`docusaurus start`) does not serve the index. Search works only against a build (`docusaurus build` + `serve`).

## Tried and ruled out
- Typing into the navbar field with a synthetic `input` event to open a results sheet: no sheet appears, because this plugin routes to the page. Test search with `/search?q=<word>` instead.
- Plain selectors like `[class*="searchQueryInput"]` to restyle the plugin. Plugin CSS loads after `custom.css` and wins; the field stayed `#1b1b1d` with a white border.

## Watch out
- Restyle plugin parts with `body [class*="…"]` selectors placed at the end of `custom.css`.
- The empty result state is a bare `<p>` with no class inside `.container.margin-vert--lg`. Target it with `:has([class*="searchQueryInput"]):not(:has(article))`.
- Print output is narrower than 996px, so the phone table rules apply on paper. The print resets must come after the max-width block and use the same specificity (`.markdown table tbody td:first-child`), or the first column prints white on white.
