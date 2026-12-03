---
title: Instructor inquiry screens share one thread component and keep search criteria out of the URL
author: R8S
date: 2026-12-03
branch: main
id: l-8eed7da2
scope: repo
status: active
src: agent
touches:
  - ".github/workflows/azure-static-web-apps-lemon-stone-01afe980f.yml"
  - AGENTS.md
  - Findings.md
  - README.md
  - docs/plans/phases-through-100.md
  - scripts/artist-rsvp-acceptance/verify.mjs
  - scripts/import-ics.mjs
  - src/app/App.tsx
  - src/features/admin/components/shell/AdminSidebar.tsx
  - src/features/entities/EntityPages.test.tsx
---

## Decided
- Guest, member and desk conversations all render `InquiryConversation` with an `InquiryAdapter` (side, key, read, reply, optional setStatus/cancel) in `src/features/instructor-inquiries/`. Session 107 extends the adapter for delegates instead of adding a second thread view.
- The directory passes lesson criteria to `/i/:slug` in router history state, not the query string, so the search never lands in shared links or page-view analytics. The form preselects service, style, level, format and date only; the searched time is not copied because it is read in the metro's zone, not the student's.
- A reply draft keeps one `client_key` until it is sent or edited, so a retry after a lost response cannot store the message twice.
- Missing, foreign and expired threads all show one "This conversation isn't available" state (P0002, 22P02 and guest `invalid`); desk pages pass `denied` to `WorkspaceFrame` so a non-member sees the same state.
## Watch out
- WebKit ignores min-height on native selects; use `appearance: none` with the drawn chevron (as `EntityDirectoryPage.css` does) or selects measure 25px.
- WebKit date and time inputs focus internal sub-fields, so `:focus-visible` never matches the input; outline them with `:focus-within`.
- In the eval WebKit browser only the most recently opened tab renders; background tabs never finish loading. Drive role switches in one tab by swapping `sb-localhost-auth-token`, and take full-page screenshots (viewport shots paint blank).
- The harness has no notification scheduler: call `/__inquiry-mail?dispatch=1` after a reply to send notices; `?fail=1|0` toggles the stub sender.
