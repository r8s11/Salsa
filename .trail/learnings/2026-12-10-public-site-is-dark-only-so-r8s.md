---
title: "Public site is dark-only, so theme-color follows the admin desk, not the phone's scheme"
author: R8S
date: 2026-12-10
branch: main
id: l-ce658a91
scope: repo
status: active
src: agent
touches:
  - index.html
  - src/components/layout/public/Footer.css
  - src/layouts/AdminLayout.test.tsx
  - src/layouts/AdminLayout.tsx
  - src/styles/global.css
---

## Decided
Session 156 put viewport-fit=cover in index.html and left one meta[name="theme-color"] holding #0b1326. AdminLayout repaints it to #f8fafc while the shell's data-theme is light, via a MutationObserver on .admin-shell, and restores the previous value on unmount.

## Tried and ruled out
A pair of media-scoped theme-color metas ((prefers-color-scheme: dark) and light). Rejected: the public site is dark-only, so a light phone would get a pale browser bar over a navy page.

## Watch out
Headless Chrome reports env(safe-area-inset-*) as 0, so safe-area padding cannot be measured there. Measure geometry at 390 with CDP Emulation.setDeviceMetricsOverride mobile:true (desktop 390px width clips the hero and is not a real overflow).
