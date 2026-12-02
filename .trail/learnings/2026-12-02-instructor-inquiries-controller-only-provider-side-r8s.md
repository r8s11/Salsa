---
title: "Instructor inquiries: controller-only provider side and one transition function"
author: R8S
date: 2026-12-02
branch: main
id: l-ed17acd6
scope: repo
status: active
src: agent
touches:
  - ".github/workflows/azure-static-web-apps-lemon-stone-01afe980f.yml"
  - Findings.md
  - README.md
  - scripts/artist-rsvp-acceptance/verify.mjs
  - scripts/import-ics.mjs
  - src/features/entities/components/EntityDirectorySearch.tsx
  - src/features/events/components/event-modal/EventModal.test.tsx
  - src/features/submit-event/hooks/useSubmitEventForm.ts
  - src/features/workspaces/components/WorkspaceFrame.tsx
  - src/pages/BulkFlyerImportPage.css
---

## Decided
- Session 104 stores instructor inquiries in instructor_inquiries/_messages/_events with RLS on and RPC-only access. Provider authority is instructor_inquiry_provider_role: the verified controller (instructors.controller_user_id) who is also an active owner with an active account. Session 107 extends that one function for delegates.
- Every status change goes through instructor_inquiry_transition (row lock, matrix, one event per change); refused moves raise 55000. No-right and missing inquiries both raise P0002 "Inquiry not found.".
- No RPC returns an email address; guest emails stay in the table for session 105.
## Watch out
- Accept vs cancel can both succeed (accepted -> cancelled is legal), so concurrency tests use decline vs cancel.
- The submit dedupe uses email_key; callers must hash the lower-cased email.
