---
title: DJ booking select needs a custom bezel for its WebKit target size
author: R8S
date: 2026-12-03
branch: main
cost: { minutes: 2, tokens: 177344 }
id: l-5844330f
scope: repo
status: active
src: agent
touches:
  - Findings.md
---

## Decided
Keep the native Event type select and its keyboard behavior; use the DJ directory's token-colored chevron styling when removing the native bezel.

## Tried and ruled out
The booking field's existing min-height alone was 25px in WebKit at 390px. With appearance: none it measured 44.39px.

## Watch out
Click the actual fragment link after making its heading focusable with tabindex=-1. In WebKit the booking heading received focus and Tab moved to Your name, without custom navigation handlers.
