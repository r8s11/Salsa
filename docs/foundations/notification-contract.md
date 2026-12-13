# Notification contract

## Purpose

State how an email, an in-app notice or a reminder is created and sent. Use it
before you add a sender, a new notice type or a digest.

## Scope

Covers in-app notices and outbox delivery. It does not cover the consent rule for
each message class, which is
[consent-and-revocation.md](consent-and-revocation.md).

## Rules

1. Enqueue in the transaction that causes the notice. Never send inside it.
2. Give every enqueue a unique `idempotency_key` or collapse key. A retry must not
   create a second row.
3. Store the facts needed to render the message. Do not store a rendered body.
4. Claim with `for update skip locked`, set a lease token and expiry, and cap
   attempts. The existing outboxes use 5 attempts and a 23-hour cutoff.
5. Recheck eligibility at claim time: account active, entity active, consent on,
   subject not closed or reversed. Suppress instead of sending.
6. On revocation, suppress pending and leased rows for the affected subject or
   category in the same transaction.
7. Reuse the outbox that matches the message class. Transactional reminders and
   opt-in notices have different consent rules. Do not add a third outbox.
8. A read path returns only the caller's rows. Reads go through an RPC, not a
   direct table select.

### In-app notice shape

`public.notifications` stores `user_id`, `type`, `dj_id`, `actor_id`,
`subject_id`, `count`, `collapse_key`, `created_at` and `read_at`. The type check
lists only `dj_new_follower`, `dj_guestbook_comment`, `dj_booking_inquiry` and
`followed_dj_upcoming`. A partial unique index on `(user_id, collapse_key)` where
the row is unread collapses repeated notices. The table is revoked from `public`,
`anon` and `authenticated`; `my_notifications(limit, before, before_id)` is the
keyset-paginated read.

A new notice type must widen the check constraint, not bypass it.

## Existing implementation references

| Topic | Source |
| --- | --- |
| In-app table, triggers, read RPC | `20261201160000_notifications.sql` |
| DJ notification emails | `20261201170000_dj_notification_emails.sql` |
| Member notification categories | `20261205150000_member_notification_categories.sql` |
| Instructor announcement and availability | `20261210030000_instructor_announcement_and_availability_notifications.sql` |
| Weekly member digest | `20261110000000_member_weekly_digest.sql` |
| Inquiry outbox and expiry | `20261202090000_instructor_inquiry_links.sql` |
| Submission email | `supabase/functions/send-submission-email/`; `docs/operations/event-submission-email-notifications.md` |
| Admin submission notices | `docs/operations/automatic-submission-admin-notifications.md` |
| Preferences and unsubscribe | `docs/operations/notification-preferences.md` |
| Outbox conventions | `docs/operations/workflow-lifecycle-contract.md` §4.7 |

## Verification status

The in-app table, its triggers and the read RPC signature were read on
2026-12-12. The outbox conventions and attempt limits come from the workflow
contract. No message was sent.

## Related sessions

403 owns this contract. Consumers: 124, 129, 214, 403, 404, 411, 413.

## Ownership

Session 403. A new sender updates this table.

## Known gaps

- No single inventory lists every sender, its message class and its consent rule.
  Session 403 produces it.
- The date of the older runbooks (submission and admin notices) is not rechecked
  here. Treat their steps as dated.
- No verified retention period exists for read notices or sent outbox rows.
- No test proves a revoked consent suppresses a leased row.
- Push, SMS and in-product toasts are not implemented. Do not describe them as
  available.

## Last verification date

2026-12-12.

## Session 403 verification — sender inventory (2026-12-13)

Inspected `supabase/functions/` and migration filenames; no sender added or changed. Edge functions: `send-submission-email`, `send-member-digest`, `dj-notification-emails`, `instructor-inquiry-notifications`, `artist-rsvp-notifications`, `send-auth-email`, `send-founder-welcome-email`, `member-email-unsubscribe`. Migrations: `20261201160000_notifications` (in-app + `my_notifications` RPC), `20261201170000_dj_notification_emails`, `20261110000000_member_weekly_digest`, `20261205150000_member_notification_categories`, `20261210030000_instructor_announcement_and_availability_notifications`, `20260904000000_founder_request_admin_notifications`. Acceptance mapping: transactional senders (submission, auth, founder) are separate from category-gated member mail above; all reuse the enqueue-then-claim rules. Remaining gaps unchanged: no executed retry/revocation test, retention unverified, older runbooks dated.
