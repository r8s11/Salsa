# Authorization contract

## Purpose

State how the server decides who may act. Use it before you add a policy, an RPC
guard or a UI permission check.

## Scope

Covers identity sources, role predicates, membership gates, account state and
entity state. It does not cover one workflow's transitions; that is
[workflow-lifecycle.md](workflow-lifecycle.md). It does not define who owns a
listing; that is [entity-ownership.md](entity-ownership.md).

## Actors

| Actor | How the server knows it | What it may reach |
| --- | --- | --- |
| Guest | No session. `auth.uid()` is null. | Public projections and public RPCs; pending event and submission inserts |
| Guest link holder | A token in an inquiry link | One inquiry, until the link expires or is revoked |
| Member | A signed-in `auth.users` row with an active `profiles` row | Own rows, own submissions, own notifications |
| Entity editor | Active `entity_members` row with `member_role = 'editor'` | School offerings of one listing |
| Entity manager | Active `entity_members` row with `member_role = 'manager'` | Profile and offerings of one listing |
| Entity owner | Active `entity_members` row with `member_role = 'owner'` | The whole listing, including its team |
| Organizer member | Active `organizer_members` row, role owner, manager or editor | Events and profile of one organizer |
| Host | `app_metadata.role = 'organizer'` | The `/host` landing page only; no data by itself |
| Moderator | `app_metadata.role = 'moderator'` | Submission review, event authoring, moderation reads |
| Admin | `app_metadata.role = 'admin'` | Every surface, including platform settings and team rows |

One account can hold several at once. The claim in the session is one of
`admin`, `moderator`, `organizer` or nothing. Membership rows are separate.
An admin is also a moderator. A moderator is not a host.

## Role sources

| Source | Written by | Read by |
| --- | --- | --- |
| `auth.users.raw_app_meta_data.role` (the JWT claim) | `admin_set_user_role()`, founder provisioning, Supabase dashboard | `is_admin()`, `is_moderator()`, `is_platform_admin()`, `is_organizer()`, `roleFromUser()` |
| `profiles.role` | `admin_set_user_role()` | `admin_user_directory()`, admin screens |
| `profiles.status` | `admin_set_user_status()` | `account_is_active()` |
| `entity_members` | `entity_members_*` RPCs, claim approval | `entity_workspace_role()`, `my_entity_memberships()` |
| `organizer_members` | `organizer_members_*` RPCs, founder provisioning | `is_active_organizer_member()`, `organizer_member_role()` |
| `event_editors` | `event_editor_grant()` | `event_credit_require_manager()`, `organizer_update_event()` |
| DJ page owner (`entity_members`, `entity_kind = 'dj'`, `member_role = 'owner'`; `djs` has no owner column) | Claim acceptance, `admin_revoke_dj_owner()` | `dj_owner_id()`, `dj_require_owner()` |
| `instructor_inquiry_assignments` | `instructor_inquiry_assign()`, sweep triggers | `instructor_inquiry_access_role()` |

## Rules

1. Resolve the actor from `auth.uid()` and stored rows. Never trust a role
   parameter from the client. No privileged RPC accepts a role or a user ID for
   the caller.
2. Check three things together: the account is active, the entity is active and
   not archived, and the caller holds the exact membership for the action.
3. An active member is an account with `profiles.status = 'active'` and an
   `entity_members` or `organizer_members` row with `status = 'active'`, on a
   listing whose own status is not `archived`. A removed or archived membership
   takes effect on the next request. It never comes back by itself.
4. Use the narrowest existing seam. The seams are role predicates, entity
   membership, organizer membership, event editors and DJ ownership.
5. Keep platform role, resource membership and account state independent. An
   administrator override for one RPC does not apply to another.
6. Revoke table access from `public`, `anon` and `authenticated`. Grant execute
   on the RPC to the exact role. This is the pattern in
   `20261201160000_notifications.sql` and `20261201150000_content_reports.sql`.
7. For a hidden row, return the same not-found answer as for a missing row.
   `instructor_inquiry_not_found` is the reference.
8. Do not derive permission from a status word. An `approved` claim grants
   membership. An `approved` listing request only records a decision.
9. A UI check is a courtesy. The server check is the decision. Do not cite a
   component as enforcement.
10. A new surface reuses a named seam below. Do not add a second predicate for
    an existing question.

### Error codes

| Code | Use |
| --- | --- |
| `42501` | Missing role, inactive account, or a target the caller may not see |
| `P0002` | Row absent, or hidden from this caller |
| `22023` | Malformed argument, including an unknown role list |
| `23505` | A duplicate active request |
| `55000` | An invalid transition, or a second decision |
| `40001` | A stale revision |
| `23514` | A legacy refusal, kept for compatibility |

## Actor–permission matrix

`own` means rows the caller created or was sent. `—` means refused. Every
`yes` is enforced by the named function or policy, not by a screen.

| Resource | Guest | Member | Editor | Manager | Owner | Moderator | Admin | Enforced by |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Approved events (read) | yes | yes | yes | yes | yes | yes | yes | `public_events` projection; raw `events` not readable by `anon` |
| Own submissions (read and update) | — | own | own | own | own | own | yes | `event_submissions` policies, submitter predicate |
| Pending event (create) | yes | yes | yes | yes | yes | yes | yes | `Anon can submit pending events` policy |
| Event authoring, publish, feature | — | — | — | — | — | yes | yes | `save_event_with_entities()`, `approve_event_submission()`, `set_event_featured()` |
| Organizer events (create, update) | — | — | — | yes | yes | — | yes | `create_organizer_event()`, `organizer_update_event()`, `organizer_member_role()`; admin via `is_admin()` |
| Event lineup and credits | — | — | poster or event editor | poster or event editor | poster or event editor | yes | yes | `event_credit_require_manager()`, `event_credit_is_representative()` |
| Attendance and check-ins | — | — | — | yes | yes | — | yes | `can_manage_event_attendance()` |
| Organizer profile (read and edit) | public fields | public fields | read | yes | yes | — | yes | `organizer_members` policies, `organizer_update` RPC |
| Organizer team rows | — | own row | own row | read | read | — | manage | `organizer_members` policies: admin manage, member read own |
| Listing profile (school, venue, instructor) | public fields | public fields | read | yes | yes | — | yes | `entity_workspace()` → `entity_workspace_require(kind, id, {owner, manager, editor})`. `entity_members` also accepts `dj`, which has its own workspace path |
| School offerings | public read | public read | yes | yes | yes | — | yes | `entity_workspace_require(kind, id, {owner, manager, editor})` at `20261008000000:348`, `:438` |
| Listing team rows | — | — | read | read | yes | — | yes | `entity_workspace_require(kind, id, {owner})` at `20261008000000:491`, `:511` |
| Listing claims | own submitted | own submitted | own submitted | own submitted | own submitted | review | review | `entity_claim_submit()`, `entity_claim_decide()` |
| DJ page content | public read | — | — | — | yes | review only | review only | `dj_require_owner()`: the verified owner only, and admins cannot act as the DJ. Moderators read through moderator policies and `admin_revoke_dj_owner()`.
| School–instructor relationship | public current only | request, withdraw | — | request, approve, end | request, approve, end | — | yes | `school_instructor_relationship_*` RPCs from `20261205120100` |
| Instructor inquiries | guest link only | own sent thread | — | provider | provider | — | read only where a policy grants | `instructor_inquiry_provider_role()`, `instructor_inquiry_access_role()`, `instructor_inquiry_provider_lock()` |
| Assigned inquiries (delegate) | — | assigned only | — | assigned only | assigned only | — | — | `instructor_inquiry_assignments` current row, swept on revocation |
| Content reports (submit) | — | yes | yes | yes | yes | yes | yes | `submit_content_report()` |
| Content reports (resolve) | — | — | — | — | — | — | yes | `is_platform_admin()` in `20261201150000_content_reports.sql:47`, `:65` |
| Platform settings | — | — | — | — | — | — | yes | `is_platform_admin()` policies at `20260902000013:59` |
| Metros, taxonomy, venues (directory writes) | — | — | — | — | — | — | yes | `is_admin()` policies; anonymous reads limited to active rows |
| Own notifications | — | yes | yes | yes | yes | yes | yes | `my_notifications()`, `my_unread_notification_count()` |
| Audit log (read) | — | — | — | — | — | — | yes | `audit_logs` policy; writes are trigger and RPC only |
| Founder requests and invitations | — | own request | own request | own request | own request | review | review | `is_moderator()` policies and RPCs; see mismatch A4 |

## Enforcement points

| Predicate or seam | Source | Question it answers |
| --- | --- | --- |
| `is_admin()` | `20260830000001_phase6_host_organizer_access.sql:148` | Is the JWT claim exactly `admin`? |
| `is_platform_admin()` | `20260901235959_platform_admin_function.sql:9` | Same question, second name |
| `is_moderator()` | `20260817000000_event_submissions.sql:25` | Is the claim `admin` or `moderator`? |
| `is_organizer()` | `20260831000000_phase5_host_attendance.sql:14` | Is the claim exactly `organizer`? No caller uses it |
| `account_is_active(uuid)` | `20260815000000_users_management.sql:188` | Is `profiles.status = 'active'`? True when no profile row exists |
| `entity_workspace_role(kind, id)` | `20261008000000_entity_workspaces.sql` | Admin, a member role, or null |
| `entity_workspace_require(kind, id, allowed[])` | `20261008000000:181` | Raise `42501` unless the role is allowed |
| `is_active_organizer_member(organizer_id)` | `20260830000001:161` | Active membership on an active organizer |
| `organizer_member_role(organizer_id)` | `20260830000001:180` | The caller's member role on one organizer |
| `can_manage_event_attendance(event_id)` | `20260831000000:31` | Active owner or manager of the event's organizer, or admin |
| `event_credit_require_manager(event_id)` | `20261202020000_event_lineup_credits.sql:167` | Poster or current editor of an approved member event |
| `dj_owner_id(dj_id)` and `dj_require_owner(dj_id)` | `20261201040000_dj_profile_phase3.sql:83` | The account that controls one DJ page |
| `instructor_inquiry_provider_role()` and `instructor_inquiry_access_role()` | `20261202080000`, `20261204110000` | Owner, delegate or nobody, rechecked on every call |
| `roleFromUser()` | `src/contexts/authContextObject.ts` | The claim as one of three client roles |
| `deriveHostCapabilities()` | `src/features/host/model/hostCapabilities.ts` | What the Host area offers this account |

## Mismatches and duplicate checks

A1. Two admin predicates, one question. `is_admin()` and `is_platform_admin()`
have identical bodies. `is_moderator()` covers both roles. The second name is
harmless but invites a third. Reuse `is_admin()` on new surfaces; keep
`is_platform_admin()` where it already runs (platform settings, content reports).
A2. `is_organizer()` is defined and granted to `authenticated`, and no policy or
RPC calls it. The claim alone grants the `/host` landing page and no data.
A3. Stale role claim. `admin_set_user_role()` writes `profiles.role` and
`auth.users.raw_app_meta_data` in one transaction. A live session keeps the old
claim until the token refreshes. A demoted moderator keeps reviewer RLS until
then. No server check compares the claim with `profiles.role`.
A4. Suspended accounts keep the claim. `admin_set_user_status('suspended')` does
not ban the auth user; only `banned` sets `banned_until`. Most privileged RPCs
add `account_is_active()`. The founder RPCs check `is_moderator()` only:
`20260831000005:288`, `20260831000003:73` and `:152`, `20260831000007:122`,
`20260903000000:321`, `20260902000000:222` and `:280`. A suspended moderator can
still read founder requests and invitations.
A5. `account_is_active()` returns true when no profile row exists, and is
granted to `anon`. It answers "not suspended", not "has an account". The guest
insert policies rely on this.
A6. Client-only gates with no server twin of their own: the flyer import screen
and the admin user screen. Both call RPCs or edge functions that check again, so
they are UX gates. Do not cite them as enforcement.
A7. Duplicate client ladder. `workspaceSections.ts` and `model.ts`
(`canEditProfile`, `canManageTeam`) repeat the server rules: owner, manager and
editor read the workspace; owner and manager edit the profile; owner edits the
team. The values match `entity_workspace_require()` today. A change to one must
change the other.
A8. Event editors have credit rights but no attendance rights.
`event_credit_require_manager()` accepts a current editor;
`can_manage_event_attendance()` ignores `event_editors`.
A9. `entity-ownership.md` named a `viewer` team role. No check constraint allows
it: both membership tables allow `owner`, `manager` and `editor`. Corrected
there. The same contract did not say that `entity_members` also accepts
`entity_kind = 'dj'` (added at `20261017000000:62`).
A10. A DJ owner is not a platform admin for their own page. `dj_require_owner()`
refuses an admin who does not own the page, by design, so DJ private actions are
never taken on behalf of another person. Do not route an admin fix through it;
use `admin_revoke_dj_owner()` or the moderator review path.

## Verification status

Read on 2026-12-12: the five guard components, `AuthContext.tsx`,
`authContextObject.ts`, `useHostCapabilities.ts`, `hostCapabilities.ts`,
`workspaceSections` role rules, and the SQL bodies of `is_admin()`,
`is_moderator()`, `is_platform_admin()`, `is_organizer()`,
`account_is_active()`, `can_manage_event_attendance()`,
`entity_workspace_role()`, `entity_workspace_require()`,
`event_credit_require_manager()`, `admin_set_user_role()` and
`admin_set_user_status()`. Client guard tests were run.

No policy was executed. No database was queried: database testing runs on
parrot, and it was not available. Every cell in the matrix is code-derived.
Suspension, demotion, revocation and cross-entity refusal are **not tested at
runtime**.

To close that, run these on parrot with role fixtures (owner, manager, editor,
member, multi-role, suspended, removed staff, unrelated entity):

1. `set local role authenticated` with a suspended moderator JWT and call
   `admin_founder_invitations(p_request_id)`; expect `42501` today, so A4 stays
   open.
2. Change a moderator's role with `admin_set_user_role()` and call
   `admin_content_reports()` in the same session; record whether the old claim
   still passes (A3).
3. Remove an `entity_members` row, then call `entity_workspace()` and
   `school_class_change_save()` in the same session; expect `42501` on the next
   call.
4. Call `event_credit_add()` as an event editor and `can_manage_event_attendance()`
   for the same event; record the asymmetry (A8).
5. As `anon`, call `save_event_with_entities()`, `entity_workspace()`,
   `dj_workspace_residencies()`; expect no execute privilege.
6. Cross-entity: manager of school A calls every school RPC for school B; expect
   `42501` with the same text as for a missing listing.

## Related sessions

398 owns this contract. Consumers: 107, 113, 136, 137, 141, 208, 215, 216, 250,
252, 399, 400, 402, 404, 409.

## Ownership

Session 398. A change to a predicate updates this contract in the same change.

## Known gaps

- A3 and A4 are open behaviour risks, not proven defects. Neither was reproduced
  at runtime.
- No test asserts the matrix. The client guard tests cover routing only.
- No policy compares the JWT claim with `profiles.role`, so a demotion is
  eventually consistent, not immediate.
- `account_is_active()` cannot tell a guest from a deleted profile.
- Moderators cannot resolve content reports. The matrix records this as it is,
  not as a defect.

## Last verification date

2026-12-12.
