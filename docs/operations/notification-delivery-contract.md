# Notification delivery contract

One contract for every in-app notice and email Salsa Segura sends, so a new
reminder reuses an existing outbox instead of adding a sender. This is an audit
and a contract: no sender was added and no mail was sent. The preference rules
live in [notification-preferences.md](notification-preferences.md), and the
general rules in [notification-contract.md](../foundations/notification-contract.md).

## Required outbox fields and states

Every outbox row carries:

| Field | Meaning |
| --- | --- |
| subject or recipient | who the message is for, resolved at claim time |
| facts to render | the ids and values the message needs; never a rendered body |
| idempotency or collapse key | a retry never creates a second row |
| `attempts` | capped; the outboxes use 5 attempts |
| `next_attempt_at` | the due time; a lease sets it forward |
| lease `token` | opaque, returned by claim, required by finish |
| lease expiry | a crashed worker's row becomes due again after it |
| `status` | pending, leased or in flight, sent, suppressed, failed |
| provider id or error | delivery evidence, never a message body |

The lifecycle is: enqueue in the transaction that caused the message →
due → claim (`for update skip locked`, lease token and expiry) → eligibility
recheck → send → finish with the token.

## The outboxes and their workers

| Outbox table | Worker (edge function) | Entry-point RPCs | Class |
| --- | --- | --- | --- |
| `artist_rsvp_notifications` | `artist-rsvp-notifications` | `artist_rsvp_notifications_due`, `artist_rsvp_notification_claim` | category-gated member mail |
| `dj_notification_emails` | `dj-notification-emails` | `dj_notification_emails_due`, `dj_notification_email_claim`, `dj_notification_email_allowed`, `dj_notification_email_finish` | category-gated (DJ preference) |
| `instructor_inquiry_notifications` | `instructor-inquiry-notifications` | `instructor_inquiry_notifications_due`, `instructor_inquiry_notification_link_inquiries`, `instructor_inquiry_notification_claim`, `instructor_inquiry_notification_allowed`, `instructor_inquiry_notification_finish` | category-gated (instructor recipient) |
| `member_engagement_notifications` | `send-member-engagement` | `member_engagement_enqueue`, `member_engagement_due`, `member_engagement_claim`, `member_engagement_allowed`, `member_engagement_finish` | category-gated member mail |
| `member_digest_deliveries` | `send-member-digest` | `member_digest_due`, `member_digest_claim`, `member_digest_allowed`, `member_digest_prepare`, `member_digest_finish` | category-gated digest |
| `admin_analytics_notification_deliveries` | `admin-analytics-monitor` | `admin_analytics_due_deliveries`, `admin_analytics_claim_delivery`, `admin_analytics_delivery_allowed` | operator alerts (admin preferences) |
| `founder_request_notification_attempts` | `send-founder-invitation`, `send-founder-welcome-email` | `claim_founder_request_notification_attempt`, `complete_founder_request_notification_attempt`, `claim_founder_welcome_email`, `complete_founder_welcome_email` | transactional |
| `event_registration_notifications` | `event-registration-notifications` | `event_registration_notifications_due`, `event_registration_notification_claim`, `event_registration_notification_finish` | transactional |

The submission email (`send-submission-email`, `claim_submission_email_attempt`,
`complete_submission_email_attempt`) and auth email (`send-auth-email`) follow
the same enqueue-claim-finish shape but are transactional and are not one of
the seven member outboxes. The in-app notice is `public.notifications`, read
through `my_notifications(limit, before, before_id)`; it is not an outbox.

## Transactional mail versus category-gated mail

- **Transactional** (submission receipt, auth, founder invitation and welcome,
  admin submission notices): sent regardless of marketing category. They still
  honor account status, suppression and a hard bounce.
- **Category-gated** (DJ notices, instructor inquiry notices, member
  engagement, weekly digest, artist RSVP): a message goes out only when the
  recipient's category preference is on. The gate is rechecked at claim time,
  not only at enqueue.

## One preference rule

`member_notification_eligible(profile_id, category)` is the single gate for
member category mail, backed by `member_notification_preferences` and the
per-message tokens in `member_notification_tokens`. DJ mail uses
`dj_notification_email_pref(type)`, and operator alerts use the admin
analytics preferences. A category maps to exactly one outbox; a new message
joins an existing category or proposes one, never a new sender.

## Suppression, tokens and lease recovery

- **Suppression:** an unsubscribe (`member_notification_unsubscribe`,
  `member_email_unsubscribe`) or a provider suppression sets the affected rows
  to suppressed and stops pending and leased rows for that subject or
  category. Eligibility is rechecked after claim and before send.
- **Tokens:** the lease token comes from claim and is required by finish, so a
  stale worker never writes a result over a newer lease. Unsubscribe tokens are
  per-recipient rows, not derivable from an email address.
- **Lease recovery:** a claim sets lease expiry and moves `next_attempt_at`.
  If a worker dies, the row becomes due again after the lease; `attempts` caps
  the retries at 5 with a 23-hour cutoff, after which the row is exhausted.

## Duplicated retry logic and the smallest shared interface

Every worker repeats due → claim → allowed → send → finish with its own RPC
names and its own error mapping. The smallest shared interface that would
remove the duplication without changing behavior is:

```
due(limit) -> id[]
claim(id) -> { id, token, payload } | null
allowed(id, token) -> boolean
finish(id, token, status, providerId, failure) -> boolean
```

Each worker keeps its own sender and template; only the four-step loop is
shared. No helper is added here because the audit found no behavior change to
justify it yet.

## Limits

- No executed retry, lease-recovery or revocation test exists yet; the rules
  come from the migration and worker source read here.
- Retention of read notices and sent rows is still unverified.
- Push, SMS and in-product toasts are not implemented and are not part of this
  contract.
