---
title: Bulk flyer skip keeps its upload so the batch can undo it
author: R8S
date: 2026-12-10
branch: main
id: l-314d7119
scope: repo
status: active
src: agent
touches:
  - src/features/flyer-import/BulkFlyerImportPage.css
  - src/features/flyer-import/BulkFlyerImportPage.test.tsx
  - src/features/flyer-import/BulkFlyerImportPage.tsx
  - src/features/flyer-import/bulk-flyer/model.ts
---

## Decided
Skipping a flyer in the bulk importer keeps the uploaded object and the row draft so Undo can restore both without a second upload. Only the most recent skip is undoable.
The undo path closes on save (skipped uploads are removed then) and on unmount (the existing temporaryUrls cleanup). A skipped row is never sent by save.

## Watch out
FlyerRow.state was split into FlyerRowState so `skippedFrom: FlyerRow["state"] | null` could live on FlyerRow without a circular indexed access. Tests that expect `removeEventFlyer` at skip must now expect it at save or unmount instead.
