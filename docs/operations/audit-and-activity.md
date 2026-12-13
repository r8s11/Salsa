# Audit and activity history

Date: 2026-12-12. Owner: session 402. Verified against source, and against the dev
database on parrot for grants and RLS behaviour. Runtime audit-row contents are not
tested (see [Verification](#8-verification)).

This document is the current-state contract for what the application records about
who changed what, and how that record is read. The rules live in
[audit-contract.md](../foundations/audit-contract.md); this page holds the inventory,
the taxonomy, the coverage matrix and the gaps.

## 1. Security audit log versus user-facing activity

| | Security audit log | User-facing activity |
| --- | --- | --- |
| Purpose | Prove who did what, for review and dispute | Tell a person what happened to them or their content |
| Surfaces | `public.audit_logs` (plus typed history tables for ordered workflows) | `notifications`, `instructor_inquiry_events` returned by the inquiry RPC, status columns on the member's own rows |
| Reader | Admin, through `admin_audit_log()` / the admin RPCs of the owning feature | The affected member, through `my_notifications()` and the feature's own RPCs |
| Editable by its user | Never | Read/mark-read only; deletion is a cascade, not an edit |
| Retained | Indefinitely; blocks account deletion as `operational_history` | `notifications`: read rows purged after 90 days (`notifications_cleanup`) |

A user-facing feed is not audit evidence: it may be deleted or purged, it never
records the actor of an admin action, and it is scoped to one recipient. An audit
row is never shown to the member it concerns; no member-facing RPC selects from
`audit_logs` or `audit_log_view`.

## 2. Existing implementation inventory

### Storage

`public.audit_logs` (`20260813000100_audit_logs.sql`):

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid, `gen_random_uuid()` | Primary key |
| `actor_id` | uuid → `auth.users(id)`, nullable | Null means system or a service-role writer with no JWT |
| `action` | text, not null | Dotted taxonomy, `subject.verb` |
| `entity_type` | text, not null | The table the change belongs to |
| `entity_id` | uuid, nullable | |
| `metadata` | jsonb | Facts about the change |
| `created_at` | timestamptz, not null, `now()` | |
| `before_state`, `after_state` | jsonb | Added in Phase 12; no writer in the repository uses them |
| `reason` | text | Admin note or rejection reason |
| `target_type`, `target_id`, `target_name` | text, uuid, text | Target of the change when it differs from `entity_*` |

`target_type` is constrained (`audit_logs_target_type_check`, last widened by
`20261103120000_weekly_itineraries.sql`) to `event`, `event_submission`, `profile`,
`organizer`, `venue`, `taxonomy_term`, `platform_settings`, `school`, `instructor`,
`dj`, `itinerary`.

### Writers

- 7 row-level audit triggers across 33 migration files (every migration that inserts
  audit rows): `events_audit_log` (`log_event_change()`),
  `events_audit_organizer_change` (`log_event_organizer_change()`),
  `event_submissions_audit_log` (`log_submission_change()`),
  `founder_access_requests_audit_log`, `founder_invitations_audit_log`,
  `founder_invitation_delivery_attempts_audit_log` (redefined by
  `20260903000000_phase10_founder_delivery_reliability.sql`), and the platform-settings
  trigger that exists only in `supabase/reconcile-prod-schema.sql`.
- SECURITY DEFINER RPCs that insert directly: entity workspaces, claims, listing
  requests, founder, venue merge, taxonomy merge, featured events, itineraries,
  content reports, event editors, event credits and join requests, DJ ownership and
  residency, instructor inquiry delegation, artist–DJ links, organizer assignment.
- Edge Functions using the service role: `invite-organizer`, `resend-organizer-invitation`.
- The browser never writes `audit_logs`. No `audit_logs` insert exists in `src/`.

### Readers

| Reader | Path | Gate |
| --- | --- | --- |
| Admin Activity list/detail | `admin_audit_log()` via `auditLogActivityRepo.ts` | `security definer`, admin JWT role |
| User detail history | `fetchUserAuditLog()` → `audit_logs` select | RLS admin policy |
| Venue detail history | `fetchVenueAuditLog()` → `audit_logs` select | RLS admin policy |
| Submission history | `submissionAuditLogRepo` → `audit_logs` select | RLS admin policy; the hook is currently unused |
| Inquiry timeline | `instructor_inquiry_json()` → `instructor_inquiry_events` | Requester or provider side |
| Affiliation history | `school_instructor_relationship_list*()` → `school_instructor_relationship_history` | Listing owner or manager |
| Attendance reversal | `event_check_ins` row columns | Host |

`audit_log_view` is a `security_invoker` view over `audit_logs` joined with
`profiles` for actor identity. It has no client grants; only `admin_audit_log()`'s
owner reads it.

### Access control (dev database, PostgreSQL 17.6, measured 2026-12-12)

- RLS on `audit_logs`; one policy, `Admins read audit log` (SELECT, `authenticated`,
  `auth.jwt()->'app_metadata'->>'role' = 'admin'`).
- No INSERT, UPDATE or DELETE policy. `anon` and `authenticated` hold table-level
  INSERT/UPDATE/DELETE/TRUNCATE grants from Supabase defaults, but RLS refuses:
  anon and admin inserts fail with `42501`, admin updates and deletes affect 0 rows.
- A plain member could `TRUNCATE audit_logs` (TRUNCATE is not filtered by RLS).
  Measured inside a rolled-back transaction; no row was lost.
  `20261212140000_audit_logs_revoke_truncate.sql` revokes the grant. See gap A-1.
- `service_role` bypasses RLS by design.

## 3. Event taxonomy

One row per event: actor, action, resource, timestamp, source.

- **actor** = `actor_id`, or the actor column of a typed history table.
- **action** = `action`, `subject.verb`, lower snake case.
- **resource** = `entity_type` + `entity_id`, with `target_type`/`target_id` when
  the change acts on another record.
- **timestamp** = `created_at` (server default).
- **source** = the writer: the RPC or trigger name, recorded in this document, not in the row.

Actions currently written, by subject:

| Subject | Actions |
| --- | --- |
| event | `created`, `updated`, `deleted`, `approved`, `rejected`, `status_changed`, `archived`, `cancelled`, `featured`, `unfeatured`, `organizer_updated`, `organizer_changed`, `organizer_created`, `organizer_published`, `auto_published`, `taken_down`, `member_published`, `member_updated`, `editor_granted`, `editor_revoked`, `credit_added`, `credit_removed_by_participant`, `credit_withdrawn`, `credit_invite_accepted`, `credit_request_crossed`, `credit_request_approved`, `credit_request_declined`, `credit_reconciled` |
| submission | `created`, `edited`, `approved`, `rejected`, `withdrawn`, `status_changed` |
| user | `invited`, `invitation_resent`, `role_changed`, `flagged`, `unflagged`, `suspended`, `banned`, `restored` |
| founder_request | `created`, `approved`, `rejected`, `status_changed`, `organization_provisioned` |
| founder_invitation | `created`, `revoked`, `accepted`, `status_changed`, `email_attempting`, `email_sent`, `email_failed` |
| entity_claim | `approved`, `rejected` |
| entity_member | `added`, `updated`, `removed` |
| listing_request | `approved`, `rejected` |
| organizer_request | `approved`, `rejected` |
| organizer | `member_assigned`, `access_revoked` |
| venue / taxonomy_term | `merged` |
| itinerary | `saved`, `published`, `unpublished`, `archived`, `cover_set` |
| content_report | `hide`, `dismiss` |
| dj_owner | `revoked` |
| dj_residency | `verified`, `unverified` |
| artist | `dj_link` |
| instructor | `controller_set`, `intake_set` |
| instructor_inquiry | `assigned`, `revoked` |
| platform_settings | `updated`, `access_policy_changed` |

## 4. Coverage matrix

`W` = writer, `R` = reader, `UI` = admin or member surface that shows it.

| Domain | Event | W | R | UI |
| --- | --- | --- | --- | --- |
| Claims | claim submitted | none | claim inbox (`my_entity_claims`) | member inbox |
| Claims | claim approved/rejected | `admin_review_entity_claim` (`entity_claim.*`) | `admin_audit_log`, Activity | `AdminActivityPage` |
| Claims | ownership/member granted | `entity_member_add`/`update` (`entity_member.*`) | Activity | Activity |
| Memberships | organizer member assigned/revoked | `admin_assign_organizer_member`, `admin_revoke_organizer_access` | Activity | Activity |
| Listings | entity created via admin save / merge | none for save; `venue.merged` for venues | Activity | Activity |
| Events | created/edited/status/approved/rejected/deleted | trigger `log_event_change()` | Activity, RLS select | Activity |
| Events | organizer linked/changed | trigger `log_event_organizer_change()` | Activity | Activity |
| Events | featured | `set_event_featured` | Activity | Activity |
| Events | taken down | `admin_take_down_event` plus trigger | Activity | Activity |
| Submissions | created/edited/approved/rejected/withdrawn | trigger `log_submission_change()` | Activity; `submissionAuditLogRepo` (unused hook) | Activity |
| Reports | report submitted | none (row only) | `content_reports` queue | `AdminContentReportsPage` |
| Reports | resolved (hide/dismiss) | `admin_resolve_content_report` (`content_report.*`) | Activity | Activity |
| Guestbook | owner approve/hide/delete | none | none | owner queue |
| Attendance | check-in and reversal | none (row columns only) | host attendance page | host |
| Notifications | in-app notices | none (user-facing feed) | `my_notifications()` | bell |
| Awards/credits | credit added/requested/approved/declined/crossed/withdrawn/removed | credit RPCs | Activity; `my_event_credit_invites` | member invites |
| Ownership | DJ owner revoked | `admin_revoke_dj_owner` | Activity | Activity |
| Ownership | artist–DJ link | `artist_dj_link_request` only when both sides act | Activity | Activity |
| Affiliation | school↔instructor | `school_instructor_relationship_change` → typed history | `school_instructor_relationship_list*` | `SchoolRosterPage` |
| Permission | event editors | `event_editor_grant`/`revoke` | Activity | Activity |
| Permission | platform settings | reconcile-only trigger | Activity | `AdminSettingsPage` |
| Permission | user role | `admin_set_user_role` | Activity | Activity |
| Consent | notification categories | none (preference is the record) | `member_notification_preferences` | member settings |
| Consent | credit removal by participant | `event_credit_remove_self` | Activity | member invites |
| Settings | platform settings changed | `log_platform_settings_change()` (reconcile only) | Activity | `AdminSettingsPage` |

## 5. Reusable logging convention

1. **One seam.** Record in `audit_logs`. Add a typed history table only when the
   workflow needs an ordered timeline with a role or side per step (precedents:
   `instructor_inquiry_events`, `school_instructor_relationship_history`). Never
   add a second audit table.
2. **Same transaction, server-side.** Write inside the RPC or trigger that makes
   the change. Never from the browser, never in a later request.
3. **Actor from the server.** `auth.uid()`, the row's own actor column, or the
   reviewed record's `reviewed_by`. Never a client-supplied actor id.
4. **Action vocabulary.** `subject.verb` in lower snake case; a state change names
   the resulting state (`event.approved`), an edit names `updated`/`edited`.
5. **Resource.** `entity_type` is the owning table; set `target_type`/`target_id`
   when acting on a different record; keep `target_name` to a public title.
6. **Before/after.** Prefer `metadata` keys `from_status`/`to_status`,
   `from_role`/`to_role`, `from_organizer_id`/`to_organizer_id`. Use
   `before_state`/`after_state` only for a new workflow that needs whole-row
   evidence; no writer uses them yet.
7. **Reason.** Admin decisions take a `reason` column or `metadata.reason`; the
   typed history tables carry their own state snapshots.
8. **Correlation.** No `request_id` column exists. Correlate today by
   `entity_type` + `entity_id` + `created_at`, by a `metadata` reference
   (`claim_id`, `request_id`, `submission_id`, `invitation_id`, `batch`-style ids),
   or by the typed history table's primary key (`revision`, `seq`).
9. **Authorization context.** The row records the actor; the RPC records its own
   gate. Put the deciding role in `metadata` when two roles can perform the action
   (`member_role`, `actor_side`).
10. **Evidence.** Keep identifiers and state, not content. `reason` may hold a
    moderator note; never a message body.
11. **Idempotency.** Write only after the guard has decided the change is real
    (status actually changed, `FOUND` after an update/delete, `outcome <> 'unchanged'`).
    A replay that returns early must write nothing: `set_event_featured` returns
    before its insert; `admin_assign_organizer_member` writes only when
    `v_outcome <> 'unchanged'`.
12. **Never block the change.** The trigger functions are plain inserts that raise
    nothing (the Edge Functions are the one exception: they abort provisioning if
    the audit insert fails).

### Exact RPC pattern

```sql
create or replace function public.<feature>_<verb>(p_id uuid, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  r public.<table>%rowtype;
begin
  if v_uid is null or not public.account_is_active(v_uid) then
    raise exception 'Sign in to continue.' using errcode = '42501';
  end if;
  -- feature authorization, not a client-supplied actor
  perform public.<feature>_require(p_id);
  select * into r from public.<table> where id = p_id for update;
  if not found then raise exception 'Not found' using errcode = 'P0002'; end if;
  if r.status = '<terminal>' then raise exception 'Already decided.' using errcode = '23514'; end if;

  update public.<table> set status = '<next>', reviewed_by = v_uid, reviewed_at = now()
   where id = p_id;

  insert into public.audit_logs
    (actor_id, action, entity_type, entity_id, metadata, reason, target_type, target_id)
  values
    (v_uid, '<subject>.<verb>', '<entity_type>', p_id,
     jsonb_build_object('from_status', r.status, 'to_status', '<next>'),
     nullif(btrim(p_reason), ''), '<target_type>', r.target_id);
  return jsonb_build_object('id', p_id, 'status', '<next>');
end $$;

revoke all on function public.<feature>_<verb>(uuid, text) from public, anon, authenticated;
grant execute on function public.<feature>_<verb>(uuid, text) to authenticated;
```

Add the action to `category_of()` and its TypeScript mirror
`categoryOf` in `src/features/admin/model/auditActivityQuery.ts`, plus a label
in `activityActionLabel` and, if a new `target_type` is used, the check constraint.

## 6. Values that must never enter an audit row

Never: message or thread body, email body or subject, invitation token or its
hash, acceptance URL, password or session token, raw provider response, health or
medical data, payment card data, guest email beyond the minimal operational need,
IP address or user-agent, flyer file content.

Allowed: ids, status and role names, public titles, counts, provider message id,
error code, moderator note (bounded, with `reason` length limits on the RPC).

Existing deviations to remember (not new policy): `log_submission_change()` stores
`submitter_email`; `admin_set_user_role`/`admin_invite_user` store the target
email; `invite-organizer` and `resend-organizer-invitation` store the invite email.
These are admin-only rows and the email is the operational identifier of the
account, but they are the only contact data in the trail.

## 7. Gaps

| ID | Gap | Evidence | Owner |
| --- | --- | --- | --- |
| A-1 | Closed: a member could `TRUNCATE audit_logs` because TRUNCATE bypasses RLS and `authenticated` held the grant | Measured on dev, rolled back; fixed by `20261212140000_audit_logs_revoke_truncate.sql` | fixed in 402 |
| A-2 | Guestbook owner moderation writes no audit row | `dj_guestbook_moderate` has no insert | 404 |
| A-3 | Report intake writes no audit row; only resolution does | `submit_content_report` inserts only the report | 404 |
| A-4 | Check-in and reversal have actor columns but no audit row | `event_check_ins` columns; no trigger insert | 406 owns reversal idempotency; audit gaps stay here |
| A-5 | Artist–DJ link approve, decline and unlink write no audit row (only the both-sides link does) | `artist_dj_link_decide`, `artist_dj_link_unlink` | next audit session |
| A-6 | `admin_entity_save` and `admin_entity_merge` write no audit row | no insert in `20260930000000_entity_accessibility.sql` | 402 follow-up |
| A-7 | Platform-settings audit trigger exists only in `reconcile-prod-schema.sql`, not in a migration | `grep` of migrations | 402 follow-up |
| A-8 | `admin_audit_log_detail` is called by the Activity detail page but is not defined anywhere in the repository SQL | `grep` | 414 |
| A-9 | No `request_id`/correlation column; multi-step workflows cannot be joined without metadata ids | schema | 406 |
| A-10 | Service-role writers are indistinguishable from system actions: `actor_id` is the caller, but no writer role is stored | founder trigger comment | documented, not scheduled |
| A-11 | No retention period for `audit_logs` | `consent-retention.md` §3 | owner decision |
| A-12 | `before_state`/`after_state` are unused by every writer | grep | none until a workflow needs them |
| A-13 | Partly closed: `supabase/tests/audit_append_only.sql` now covers denied and replayed writes; the Activity UI is still untested | `supabase/tests/` | 414 for the UI |

## 8. Verification

- Read: every migration that writes `audit_logs` (33 files), the audit view/RPC
  migrations, the school–instructor history migration, both Edge Function audit writers.
- Measured on the parrot dev database (disposable transactions, rolled back):
  table grants, the single RLS policy, denied anon/admin inserts, zero-row admin
  update/delete, member `TRUNCATE`, and `audit_logs` visibility 0 for anon and member.
- `npm run check:docs`: passed.
- Replayed every migration into a disposable PostgreSQL 17 cluster on parrot,
  then ran `supabase/tests/audit_append_only.sql`: passed (`DO`, `ROLLBACK`).
  It proves that anon and admin inserts are refused, a member cannot truncate,
  anon and member read zero rows while admin reads the row, admin update and
  delete change nothing, a denied feature call writes no row, and a replayed
  feature call writes one.
- `npx vitest run` for the four audit read/model test files: 4 files, 53 tests passed.
- `scripts/artist-rsvp-acceptance/verify.mjs --case K52` (existing audit
  assertions for event editor grants): passed.
- Not tested: the Activity UI against a live admin session, and the content of
  production audit rows.

A new audited action adds its row to §4 and its action to §3. It does not add a
second audit table.
