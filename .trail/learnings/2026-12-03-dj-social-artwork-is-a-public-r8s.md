---
title: "DJ social artwork is a public prerender asset, not a native-share attachment"
author: R8S
date: 2026-12-03
branch: main
cost: { minutes: 4, tokens: 163616 }
id: l-8ec2d645
scope: repo
status: active
src: agent
touches:
  - scripts/prerender-routes.mjs
  - scripts/dj-share-sleeve.mjs
  - docs/operations/seo-and-itineraries.md
---

## Decided
Emit the DJ sleeve JPEG with the static route so link crawlers can fetch it without JavaScript. Leave canonical Web Share and clipboard URLs alone.

## Tried and ruled out
The event poster renderer is a client export and cannot serve a JPEG to a crawler on a static profile URL. Do not download arbitrary profile URLs in CI.

## Watch out
Only the DJ’s processed public bucket on the configured project is eligible for the picture. Other URLs use the illustrated sleeve. A correct prerender does not prove a messaging app refreshed its cached preview.
