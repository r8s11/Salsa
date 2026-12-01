---
title: DJ Phase 3 reads canonical event links and keeps booking recipients private
author: R8S
date: 2026-12-01
branch: main
id: l-7c219761
scope: repo
status: active
src: agent
touches:
  - ".github/copilot-instructions.md"
  - ".opencode/opencode.json"
  - ".opencode/plugins/graphify.js"
  - AGENTS.md
  - Findings.md
  - deno.lock
  - design/components/README.md
  - docs/user-guides/djs.md
  - index.html
  - package-lock.json
---

## Decided
- DJ performances read only event_djs links of approved events through public_dj_performances; nothing is inferred from bios or names, so linking or unlinking updates the profile on the next read.
- A weekly event is one row that stays upcoming for the calendar's 12-week window (first date plus 12 repeats), shown once with its next local date.
- Booking inquiries go to the verified owner's private account email via the dj-booking-inquiry Edge function (service-role RPC returns the address only to it) and into an owner-only inbox; owners opt in; admins cannot read them.
- Residency verification is administrator-only and audited; any owner change resets it.

## Tried and ruled out
- Expanding weekly events into one row per occurrence: floods the profile and duplicates the calendar.
- Reusing RSVP rate-limit secrets for bookings: separate DJ_BOOKING_* secrets keep the features independent.

## Watch out
- Production has Phase 1 and 2 applied outside db push; schema_migrations stops at 20261122000000. Apply Phase 3 the same way or record all three before using supabase db push.
- In headless smoke runs the page scroll animates after focus; wait before screenshots or the confirmation looks off-screen.
