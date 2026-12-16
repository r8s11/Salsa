---
title: "website/src: the phone drawer's open flag is on the navbar, and its close button is replaced when it opens"
author: Buffy
date: 2026-12-14
branch: main
scope: repo
status: active
src: agent
touches:
  - website/src/clientModules/mobileDrawer.js
  - website/src/clientModules/navbarSearch.js
  - website/src/css/custom.css
---

The help site's phone drawer had no dialog behaviour: keyboard focus stayed on
`<body>`, Tab walked into the dimmed article, Escape did nothing, and focus
never came back to the menu switch. Three facts about the Docusaurus theme had
to be measured before a fix worked.

## Decided
- The open state is `navbar-sidebar--show` on the **navbar**, not on
  `.navbar-sidebar` (the sheet always carries `navbar-sidebar`). Read
  `aria-expanded` on `.navbar__toggle` instead: it is the control, it is always
  correct, and it is what the observer watches (`class` + `aria-expanded`).
- The page behind the sheet takes `inert`: `.main-wrapper`, `.footer`, the
  announcement bar and the skip link. `inert` is Baseline and removes the
  element from the tab order and from pointer events. Do not make the backdrop
  inert, or the tap that closes the sheet stops working.
- Focus lands on `.navbar-sidebar__close`, and it fails on the first try. The
  theme draws the sheet's contents as it opens, so the button focused on the
  first frame is replaced and focus falls to `<body>`. Retry on a 30 ms and then
  120 ms timer, guarded by "still open".
- Escape is handled in a capture-phase `keydown` on `document`, and it clicks
  the theme's own close button, so the theme's state stays in step.

## Tried and ruled out
- Reading `classList.contains('navbar-sidebar--show')` on the sheet: it read
  true once and false later. The class was never on the sheet; the one true
  reading came from a stale build.
- `aria-modal` alone, with no `inert`: the theme is not a focus trap, so 16 of
  40 tab stops still landed behind the scrim.
- Hiding the search keycap with CSS: `content` cannot remove text from the
  reading order. The hint gets `aria-hidden` from the search module, watched for
  because the pill is drawn after the module loads.

## Watch out
- `git` does not track `website/`, so a regression cannot be seen in a diff.
  Measure in the browser at 390 and 1280.
- `overflow-x: clip` on `body` is dropped by the CSS minifier when Infima states
  `overflow-x` later. Put the guard on `html` only; it is enough, and it creates
  no scroll container, so the sticky rail and smooth heading jumps keep working.
- Headings need `scroll-margin-block-start: calc(var(--ifm-navbar-height) + 12px)`
  or a table-of-contents jump parks the heading under the fixed bar.
