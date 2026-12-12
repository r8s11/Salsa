# Consent and revocation

## Purpose

State how consent is recorded, limited and removed. Use it before you add an
opt-in, a removal path or an expiry.

## Scope

Covers consent for a stated purpose: contact, publication, credit, notices and
messaging. It does not cover authentication or authorization. See
[authorization-contract.md](authorization-contract.md).

## Rules

1. Consent is per purpose. There is no universal consent column, and this contract
   does not add one.
2. Silence is not consent. An absent row means "not granted".
3. A grant is a stored fact with an actor and a time: a confirmation row, an
   accepted invite, a checked flag, an opt-in category.
4. A removal is a new row or a new timestamp. Do not delete the grant that
   explains the history.
5. Revocation takes effect in the same transaction as the removal: pending and
   leased notices for that subject or category are suppressed.
6. Read the removal in every consumer. Examples: a credit shows a derived
   `removed` state, an unlinked profile stops publishing the link.
7. Time limits are explicit. If a grant expires, the expiry is stored, not
   recomputed from the UI.
8. A block is not consent. A block removes an interaction; it does not grant one.

### Consent precedents

| Purpose | Grant | Removal | Notes |
| --- | --- | --- | --- |
| Event credit | Representative accepts an invite | `event_credit_removals` row; derived `removed` state | New consent starts a new request |
| Artist–DJ link | Both profiles approve a link request | Unlink clears the link and withdraws pending rows | No audit row today |
| Guestbook comments | Author posts while the page accepts comments | Hidden by the owner or a moderator | Public read excludes hidden rows |
| Follow and notices | Follow or opt-in category | Unfollow or category off | See [notification-contract.md](notification-contract.md) |
| Contact by an instructor | Requester sends an inquiry | Requester cancels; provider closes | Guest link 48 h; guest session 7 days, 24 h idle |
| Analytics | Nothing to grant; memory-only | Do Not Track or Global Privacy Control skips collection | See [analytics-privacy.md](analytics-privacy.md) |

## Existing implementation references

| Topic | Source |
| --- | --- |
| Credit request and removal | `20261202030000_event_join_requests.sql`; `20261205170000_my_credit_request_removed_status.sql` |
| Artist–DJ link request and unlink | `20261202070000_dj_artist_profile_links.sql` |
| Guestbook status | `20261201130000_dj_guestbook.sql`; `20261201140000_dj_guestbook_own_comments.sql` |
| Block | `20261201110000_dj_blocks.sql` |
| Follow | `20261201090000_dj_follows.sql` |
| Notification categories | `20261205150000_member_notification_categories.sql`; `docs/operations/notification-preferences.md` |
| Unsubscribe | `docs/operations/notification-preferences.md` → **Unsubscribe** |
| Inquiry expiry | `20261202090000_instructor_inquiry_links.sql` |
| Analytics opt-out | `docs/operations/analytics.md` → **Analytics baseline** |
| Credit consent rules | `docs/operations/workflow-lifecycle-contract.md` §2.3, §4.7 |

## Verification status

Files were listed and the referenced documents read on 2026-12-12. The expiry
values come from the workflow contract. No consent path was executed.

## Related sessions

401 owns this contract. Consumers: 213, 214, 231, 232, 258, 403, 404, 409, 411.

## Ownership

Session 401. A new consent purpose adds a row to the precedents table.

## Known gaps

- No retention period is written down for removed grants, blocked pairs or
  suppressed notices. Session 401 must set one before it publishes a policy.
- Guestbook moderation leaves no audit row. See [audit-contract.md](audit-contract.md).
- No fixture proves a consent revocation suppresses a queued email. See
  [test-scenario-catalog.md](test-scenario-catalog.md) S15.
- Account deletion behaviour is not verified here. It needs its own check.
- Photo consent for people visible in uploaded images is not modelled.

## Last verification date

2026-12-12.
