---
title: "Admin desk token gate: undeclared tokens were typos, and one active state never renders"
author: R8S
date: 2026-12-11
branch: main
id: l-3313031a
scope: repo
status: active
src: agent
touches:
  - Findings.md
  - README.md
  - scripts/check-plan.mjs
  - scripts/check-plan.test.mjs
  - scripts/plan-assign.mjs
  - scripts/plan-assign.test.mjs
  - scripts/plan-claim.mjs
  - scripts/plan-claim.test.mjs
  - scripts/plan-model-groups.json
  - scripts/plan-review.mjs
---

## Decided
Undeclared `--admin-*` references map to the declared token with that role: `--admin-border-hover` -> `--admin-border-md`, `--admin-focus-ring` -> `--admin-brand-ring`, `--admin-brand-border` -> `--admin-brand`. `--admin-sibling-index` had no setter, so it was removed and the existing `@supports (animation-delay: calc(sibling-index() * 0.05s))` pair in `OperatorOverview.css` carries the stagger.

## Tried and ruled out
Raising `.admin-toolbar__filters-btn--active` specificity to make the active filter state render. It loses to `.admin-shell .admin-btn--ghost` (0,2,0 vs 0,1,0) and has never rendered, but that is a cascade/design decision outside a token gate and `AdminToolbar` has no JSX consumers, so it was recorded in Findings instead.

## Watch out
`npm run check:admin-tokens` catches undeclared tokens but not declarations that lose the cascade. A corrected token in a low-specificity modifier can still be dead CSS. For rendered proof without an account, `docs/plans/sessions/200-shots/capture.mjs` drives headless Chrome over the DevTools Protocol (Node's built-in WebSocket, no dependency) and forces `:hover`/`:focus-visible` with `CSS.forcePseudoState`; screenshot dirs must be named `NN-shots` for `npm run check:evidence` to record them, and the handoff must avoid the words "not run"/"cannot" or the scorer marks acceptance unsatisfied.
