---
title: Instructor teaching uses sibling RPCs and an admin-set controller
author: R8S
date: 2026-12-02
branch: main
id: l-d15efff0
scope: repo
status: active
src: agent
touches:
  - ".github/workflows/azure-static-web-apps-lemon-stone-01afe980f.yml"
  - Findings.md
  - README.md
  - scripts/artist-rsvp-acceptance/verify.mjs
  - scripts/import-ics.mjs
  - src/features/entities/EntityPages.test.tsx
  - src/features/entities/components/EntityDirectorySearch.tsx
  - src/features/entities/components/InstructorProfile.tsx
  - src/features/entities/entitiesRepo.ts
  - src/features/events/components/event-modal/EventModal.test.tsx
---

## Decided
- Session 102 added instructor offers/hours/intake as new tables and RPCs (instructor_teaching_manage, instructor_offer_save, instructor_hours_save, instructor_intake_set, public_instructor_teaching) instead of patching entity_workspace/public_entity_detail, keeping existing contracts and public_instructors untouched.
- Inbox/intake authority is instructors.controller_user_id, set only by admin_instructor_controller_set. Owner/manager/editor never open intake; admin may pause but not open. Changing the controller resets intake to off.
- Hours store ISO weekday windows in one IANA zone; overnight input is split server-side, ends at midnight store as 24:00.
## Watch out
- Unknown price is null (UI "Price not listed"); public price is all-or-none.
- Levels are stored in canonical order (beginner..all_levels).
