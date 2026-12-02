---
title: Lineup credits reuse event_djs for DJ performances and block removed identities in insert triggers
author: R8S
date: 2026-12-02
branch: main
id: l-14e6df2f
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
  - src/features/events/components/EventEntityLinks.css
  - src/features/events/components/event-modal/EventModal.test.tsx
  - src/features/events/components/event-modal/EventModal.tsx
  - src/pages/BulkFlyerImportPage.css
---

## Decided
- A credit is (event, role, participant): a DJ listing in the DJ role stays the one `event_djs` row; every other credit is `event_credits`. `accepted_at` is null for a listed credit, so public copy never implies acceptance.
- Removal by a listing's representative records `event_credit_removals`; BEFORE INSERT triggers on event_djs, event_instructors, event_artists and event_credits return NULL for that identity, so editors, admin links, listing approvals and imports silently skip it instead of failing.
- After a removal, `event_credit_add` returns 'invited' and stores a private `event_credit_invites` row; only `event_credit_accept_invite` by the representative clears the removal and restores credits, across the artist record and its linked DJ/instructor identities.
- Name-only credits attach to a listing only through moderator `event_credit_reconcile` (audited).

## Watch out
- A generic trigger function cannot read `new.dj_id` for other tables; read the column via `to_jsonb(new) ->> <column>`.
- `public_event_lineup` is the public read; `event_credits` has no direct client access. Poster/editor credit UI and the representative inbox belong to session 56.

In the code: `supabase/migrations/20261202020000_event_lineup_credits.sql`, `src/features/events/components/EventLineup.tsx`, case K53 in `scripts/artist-rsvp-acceptance/verify.mjs`.
