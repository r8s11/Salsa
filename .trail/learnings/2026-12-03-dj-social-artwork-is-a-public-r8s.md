---
title: "DJ social artwork is a public prerender asset, not a native-share attachment"
author: R8S
date: 2026-12-03
branch: main
cost: { minutes: 8, tokens: 327232 }
id: l-8ec2d645
scope: repo
status: active
src: agent
touches:
  - scripts/prerender-routes.mjs
  - scripts/dj-share-sleeve.mjs
  - docs/operations/seo-and-itineraries.md
  - src/components/marketing/Hero.tsx
  - src/pages/UserEventEditPage.tsx
---

## Decided
Emit the DJ sleeve JPEG with the static route so link crawlers can fetch it without JavaScript. Leave canonical Web Share and clipboard URLs alone.
Hide `.floating-city-pill` below 640px in `FloatingCityPill.css`. At 390px it sat over profile cards and form fields, and the sticky header's compact city trigger (44px) plus the dock's badge already give the same reach and context. Tablet and desktop keep the pill.
Footer tightening on phones changes only gaps and padding in `Footer.css`; every link keeps its 44px target.

## Tried and ruled out
The event poster renderer is a client export and cannot serve a JPEG to a crawler on a static profile URL. Do not download arbitrary profile URLs in CI.
Moving the pill or hiding it while a field is focused: both need script and still cover date rows while reading.

## Watch out
Only the DJ’s processed public bucket on the configured project is eligible for the picture. Other URLs use the illustrated sleeve. A correct prerender does not prove a messaging app refreshed its cached preview.
Edits under `src/` on this USB drive are not always picked up by Vite's transform cache: a page kept the old CSS until the dev server was restarted. Restart it before trusting a measurement.
