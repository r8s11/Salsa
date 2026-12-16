---
title: "File field intake: decode before staging, revoke previews"
author: R8S
date: 2026-12-15
branch: main
id: l-73f886d7
scope: repo
status: active
src: agent
touches:
  - src/features/admin/entities/components/AdminEntityImageField.tsx
---

AdminEntityImageField now accepts drop and paste as well as the picker, previews the staged file through URL.createObjectURL, and decodes it with createImageBitmap before calling onFile.
Decided: decode first, stage second. A renamed PDF or corrupt PNG fails validation before it reaches the parent's upload state, and the previous staging stays intact while the error shows.
Decided: the object URL is owned by the field, kept in a ref, revoked when a new selection replaces it and on unmount. The parent still only sees the File, so useAdminEntityImage did not change.
Watch out: createImageBitmap is absent in jsdom and some old browsers. decodeImage returns null there instead of failing, so MIME and size validation remain the only gate in tests.
Watch out: a rejected file must not clear the staged preview. Test 'rejects a file that fails validation and keeps the previous staging' pins it.
