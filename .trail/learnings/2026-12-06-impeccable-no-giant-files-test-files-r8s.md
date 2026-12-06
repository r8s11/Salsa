---
title: "impeccable no-giant-files: test files ignored, design exports counted"
author: R8S
date: 2026-12-06
branch: main
id: l-8a552a73
scope: repo
status: active
src: agent
touches:
  - ".env.example"
  - scripts/artist-rsvp-acceptance/verify.mjs
  - src/components/layout/public/Header.css
  - src/components/layout/public/Header.tsx
  - src/components/marketing/Hero.css
  - src/components/marketing/Hero.tsx
  - src/features/admin/components/events/AdminEventEditor.tsx
  - src/features/admin/pages/AdminEventsPage.tsx
  - src/features/calendar/Calendar.css
  - src/features/calendar/Calendar.tsx
---

## Decided
The impeccable `no-giant-files` foundation counts only hand-written source: test files, `supabase/` SQL and `design/support.js` are ignored, so a >1,000-line test never fails it.
Design-tool exports under `design/` ARE counted (`standalone-source.html`, `pp-offline.dc.html`, `Salsa Segura *.dc.html`, `image-slot.js`), so the item still fails until those move out of the repo or get split.
## Watch out
`design/*.dc.html` are standalone canvas exports; extracting their inline CSS/JS breaks the single-file preview, so splitting them is the wrong fix — moving them to `../marketing/Salsasegura/` is.
## Follow-up
The design exports left the repo on 2026-12-06: all `design/*.dc.html`, `standalone-source.html`, `image-slot.js`, `support.js` and `_ds/` moved to `../marketing/Salsasegura/design-exports/` (they share `./support.js`, `image-slot.js`, `_ds/` and each other's `dc-import` paths, so they had to move as one bundle). `impeccable foundations` then reports `no-giant-files: checked`.
