---
title: "Gate focus moves on the view React has committed, not on a frame callback"
author: R8S
date: 2026-12-09
branch: main
id: l-9de99d7c
scope: repo
status: active
src: agent
touches:
  - calendar-redesign-mobile-v3.webp
  - calendar-redesign-mobile.webp
  - calendar-redesign-v2.webp
  - calendar-redesign-v3.webp
  - calendar-redesign.webp
  - docs/plans/phases-through-100.md
---

## Decided

- Directory focus after "See all" and after Back is a `focusRequest` applied in an effect, gated on the view it names: results only when `search.kind` is set, the hub only when `!active`. React Router commits navigations in a transition, so focusing as soon as the click handler sets state targets the old view.

## Tried and ruled out

- `requestAnimationFrame` right after `submitSearch`: the callback ran before the transition committed, focused the sections region that React then unmounted, and focus ended on `body` — the bug the session was meant to fix.

## Watch out

- `.entity-directory__results` is rendered by both the sections view and the narrowed results view, so `querySelector` cannot tell them apart; `search.kind` is the discriminator.
- `EntityDirectoryResults` still carries `aria-live="polite"` on the whole results region even though commit 99f5da5 recorded dropping it. Fixing that re-announces nothing per card, so it needs its own change, not a drive-by.
