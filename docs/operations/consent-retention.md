# Consent, privacy, retention and revocation

Date: 2026-12-12. Owner: session 401. Verified against source on a disposable
database on parrot; account deletion execution remains unverified (see
[Verification](#verification)).

This document is the current-state contract for consent, publication, removal and
retention. It adds no legal claim, policy or automatic deletion. Where a period is
not stored or enforced in code, it reads **unknown** and the decision belongs to
the owner.

Related contracts:

- [consent-and-revocation.md](../foundations/consent-and-revocation.md) — the rules and precedents.
- [notification-contract.md](../foundations/notification-contract.md) — delivery and eligibility.
- [media-access-contract.md](../foundations/media-access-contract.md) — bucket access.
- [authorization-contract.md](../foundations/authorization-contract.md) — who may act.
- [account-security-sessions-verification.md](account-security-sessions-verification.md) — sessions and credentials.
- [notification-preferences.md](notification-preferences.md) — member email choices.

## 1. Consent model in use

Consent is per purpose. There is no universal consent column. Silence is not
consent: an absent row, a missing key or a value that is not the exact stored
truth means "not granted". Every mechanism below stores a fact (a row, a boolean,
a timestamp or a token) and names the check that reads it.

| Record and purpose | Consent storage and check | Revoke action | Propagates immediately to | Cannot recall |
| --- | --- | --- | --- | --- |
| Weekly digest email | `profiles.notification_prefs -> 'weekly_digest'` must be the JSON boolean `true`; `member_digest_recipients` and `member_digest_due` read it, plus active profile, confirmed account and an active metro. Source: `20261110000000_member_weekly_digest.sql`. | Owner switch, or one-click `member_email_unsubscribe(token)`. | `member_digest_allowed` refuses the pre-send check; the pending delivery is suppressed. | Issues already accepted by the provider; unrelated preference keys are preserved. |
| Category email (instructor announcements, workshops, availability, affiliation, lesson reminders) | `profiles.notification_prefs -> <category>` exact `true`; `member_notification_preferences`, `member_notification_eligible`, and the claim/send path read it. Source: `20261205150000_member_notification_categories.sql`. | Owner switch via `member_notification_preference_set`, or one-click `member_notification_unsubscribe(token)`. | The token clears only its own category; pending **and leased** rows for that category become `suppressed`; `member_engagement_allowed` fails. Source: `20261210090000_member_engagement_claim_and_opt_out.sql`. | Mail already accepted by the provider; other categories and their tokens. |
| Guest inquiry link and session | A context-bound link is minted for a guest; use stores `consumed_at`; expiry is stored, not recomputed. Source: `20261202090000_instructor_inquiry_links.sql`. | Link `revoked_at`, replacement mail, consumption, or expiry (link 48 h; session 7 days absolute, 24 h idle). | Lookup returns the uniform invalid state; the inbox stops accepting replies. | A page already open in the guest's browser before revocation; email already delivered. |
| Event credit / lineup | Organizer adds a credit with `accepted_at`; representative accepts an invite or sends a fresh self-request. Removed identities are recorded in `event_credit_removals`. Source: `20261202020000_event_lineup_credits.sql`, `20261202030000_event_join_requests.sql`. | `event_credit_remove_self` inserts the removal row, deletes the roster row and writes an audit row; a fresh approved request deletes the removal row. | `public_event_lineup` no longer contains the identity; the skip trigger drops a re-listing attempt until a fresh consent is recorded. | Audit history of the removal; organizer-supplied name-only credits (no account to consent). |
| Public member profile | `profiles.public_profile` takes precedence; `stats_public` gates the `activity` object; active status and finished onboarding are required. Source: `20261109000100_public_member_profile.sql`. | Owner turns `public_profile` or `stats_public` off. | The lookup returns `NULL` (private and missing are indistinguishable); statistics are absent, not zero. | Pages a crawler or reader already fetched; shares of a previous snapshot. |
| Profile, DJ, instructor and listing media | The owner uploads into a bucket whose read policy is public. Source: `20260918000000_profile_media.sql`, `20261201020000_dj_profile_phase2.sql`, `20261205120000_instructor_profile_media.sql`, `20261205160000_listing_images.sql`. | Owner deletes the object (owner delete policy); replacing the reference in the profile does not delete the old object. | New reads fail once the object is gone. | Copies cached by browsers, CDNs, search engines or other services; objects that stay in the bucket after a reference change. |
| Attendance roster and check-ins | The organizer records the roster and arrival. Source: `20260831000000_phase5_host_attendance.sql`. No member consent or self-view exists. | Organizer may delete a never-checked-in attendee; a check-in is reversed, never deleted. | Host-only reads stop; public pages never expose the roster. | Reversal history and any export already taken by the organizer. |
| Analytics | Nothing is granted; collection is memory-only and skipped by Do Not Track or Global Privacy Control. Source: [analytics.md](analytics.md). | Browser signal. | No new collection. | Aggregated counts already computed. |
| Account deletion | The owner requests deletion; the Edge Function refuses when the account carries role, history or storage. Source: `supabase/functions/delete-account/index.ts`, `20260829235959_account_deletion_storage_check.sql`. | The request itself, once eligibility passes. | Auth user deletion cascades `profiles` and every cascading child row. | Rows held by `NO ACTION`/`SET NULL` references, operational history, storage objects, and any content the blockers protect. |

## 2. Revocation: immediate and residual

Stops in the same transaction:

- a category's pending and leased engagement notices (`suppressed`);
- a digest delivery at the pre-send check (`member_digest_allowed`);
- a guest link or session (revoked, consumed or expired);
- a removed credit and its roster row, with a re-listing guard;
- a private profile's next lookup;
- a delivered unsubscribe token from being reused for a later consent.

Cannot be recalled:

- email a provider already accepted, and mail already in an inbox;
- media already fetched or cached, including copies outside the bucket;
- a page already rendered or indexed;
- audit rows, removal rows and moderation history that explain the past;
- exports and rosters an organizer already took.

## 3. Retention by record class

No scheduler, cron job or purge function exists in the repository. Unless a row
is deleted by a consent action or an account cascade, it is kept. Periods below
are therefore **unknown** where no stored expiry governs the row; the owner
decides them.

| Record class | Current behaviour | Period |
| --- | --- | --- |
| `event_submissions` and `submitted_data` | Immutable original; a submitter may move `pending` to `withdrawn`, which changes status but keeps the row and its data. Deletion is blocked by `event_history`. | unknown |
| `events`, `event_djs`, lineup rows | Kept to preserve the public record and credits; a removal deletes the current roster row and keeps the removal row. | unknown |
| `events` drafts | `organizer_draft_cleanup` reports stale drafts (idle past `min_idle_days`, default 90). It deletes only when the owner sets `draft_retention_policy.older_than_days` and a run passes apply; a draft with a submission, one that is not `status = draft`, or one edited recently is kept, and each purge writes a `draft.cleanup` audit row. Source: `20261215001500_draft_retention_cleanup.sql`. | **owner decision** (window unset by default → nothing deleted) |
| `audit_logs` | Append-only history; blocks account deletion as `operational_history`. | unknown |
| `event_credit_removals` | Kept while the identity is removed; a fresh approved consent deletes the row so the identity can return. | Until fresh consent, not time-based |
| `member_email_tokens`, `member_notification_tokens` | Tombstones (`used_at`) kept for idempotent unsubscribe; cascade with the profile. | unknown |
| `member_digest_deliveries`, `member_engagement_notifications` | Delivery and outbox rows with stored payloads; cascade with the profile; no purge. | unknown |
| `instructor_inquiry_guest_links`, `..._guest_sessions` | Expiry is enforced on use (48 h link; 7 days absolute / 24 h idle session); rows are not deleted by expiry. | unknown row retention; access limited by stored expiry |
| `instructor_inquiries` and messages | Requester deletion (`ON DELETE SET NULL`) removes access and keeps the provider's thread. Guest email stays for the thread. | unknown |
| `profiles` and profile media | Profile cascades with the auth user. Media blocks deletion while objects exist (`storage`), and the owner may delete objects. | unknown |
| Storage objects (flyers, media) | Kept until the owner deletes them; an account with objects cannot be deleted. | unknown |
| Analytics events | Memory-only; no persisted per-person record. | Not stored |
| Sessions and credentials | See [account-security-sessions-verification.md](account-security-sessions-verification.md). | Out of scope here |

## 4. Consent that is never checked before use

These are observed behaviours, not approved policy. Each needs an owner decision.

1. **Lineup publication before acceptance.** `event_credit_add` inserts a credit
   with `accepted_at` null and returns `listed` (public now); `public_event_lineup`
   publishes the name with `accepted: false`, and `EventLineup` renders every
   entry. A representative's acceptance is therefore not checked before the
   credit is public, except for identities that previously removed themselves.
   Sources: `20261202020000_event_lineup_credits.sql`,
   `src/features/events/components/EventLineup.tsx`.
2. **People in uploaded images.** Buckets are public-read. No release, subject
   consent or "people visible" flag exists; the uploader's action is the only
   record.
3. **Guest submission identity.** A guest submitter provides an email with the
   submission; it is stored and used for transactional decisions, but no consent
   record or notice exists.
4. **Attendance guests.** An organizer may add a guest name and email without
   that guest's consent. Exposure is host-only, but collection has no recorded
   basis.
5. **Name-only credits.** An organizer may add a display name with no account;
   no verification or consent from that person is possible or recorded.
6. **Scene Board pseudonymity.** A member posts under a board label; there is no
   report, block, removal-by-author or clip path in the shipped migration, and no
   pilot metro is enabled. Sources: `20261211000000_scene_board_security.sql`.
7. **Public profile granularity.** One `public_profile` switch discloses city,
   bio, dance styles and links together; there is no per-field choice.

## 5. Account deletion

The Edge Function is the only entry point. It refuses when the caller carries a
trusted role, when the database blocker returns `role`, `event_history`,
`organizer`, `operational_history` or `storage`, and fails closed (`unknown`) on
an unrecognised or failed reply. The blocker returns a category only, never row
data. On success it calls the admin Auth deletion; `profiles` and cascading
children go with the user.

Session 401 found and fixed one defect: `account_deletion_blocker` still granted
execute to `anon` and `authenticated` on a verified local database, because an
earlier explicit grant survives `REVOKE ... FROM PUBLIC`. The function could be
used as an existence oracle for a user id or email. Migration
`20261212090000_account_deletion_blocker_grants.sql` revokes those grants and
keeps `service_role` only. No body or data changed.

Deletion remains blocked, not anonymous, for accounts with event or operational
history. Whether to anonymise instead is an owner decision (see §7).

## 6. Negative tests

`supabase/tests/consent_boundaries.sql` proves, on a disposable migrated
database:

- a category is off until the owner stores an exact `true`, and one grant does
  not grant another;
- a stranger cannot change another member's category;
- an unsubscribe token changes only its own category;
- an opt-out suppresses a pending **and** an already leased notice for that
  category and leaves another category's lease allowed;
- a repeated unsubscribe is safe, an unknown token changes nothing, and a
  consumed token cannot revoke consent granted afterwards;
- a private, suspended or unfinished profile returns `NULL`; private statistics
  are absent and no non-public key is returned;
- a removed lineup identity is unpublished, a roster insert cannot re-list it,
  and an archived listing stays unpublished;
- the deletion blocker exists and is not executable by `anon` or `authenticated`;
  tokens and the engagement outbox are not readable by clients.

Run:

```bash
ssh parrot 'docker exec -i supabase_db_Salsa psql -U postgres -d postgres -v ON_ERROR_STOP=1' \
  < supabase/tests/consent_boundaries.sql
```

The Scene Board migration is newer than the verified database, so its RLS
contract is documented but not executed here. Account deletion execution is
blocked: the local database does not provision `storage.objects` and the session
lacks the privilege to create it.

## 7. Owner decisions

1. A retention period for each class in §3, especially submissions, audit logs,
   token tombstones, delivery/outbox payloads and inquiry guest data.
2. Whether the public lineup may show an unaccepted credit, or only accepted
   credits.
3. Whether account deletion should anonymise retained history instead of
   blocking.
4. Whether uploaded media needs a subject-release flag and a removal path for a
   person shown.
5. The basis and retention for attendance guest names and emails, and whether to
   notify guests.
6. Scene Board minimum age, clip audience, per-post consent, recording
   guidelines, music rights and a removal request path before any pilot.
7. Whether the public profile needs per-field visibility.
8. The legal basis and wording for the privacy guide; this document states
   behaviour only.

## 8. Verification

- Read on 2026-12-12: the migrations and functions named above, the Edge
  Functions `delete-account` and `member-email-unsubscribe`, and the related
  operations and foundation documents.
- `supabase/tests/consent_boundaries.sql` passed on a disposable migrated
  database on parrot.
- `npm run check:docs` result is recorded in the session handoff.
- Account deletion execution and Scene Board RLS remain unverified; both are
  named above rather than assumed.

A new consent purpose adds a row to §1 and to the precedents table in
[consent-and-revocation.md](../foundations/consent-and-revocation.md). It does
not add a universal consent column.
