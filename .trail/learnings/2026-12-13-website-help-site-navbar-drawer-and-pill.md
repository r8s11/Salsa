---
title: "Help site navbar: the drawer, the pill and the plugin's later stylesheet"
author: Buffy
date: 2026-12-13
branch: main
scope: repo
status: active
src: agent
touches:
  - website/src/css/custom.css
  - website/docusaurus.config.js
  - website/src/clientModules/navbarSearch.js
---

Polishing the Docusaurus navbar on the help site turned up four defects that a
wide-screen look never shows. All are fixed in `website/src/css/custom.css` and
`website/src/clientModules/navbarSearch.js`.

## Decided
- The bar's menus and the drawer's header use the same `.navbar__brand`, so a
  rule that hides the bar's mark while the drawer is open must name the
  container: `.navbar-sidebar--show .navbar__items .navbar__brand`. A bare
  descendant selector also hides the mark inside the sheet.
- `visibility: hidden` is the tool that removes the bar from the keyboard while
  the sheet is open. The toggle, the mark and the search pill sit under the
  sheet; without it, Tab walks into controls nobody can see.
- The search pill is one control but only its `input` takes a click. On a phone
  the lens is the only visible thing, and tapping it did nothing. A small
  client module forwards a click on `.navbar__search` to its input; no layout
  trick was needed.
- The pill's width comes from its content. A fixed `clamp(84px, 30vw, 150px)`
  left a 117px pill holding a 32px input on a phone.

## Tried and ruled out
- Styling `.navbar__search-input` with a negative margin to slide it under the
  lens. It works, but the plugin's own responsive width rules make it fragile at
  577px and 997px. The click module is stable at every width.
- Making the hamburger and close 44px by padding only. The icon leaves the
  page's 16px gutter; `margin-inline-start: -10px` keeps the rule on the gutter
  while the box grows.

## Watch out
- `@easyops-cn/docusaurus-search-local` loads its stylesheet after `custom.css`.
  A rule as specific as the plugin's loses, so the keyboard hint needs a `body`
  prefix to stay hidden below 997px. The plugin hides it itself only below 576px.
- The drawer opens on the docs sidebar (`navbar-sidebar__items--show-secondary`)
  and shows "Back to main menu" first. That is theme behaviour, not a bug: do
  not hide the back row to make the primary menu appear.
- `npx docusaurus serve` kept serving the old CSS until a fresh browser profile
  was used. A screenshot that shows stale chrome probably hit the browser cache,
  not the build.
