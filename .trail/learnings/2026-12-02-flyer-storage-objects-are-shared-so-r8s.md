---
title: "Flyer storage objects are shared, so only delete one no other event or series still shows"
author: R8S
date: 2026-12-02
branch: main
id: l-daf8c181
scope: repo
status: active
src: agent
touches:
  - ".github/workflows/azure-static-web-apps-lemon-stone-01afe980f.yml"
  - README.md
  - scripts/artist-rsvp-acceptance/verify.mjs
  - scripts/import-ics.mjs
  - src/features/admin/components/events/AdminEventEditor.flyerRecovery.test.tsx
  - src/features/admin/components/events/AdminEventEditor.tsx
  - src/features/admin/pages/AdminEventsPage.test.tsx
  - src/features/admin/pages/AdminEventsPage.tsx
  - src/features/events/model/eventFlyers.ts
  - src/pages/BulkFlyerImportPage.css
---

## Decided
- Duplicated events and series defaults reuse the same flyer URL, and the storage path names only the first event, so path ownership cannot tell whether an object is still in use.
- Before deleting a replaced or removed flyer, check the series image and every loaded event with `flyerInUseElsewhere`; leave the object when any of them still shows it.
- The admin events list quick Replace swaps only the primary flyer and keeps the secondary flyers in order.

## Tried and ruled out
- Writing only `image_url` on replace: the database trigger then rewrites `image_urls` to one item, silently dropping the event's other flyers.

## Watch out
- The check only sees events the page has loaded; an unloaded duplicate can still lose its image. A server-side reference check would close that gap.

In the code: `src/features/events/model/eventFlyers.ts` (`flyerInUseElsewhere`), `AdminEventEditor.tsx` save cleanup, `AdminEventsPage.tsx` `handleFlyerFileChange` and `confirmRemoveFlyer`, trigger in the `image_urls` migration.
