---
title: "Members publish events directly with server-stamped authorship, separate from the submission auto-publish path"
author: R8S
date: 2026-12-02
branch: main
id: l-c3f9c45e
scope: repo
status: active
src: agent
touches:
  - ".github/workflows/azure-static-web-apps-lemon-stone-01afe980f.yml"
  - README.md
  - scripts/artist-rsvp-acceptance/verify.mjs
  - scripts/import-ics.mjs
  - src/features/events/api/eventsRepo.ts
  - src/features/events/model/types.ts
  - src/pages/BulkFlyerImportPage.css
  - src/pages/BulkFlyerImportPage.test.tsx
  - src/pages/BulkFlyerImportPage.tsx
  - src/pages/UserEventEditPage.test.tsx
---

## Decided
- A member's own post is one approved `events` row written by `member_publish_event`, not an `event_submissions` row that gets materialized. Owner edits go through `member_update_event`, matched on `events.posted_by`, never on `submitter_id` or display name.
- Retry safety is the pair (posted_by, post_request_id): the client sends a request id, and a repeat returns the first event whatever its status. A taken-down event therefore stays archived on retry.
- The path needs an active account, a confirmed email and the current responsibility acknowledgement. It ignores `registered_auto_publish_enabled` and needs no organizer, artist or DJ membership.
- source_type stays `user_submission` so `admin_take_down_event` can still remove these events.

## Tried and ruled out
- Reusing `publish_own_event_submission`: it is gated by the off-by-default switch and a submission-based daily quota, keeps weekly events pending, and its approval trips the submitter update guard unless the private gate row is written.

## Watch out
- `posted_by` and `post_request_id` are refused on direct client writes by the `events_guard_member_authorship` trigger; only SECURITY DEFINER writers may set them.
- Weekly recurrence is refused on this path until the school timetable sessions add recurrence plus exceptions.

In the code: `supabase/migrations/20261202000000_member_event_publish.sql`, `src/pages/UserEventEditPage.tsx`, case K50 in `scripts/artist-rsvp-acceptance/verify.mjs`.
