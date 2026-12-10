---
title: Submit flyer review reuses the admin panel by passing the live form values
author: R8S
date: 2026-12-10
branch: main
id: l-d7caea78
scope: repo
status: active
src: agent
touches:
  - src/pages/SubmitEventPage.extraction.test.tsx
  - src/pages/SubmitEventPage.tsx
---

## Decided
Public `/submit` and the admin composer share `FlyerExtractionPanel`; the public side only has to pass `imageUrl` (primary flyer URL) and `entered` (live form date/time/venue).
The public flow prefills automatically, so "Differs from your… which is kept" only appears for values typed before extraction or edited after it — that is truthful because prefill never overwrites typed fields.

## Watch out
On the public page the flyer preview URL comes from `flyerItems[0].url`, not `form.image_url` (empty in the submit draft), and the panel is only rendered once that upload has persisted.
