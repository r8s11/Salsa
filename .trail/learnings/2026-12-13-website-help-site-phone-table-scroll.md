---
title: "website/src/css/custom.css: the phone table rule scrolled the page, not the table"
author: Buffy
date: 2026-12-13
branch: main
scope: repo
status: active
src: agent
touches:
  - website/src/css/custom.css
---

A wide guide table on a phone pushed the whole page 179px sideways. The rule
`@media (max-width: 996px) { .markdown table { min-width: max-content } }`
put the table's natural width on the scrolling block itself. `min-width`
beats the block's `max-width: 100%`, so the block grew and the page scrolled.

## Decided
- The table block is the scroller: `min-width: 0` plus `white-space: nowrap`
  on `th`/`td`. The block stays the width of the column, the table keeps its
  one-line cells, and the reader swipes inside the table. Measured at 390px:
  page overflow 0, table box 358px, inner scroll 1365px, rows 41px.
- The sticky first cell was removed for the phone. With `display: block` on a
  table, each row gets its own anonymous table box, so a sticky cell paints
  over its own row and the rows collide (seen in a screenshot, not in numbers).

## Tried and ruled out
- `display: table` with wrapped cells: no page overflow, but four columns in
  358px gave rows 233px tall. A comparison table became unreadable.
- A JS wrapper div around each table: correct in theory, but a second client
  module that mutates the article DOM after hydration for one CSS-only problem.

## Watch out
- `git` does not track `website/`, so a diff cannot show whether a defect here
  is new. Measure the old and the new state in the browser instead.
- The base `.markdown table` keeps `display: block; overflow-x: auto` from
  Infima. Any `min-width` on that element is a page-level defect.
