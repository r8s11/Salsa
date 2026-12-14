# Idempotency and reversals

## Purpose

State how a repeated write stays safe, and how an undo is recorded. Use it before
you add a create, a decision or an undo path.

## Scope

Covers retries, duplicates, version checks and reversals. It does not cover
delivery retries, which belong to
[notification-contract.md](notification-contract.md).

## Rules

1. Every create path has a natural key and a unique index. Examples: one pending
   request per `(entity, user)`, one credit per `(event, role, identity)`, one
   message per `client_key`.
2. On conflict with the same intent, return the stored outcome. Do not raise a
   duplicate error for an honest retry.
3. For edits, compare a `revision` or `version` in the `where` clause. A mismatch
   writes nothing and returns `40001`.
4. A repeated decision by the same actor returns the stored outcome. A decision by
   a different actor returns "already decided". Keep each workflow's existing
   choice: the credit path returns `already_decided`; the claim path raises
   `23514`.
5. A retry must not append a second history row. Key the history by revision or by
   `(workflow, intent)`.
6. A reversal keeps the original fact and adds its own time. Never delete the
   original row and never overwrite its timestamp.
7. A derived display state, such as `removed`, is computed on read and never
   stored in the status column.

### Reversal precedents

| Fact | Reversal | Keeps |
| --- | --- | --- |
| Check-in | Reversal columns and time | The attendee row and its first time |
| Participation credit | `event_credit_removals` row | The original request and decision |
| Artist–DJ link | Unlink clears the link and withdraws pending rows | The link request history |
| RSVP confirmation | A new confirmation state with version fields | The earlier confirmation |
| Hide a comment | Status change by the owner or a moderator | The comment row |
| Feature an event | `set_event_featured(..., false)` | The event row |

## Existing implementation references

| Topic | Source |
| --- | --- |
| Create request IDs | `20261205190000_event_create_request_ids.sql` |
| Inquiry message `client_key` | `20261202080000_instructor_inquiries.sql` |
| Affiliation revision and `40001` | `20261205120100_school_instructor_relationships.sql` |
| Credit request and removal | `20261202030000_event_join_requests.sql`; `20261205170000_my_credit_request_removed_status.sql` |
| Link request withdrawal | `20261202070000_dj_artist_profile_links.sql` |
| Attendance reversal | `20260831000000_phase5_host_attendance.sql` |
| RSVP version fields | `20261114235900_artist_workshop_rsvp.sql` |
| Idempotent approval retry | `docs/operations/integrity-verification.md` → **Submission lifecycle** |
| Shared conventions | `docs/operations/workflow-lifecycle-contract.md` §4.3, §4.6 |
| Reversal rules | same document §4.4 and §6 |

## Verification status

The named migrations were read or listed on 2026-12-12. The approval retry
statement comes from `docs/operations/integrity-verification.md`. No retry or
reversal was executed.

## Related sessions

406 owns this contract. Consumers: 128, 136, 214, 246, 258, 268, 269, 400, 412.

## Ownership

Session 406. A new reversal path updates the precedents table.

## Known gaps

- No shared request-ID convention covers every create RPC. Confirm the key before
  you retry.
- No concurrency test exists for two approvals, approve-withdraw, two RSVPs for the
  last place, or two check-ins. See
  [test-scenario-catalog.md](test-scenario-catalog.md) P1.
- `approve_event_submission` locking is unverified. Do not assume a second call
  is refused.
- The claim path and the credit path return different codes for "already
  decided". This is accepted, not yet unified.

## Last verification date

2026-12-12.

## Session 406 verification (2026-12-13)

Verified by filename/grep: `20261205190000_event_create_request_ids.sql` (event create request ids), `20261109000200_host_check_in_reversal.sql` (check-in reversal preserves history). Guarded-write inventory beyond these names was not re-read this pass; do not assume a shared request-id convention covers every create RPC. Remaining gaps unchanged: no concurrency test for double approval/RSVP/check-in; `approve_event_submission` locking unverified.

## Write table (session 406, 2026-12-13)

| Operation | Natural key | Guard | Stored outcome | Replay behaviour |
| --- | --- | --- | --- | --- |
| Create event (organizer) | `event_create_requests (actor_id, request_id)` | advisory lock on actor + request id, then lookup | created `event_id`, `rpc` name | same request id returns the same event id |
| Create event (desk) | `event_create_requests (actor_id, request_id)` | same lock and lookup | created `event_id` | returns the same event id |
| Publish event (member) | `events (posted_by, post_request_id)` partial unique | advisory lock, then lookup by request id | the event row | returns the same event id |
| Inquiry message | `instructor_inquiry_messages (inquiry_id, client_key)` unique | lookup by client key before insert | the message row | a repeated key returns the stored message |
| Office-hour window counter | `(scope, key, window_start)` | `on conflict ... do update` with a least() cap | attempts count | increments once per conflict, capped |
| RSVP notification | `artist_rsvp_notifications.idempotency_key` unique | `on conflict (idempotency_key) do nothing` | one notification | no second notice |
| RSVP submit | `artist_event_rsvps (event_id, email)` unique plus abuse counters | upsert and counter window | the RSVP row with version fields | a repeat keeps one row and bumps the version |
| Affiliation edit | `school_instructor_relationships.revision` | version in the `where` clause | the new revision | a stale version writes nothing and returns `40001` |
| Credit request | partial unique `(event_id, role, listing_id)` / `(event_id, role, requested_by)` where pending | `on conflict ... do update` or `do nothing` | the request row | a repeat decision by the same actor returns the stored outcome; a different actor gets "already decided" |
| Credit award | `event_credits (event_id, role, personal_requester_id)` partial unique | `on conflict ... do nothing` | the credit row | a second award inserts nothing |
| Credit reversal | `event_credit_removals` row keyed by the credit | delete of the derived removal on restore | the removal row plus the original credit | the original request and decision stay |
| Check-in | `event_check_ins (attendee_id, event_id)` | reversal columns | the check-in with `reversed_at`/`reversed_by` | a reversal keeps the first time |
| Founder/inquiry email delivery | outbox idempotency key | see [notification-delivery-contract.md](../operations/notification-delivery-contract.md) | provider id or error | no duplicate send |

## One rule per class

- **Create:** a client request id is the natural key; a retry with the same id returns the stored id, never a second row.
- **Award:** the award's identity is `(event, role, identity)`; a second award is a no-op, never a duplicate.
- **Reversal:** keep the original fact and add a reversal row or columns with their own time; never delete or overwrite.

## Writes with no idempotency guard

- `instructor_offer_save` with `p_offer_id` null: a retried double submit creates two offers (no client key). The 30-offer cap is the only limit.
- `save_instructor` / unsave: already idempotent by the composite primary key, but the client has no retry token beyond that.
- Profile field updates (`update_own_profile`): last-write-wins, no version check.

## Smallest shared helper

The create paths repeat the same three steps: advisory lock on `(actor, request id)`, lookup the request store, insert when absent. The smallest shared interface is a request-store lookup and insert used by `organizer_create_event`, `save_event_with_entities` and `member_publish_event` (three existing consumers). It is proposed, not built, because no reproduced defect exists yet.
