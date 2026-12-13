---
title: "Measure mobile layout with headless Chrome over CDP, not screenshots"
author: R8S
date: 2026-12-13
branch: main
id: l-fa1d9a40
scope: repo
status: active
src: agent
touches:
  - deno.lock
  - docs/plans/phases-archive.md
  - eslint.config.js
  - package.json
  - scripts/artist-rsvp-acceptance/verify.mjs
  - scripts/check-plan.mjs
  - scripts/check-plan.test.mjs
  - scripts/plan-alias.test.mjs
  - scripts/plan-assign.test.mjs
  - scripts/plan-claim.mjs
---

## Decided
- Anonymous mobile audits use Chrome DevTools Protocol over the built-in Node WebSocket: launch headless Chrome with --remote-debugging-port, call Emulation.setDeviceMetricsOverride (390x844, mobile:true, deviceScaleFactor:2), then Runtime.evaluate for getBoundingClientRect numbers and Page.captureScreenshot. No Playwright or Puppeteer dependency is needed.
- Trust element geometry, not screenshot pixels: a --window-size screenshot on this machine renders at device scale 2, so a row at 473 CSS px looks like 946 px in the image and reads as "below the fold" when it is not.
## Tried and ruled out
- Reading visible text from --dump-dom output to judge layout. It cannot tell whether a control sits behind the fixed bottom nav; only rect comparisons can.
## Watch out
- The dev server started with `(cmd &)` dies when that shell exits. Start it with the background process runner, and launch headless Chrome the same way, or the remote-debugging port closes immediately.
- docs/audits and docs/plans/sessions are gitignored by policy; audit records and screenshots stay local, so a handoff must name the paths explicitly or they are lost to the next session.
