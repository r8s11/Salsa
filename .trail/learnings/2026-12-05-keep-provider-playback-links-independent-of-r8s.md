---
title: Keep provider playback links independent of instructor video iframes
author: R8S
date: 2026-12-05
branch: main
id: l-6d1cc733
scope: repo
status: active
src: agent
touches:
  - src/features/entities/components/profiles/instructor/sections/ProfileSections.tsx
  - src/features/entities/components/profiles/instructor/InstructorProfileView.test.tsx
---

## Decided
- In `ProfileSections.tsx`, keep a direct provider watch link available before, during, and after opening the inline player.
## Tried and ruled out
- Do not hide an iframe based on `error` or treat `load` as success. Browsers withhold iframe errors and can emit load for a blocked frame.
## Watch out
- YouTube requires playback client identification. Use `strict-origin-when-cross-origin`; `no-referrer` can make otherwise playable videos fail.
