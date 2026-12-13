# Workflow lifecycle contract

Reviewed: 2026-12-12. Owner: session 400. Consumers: 398–414, and the request,
credit, attendance, review and Scene sessions named below.

This document inventories implemented and proposed workflows and compares the
patterns they can share. It does not rename a status, change an RPC, or create
a framework.

Evidence labels:

- **Source** — read from migrations or application code; not runtime proof.
- **Runtime** — executed against named fixtures; see §9.
- **Playbook** — design intent, not evidence of a running workflow.
- **Unknown** — no implementation or approved policy confirmed.

## 1. Scope and vocabulary

The shared words in this contract are:

`draft`, `pending`, `in_review`, `approved`, `rejected`, `withdrawn`,
`cancelled`, `ended`, `archived`, plus the outcome words `confirmed`,
`declined`, `completed`, `removed`.

They are a mapping target, not a new column. Each table keeps its own status
values and constraint. The shared word explains the meaning to a reader; it does
not replace the stored value.

## 2. Lifecycle comparison matrix

`Terminal` lists states that accept no further transition unless the row says
otherwise. `Audit` names the evidence that survives the change.

| Workflow | Stored states (source unless marked) | Actors | Terminal | Audit source |
| --- | --- | --- | --- | --- |
| Lesson inquiry (`instructor_inquiries`); no separate appointment record confirmed | new, viewed, responded, accepted, declined, completed, cancelled | requester, verified instructor or current delegate | declined, completed, cancelled | `instructor_inquiry_events` |
| Affiliation (`school_instructor_relationships`) | requested_by_instructor, invited_by_school, confirmed, declined, ended | owner/manager of each side | declined, ended (re-proposable) | `school_instructor_relationship_history` |
| Invitations: founder, lineup, artist–DJ link | founder pending/accepted/revoked; lineup invite row present; link pending/approved/declined/withdrawn | admins, bound recipient, poster/editor, listing representative, by domain | accepted/revoked, consumed invite, or link decision; expiry can be derived | Founder history/delivery attempts; `audit_logs` for lineup and immediate dual-representative artist–DJ link; no audit for link decisions |
| Review (playbook) | No implemented lifecycle confirmed | — | — | — |
| Content moderation (`content_reports`) | open, actioned, dismissed | active member reports; active platform admin resolves | actioned, dismissed | `audit_logs` on resolution |
| Event submission (`event_submissions`) | pending, in_review, needs_information, approved, rejected, withdrawn | submitter, moderator/admin | approved, rejected, withdrawn | `audit_logs` trigger |
| Community request | none (session 224 planned: Open, Considering, Trying, listed, closed) | requester, moderator | listed, closed | — |
| Feedback request (playbook); separate guestbook precedent | Feedback: no schema confirmed. Guestbook: pending, visible, hidden; `deleted_at` is separate | guestbook author and DJ owner | Hidden is a visibility state; soft-delete separate | No guestbook owner-moderation audit row confirmed |
| Recognition | none (sessions 245, 249–252, 268 planned) | peer, issuer, subject | removed, declined | — |
| Attendance | check-in active/reversed; RSVP main_list/waitlist + confirmed | host owner/manager/admin; artist owner | reversed; withdrawn; cancelled event | reversal columns, RSVP version fields; no `audit_logs` |
| Lineup credits (`event_credit_requests`) | pending, approved, declined, withdrawn; display-only `removed` | listing representative; poster/editor | approved, declined, withdrawn on request; credit may later be removed | `audit_logs` |
| Participation or feedback points (playbook) | No storage/state confirmed; not lineup credits | Occurrence staff or feedback recipient, by proposal | Unknown | Planned private ledger; no audit verified |

### 2.1 Lesson requests and appointments

| Field | Finding |
| --- | --- |
| Initial / terminal | `new` starts a request. `declined`, `completed`, `cancelled` close it. `accepted` means the inquiry was accepted, not a scheduled appointment, payment or reservation. No separate lesson scheduling state machine is confirmed. |
| Allowed transitions | `new → viewed` (provider). `new`/`viewed → responded` (provider). `responded → accepted` or `declined` (provider). `accepted → completed` (provider, role `instructor`). `new`/`viewed`/`responded`/`accepted → cancelled` (requester, or provider with role `instructor`). All in `instructor_inquiry_transition`. |
| Authorized actors | Requester; provider owner, controller or delegate resolved by `instructor_inquiry_provider_lock`; system at creation. |
| Preconditions | Same requester or current provider authority; guest access is scoped separately. Provider role uses the controller/ownership or delegate assignment check in `20261204110000_instructor_inquiry_delegation.sql`. The private helper locks the inquiry; `instructor_inquiry_set_status` and member/guest cancel RPCs are the public entry points. |
| Side effects | `viewed_at`, `first_response_at`, `closed_at`, `updated_at`; one `instructor_inquiry_events` row; outbox notices by trigger. |
| Expiration | No inquiry expiry. Guest link 48 hours; guest session 7 days absolute and 24 hours idle. |
| Cancellation | Requester or provider instructor, before a closed state. |
| Reversal | None. A closed inquiry stays closed; start a new inquiry. |
| Retry | A repeated message `client_key` returns the stored message. A repeated status change raises `55000`. |
| Concurrency | `select … for update` on the inquiry; one transition function; events append in the same transaction. |
| Audit | `instructor_inquiry_events` records `from_status`, `to_status`, `actor_side`, `actor_role`, `actor_user_id`, message sequence, time. |

### 2.2 Affiliations — implemented

| Field | Finding |
| --- | --- |
| States | `requested_by_instructor`, `invited_by_school`, `confirmed`, `declined`, `ended`. |
| Initial / edges | No row → `requested_by_instructor` or `invited_by_school`; counterpart approval → `confirmed`, decline → `declined`; proposer withdrawal of an initial proposal → `ended`. Either side can end a confirmed appointment. A proposal on a confirmed row leaves existing roles effective until approved. Decline or withdrawal of that proposal leaves the current roles intact. |
| Authorized actors | Owner or manager of the acting side (`entity_workspace_require`). The proposer cannot decide its own proposal. |
| Preconditions | Existing listings, one to six supported roles, current revision (zero for new pair). A crossed proposal with current or one-lower revision returns the original proposal; it is not consent. The original proposing account cannot approve from the opposite desk. |
| Side effects | `revision + 1`, `updated_at`, history row with before and after state; changes `school_instructor_is_current_appointment`, which feeds labels and discovery. |
| Expiration | None. |
| Cancellation | `withdraw` by the proposing side. |
| Reversal | `end` on a confirmed relationship. A new request or invite after `ended` is allowed. |
| Retry | Revision is optimistic locking (`40001` when stale). A crossed proposal returns the current row without a write. |
| Concurrency | `school_instructor_relationship_change` in `20261205120100_school_instructor_relationships.sql` serializes the pair before insert. Its authority check precedes the pair lock; no post-lock authority recheck is claimed. |
| Audit | `school_instructor_relationship_history`, keyed by `(school, instructor, revision)`, with `actor_side`, `action`, `before_state`, `after_state`, time. |

### 2.3 Lineup and artist–DJ invitations

| Field | Finding |
| --- | --- |
| States | `event_credit_invites` is a presence row, not a status row. `artist_dj_link_requests` stores `pending`, `approved`, `declined`, `withdrawn`. |
| Initial / edges | Credit: poster/editor creates a presence row; acceptance writes a credit and settles matching requests, while decline consumes the invite. Link: one representative starts `pending`; counterpart can approve or decline; requester can withdraw. A caller representing both profiles can link immediately. |
| Authorized actors | Poster/editor for a credit invite; listing representative to accept or decline; the other profile representative to decide a link; either representative to unlink. |
| Preconditions | Listing exists and is active; caller represents it; event is approved; the identity is not under a removal. |
| Side effects | Credit row (or `artists.dj_id`), invite deletion, request status, `audit_logs` for credits, none for link decisions. |
| Expiration | None. |
| Cancellation | Decline consumes the credit invite. `artist_dj_link_withdraw` records `withdrawn` on the requester's still-pending row; it does not delete the row. |
| Reversal | Credit removal writes `event_credit_removals`; a new invitation is private until the representative accepts. Unlink clears the public link. |
| Retry | Unique partial index on pending; `on conflict do nothing`; credit decide returns `already_decided`; link decide returns `already_decided`. |
| Concurrency | Credit path takes an event advisory lock and rechecks the manager role after the lock. Link path has no row lock; decide checks status, then updates. |
| Audit | Credits write `event.credit_*`. Direct linking by a representative of both profiles logs `artist.dj_link`; counterpart decisions and unlink write no audit row in `20261202070000_dj_artist_profile_links.sql`. |

### 2.4 Reviews — planned, no schema

Sessions 126 (eligibility, blocked) and 128 (publishing) define the intended
policy: one proof per account and instructor, reviewer cannot be the instructor,
delegate, owner or school member acting for that instructor, no second review on
the same proof, and a private draft before publication. No table, status
constraint or RPC exists. Treat every state as **unverified**. The check is
`\dt public.*review*` and a read of the session 126 handoff.

Expected mapping when built: `draft` while private, `pending` or `in_review`
while held, `approved` when published, `rejected` when refused, `withdrawn` when
the author removes it. Do not implement a review state machine from this
document.

### 2.5 Event submissions — implemented

| Field | Finding |
| --- | --- |
| States | `pending`, `in_review`, `needs_information`, `approved`, `rejected`, `withdrawn`. |
| Initial / edges | Starts `pending`; moderation can queue `in_review` / `needs_information`, reject, or approve. `approve_event_submission` accepts all three open states; `publish_own_event_submission` additionally requires `pending` for first publication. `approved` replays the linked ID instead of creating another event. `rejected` and `withdrawn` cannot be approved. See §9 for the distinction between the approval RPC and the separate desk update path. |
| Authorized actors | Submitter for their own row; moderator or admin for review. |
| Preconditions | Submission exists; status allows the move; approval input is valid; the effective data passes event validation. |
| Side effects | Event creation on approval; `reviewed_by`, `reviewed_at`, rejection reason and message; submitter email attempts; audit row. |
| Expiration | None. |
| Cancellation | Own active submitter may edit pending/rejected via RLS and the ownership trigger; only pending can be withdrawn through this owner path. Pending deletion is separate from withdrawal. `submissionsRepo.updateSubmission` uses RLS-governed direct update for review changes; approval is the separate RPC. |
| Reversal | None at submission level. The created event is edited, cancelled or archived separately. |
| Retry | `materialize_event_submission` returns the existing `approved_event_id` for an approved row. The member RPC checks the returned event's current status and does not republish an archived event. |
| Concurrency | The current `materialize_event_submission` locks the row with `FOR UPDATE` before checking approval state or inserting (`20261212120000_event_practical_facts.sql:43–131`). The moderator and member wrappers are in `20261120120000_registered_event_auto_publish.sql`; self-publish also takes a per-member transaction lock before quota checks. |
| Audit | `log_submission_change` trigger writes `submission.approved`, `.rejected`, `.withdrawn`, `.status_changed`, `.edited` with from and to status. |

The linked **event** has its own status: `draft` (staged), `pending` (awaiting
event review), `approved` (eligible for public projection), `rejected`
(review refusal), `cancelled` (occurrence stopped) and `archived` (removed from
listing). `organizer_update_event` and the admin event mutation path enforce
their own authority; none should be modeled as an edge of `event_submissions`.
`admin_take_down_event` archives eligible self-published events with an admin
reason and audit entry. It is not an approval rollback or a refund. The full
legacy event-edge graph is not established by the status constraint alone.

### 2.6 Community requests — planned, no schema

Session 224 (SC-23) defines Open → Considering → Trying → Event listed, or
an explained close. Organizers try ideas; linking a public **approved** event is
what establishes “Event listed,” not votes or intent. Keep request progress,
moderation visibility and linked event eligibility separate. Session 208's
private Scene threads/replies are storage and membership precedents only.
Exact edge authority, cancellation, expiration, reopening, concurrency, retry
and audit remain unknown until the request workflow exists.

Mapping target: `pending` (Open), `in_review` (Considering), a domain word for
Trying, `approved` (Event listed), `rejected` (closed with a reason).

### 2.7 Feedback requests — planned, with one implemented precedent

Sessions 226, 230–232 propose a consented text pilot and one focused question,
then replies with what worked, one change and one drill. Future clip feedback
can include a timestamp and has separate audience and revocation rules. No
request schema or executable edges were found. Initial/final states, exact
reviewer authority, expiration, cancellation and audit are unknown. Retrying,
moderating or spending a credit are separate operations; see §2.13.

The nearest implemented lifecycle is the DJ guestbook: `pending`, `visible`,
`hidden`, plus `deleted_at`. The author posts, the owner approves, hides or
soft-deletes, and the public read shows only `visible` and not deleted. Retry
protection is a duplicate-body rule for 24 hours, not an idempotency key. No
`audit_logs` row is written for moderation — a gap.

Do not treat guestbook moderation as the clip feedback contract.

### 2.8 Recognition — planned, no schema

Sessions 250–253 require a currently authorized instructor, dancer-approved
connection and recipient preview. A claim, inquiry, affiliation or roster
entry is not consent. One catalog milestone with constructive feedback is
proposed; the dancer may keep, decline, hide or remove it. Public sharing
requires separate per-award consent; withdrawal blocks new awards. Correction
or moderation should reverse any associated credit without exposing private
notes. Exact persisted states, eligibility key and TTL are unknown. Design
requires retry-safe issuance and an auditable reversal; neither is runtime proof.

### 2.9 Attendance — implemented, three sources

| Field | Finding |
| --- | --- |
| States | Roster rows have no status (`event_attendees`). Check-ins are active or reversed (`reversed_at`). Artist RSVPs are `main_list` or `waitlist`, each `confirmed` or not. |
| Allowed transitions | Add attendee → check in → reverse. Add RSVP → waitlist or main list, promote, confirm, withdraw, remove. Event cancelled or archived clears confirmation. |
| Authorized actors | Event organizer owner/manager or admin (`can_manage_event_attendance`); artist owner/manager for RSVPs; public guest for RSVP submit. |
| Preconditions | Event approved; organizer membership active; attendee row belongs to the event; one active check-in per attendee. |
| Side effects | Reversal fields, `updated_at`, RSVP version counters (`version`, `contact_version`, `acceptance_version`), notices. |
| Expiration | RSVP submit requires a future event date. No automatic check-in expiry. |
| Cancellation | Remove an unchecked attendee; reverse a check-in; set RSVP `confirmed` false; cancel the event. |
| Reversal | Arrival facts are immutable and a reversal cannot be cleared. A new arrival can create a new check-in. The immutability trigger does not lock every reversal metadata field. Attendee delete is restricted to never-checked-in rows. |
| Retry | RSVP relies on a unique `(event_id, email)` and version checks (`40001`). Check-in relies on a unique active index. |
| Concurrency | RSVP uses aggregate/event and row locks plus version comparison in `20261114235900_artist_workshop_rsvp.sql`. Check-in uses direct RLS-governed writes in `attendanceRepo.ts` and `event_check_ins_one_active_per_attendee_idx`; see `20260831000000_phase5_host_attendance.sql`. |
| Audit | Reversal columns on the check-in and version fields on the RSVP. No `audit_logs` rows for roster or check-in changes — a gap. |

### 2.10 Lineup association credits — implemented; not points

| Field | Finding |
| --- | --- |
| States | `pending`, `approved`, `declined`, `withdrawn`. `my_event_credit_requests` also displays `removed` when an approved credit is no longer listed. |
| Allowed transitions | Request → pending; approve → approved and credit written; decline → declined; requester withdraw → withdrawn; representative removal → credit deleted and display becomes `removed`; a fresh request after removal restores the credit. |
| Authorized actors | Representative of the listing (owner or manager) requests; poster or granted editor decides; representative removes. |
| Preconditions | Event approved; listing exists; requester represents it; not already listed; no removal newer than the request. |
| Side effects | Credit row, invite deletion, request decision fields, `audit_logs`. |
| Expiration | None. |
| Cancellation | Withdraw by the requester; decline by the poster. |
| Reversal | Removal writes `event_credit_removals`; a fresh approved request or accepted invitation is needed to restore credit. A prior approved request may display `removed` while its stored status remains `approved`. |
| Retry | Partial unique indexes; `on conflict do nothing`; repeated approve returns `already_decided`; crossed invite and request settle into one credit. |
| Concurrency | Advisory lock keyed by event; `for update` on the request; authority rechecked after the lock. |
| Audit | `audit_logs` for approve/decline, credit add/removal, accepted invite and crossed actions. Requester withdrawal and `blocked` do not insert an audit row in `20261202030000_event_join_requests.sql`. |

### 2.11 Moderation — reports are not visibility

| Dimension | Implemented rule |
| --- | --- |
| Initial / final | `content_reports.open` → `actioned` (hide an eligible comment) or `dismissed`. No reporter withdrawal, expiry, appeal or reopen path found. |
| Actor / eligibility | `submit_content_report` requires an active account, valid reason, active DJ or eligible visible comment. `admin_resolve_content_report` requires an active platform admin; a moderator claim alone does not grant it. |
| Effects / audit | Hide changes the comment and report in one transaction. DJ reports cannot perform hide. Review stamps actor/time and inserts `content_report.hide` or `.dismiss` into `audit_logs`. |
| Replay / concurrency | One open report per reporter and target; duplicate raises `23505`. Resolution locks the report; a second decision returns `P0002`. Hiding a report target is not an irreversible content state. |
| Reversal boundary | DJ guestbook approval/hide/soft-delete is a separate owner workflow. Hidden undeleted comments can become visible again according to the owner RPC; that does not reopen the report. No owner-action audit entry is established. |
| Implementation | [`20261201150000_content_reports.sql`](../../supabase/migrations/20261201150000_content_reports.sql) and [`20261201130000_dj_guestbook.sql`](../../supabase/migrations/20261201130000_dj_guestbook.sql). Session 127's student review dispute, reason and one-reopen policy is proposed, not an extension already shipped. |

### 2.12 Founder and listing requests — same labels, distinct effects

| Workflow | States, authority and preconditions | Effects, clocks and audit | Cancel, expire, reverse and retry |
| --- | --- | --- | --- |
| Founder access (`founder_access_requests`) | Public validated intake → `pending`; JWT admin reviews pending → `approved` / `rejected`. Rejection requires a reason code. | Approval permits issuance only; no mail or Host grant. Trigger records creation and status changes; reviewer and time recorded. Intake mail is separate. | No expiry/withdraw/reopen found. Pending normalized-email index dedupes intake to generic success. Conditional admin update has one winner; repeat `55000`. |
| Founder access credential (`founder_invitations`) | Admin issues for an approved request → `pending`. Bound recipient consumes a live pending token → `accepted`; authorized revocation → `revoked`. `expired` is derived from `expires_at`, not a stored state. | 72-hour expiry; hash stored, plaintext returned once. History records issue/accept/revoke without the token. Host provisioning is a separate signed-in call keyed to accepted invitation and approved request. It grants or reaffirms active organizer ownership, with audit on first provisioning. | Live pending credential blocks duplicate issuance; expired pending can be revoked and replaced. Reissue replaces under the request lock. Accepted invitation cannot be revoked through that credential path; revoke actual membership separately. Do not treat provisioning replay as read-only. |
| Invitation delivery (`founder_invitation_delivery_attempts`) | Admin claims an `attempting` delivery after eligibility; service completes `sent` or `failed`. | Logs attempt number, initiator, clocks and result. Provider acceptance is not mailbox delivery. Delivery never grants Host access. | Same-key attempting/sent claims dedupe; failure can retry through a new eligible issuance. There is no proven stale-attempt reclaim or provider reconciliation. Separate intake-mail workflow has different retry semantics. |
| Listing request (`listing_requests`) | Active member submits missing listing; scoped representative/admin submits event link or profile change. `pending` → admin `approved`/`rejected` or requester `withdrawn`. | Approval can record an existing listing, record a profile-change decision, or attempt an association. It does not grant ownership. Review records reviewer/time, applicant note and audit. Withdrawal has no audit insert in this path. | No expiry or reopening. Row locks protect decision/withdrawal; `23514` if settled; pending keys and serialized per-user cap. Duplicate `23505`. A removal guard can skip association: approved does not prove attachment. |
| Ownership claim (`entity_claims`) | Eligible signed-in claimant of active listing with no current active membership → `pending`; admin decides `approved`/`rejected`. `withdrawn` is constraint-valid; no enforcing writer confirmed. | Grants owner/manager membership according to kind/current authority, not requested label. Records review actor/time/note and audit. DJ approval additionally serializes the listing, checks claimant eligibility and requires a different admin. | No TTL or reopen confirmed. Pending uniqueness per listing/person; duplicate `23505`. Decision locks claim; settled `23514`. Non-DJ approvals on different rows have no verified listing-wide serialization. Revocation is membership removal, not rewriting the claim. |
| Organizer request (`organizer_requests`) | `pending` → `approved`/`rejected` in reconciliation RPCs only. Admin decides. Direct grants/policies do not enforce the same edges. | Reconciliation approval creates or reuses organizer and grants membership; it can update platform role independently of request status. It writes audit, but direct table writes do not go through that audit path. | No pending uniqueness, expiry or withdrawal path confirmed. Reconciliation RPC locks row; repeat `22023`. Effective deployed function body and attribution guarantees remain unverified. |

Source anchors: founder application/intake in `20260831000001_founder_access_requests.sql`,
`request-founder-access/index.ts`, review and delivery in `20260903000000_phase10_founder_delivery_reliability.sql`;
credential in `20260831000004_founder_invitations.sql`, `20260831000005_founder_invitation_rpcs.sql`
and `20260902000000_founder_reissue_and_history.sql`; listing in
`20261110000100_listing_requests.sql`; claims in `20261008000000_entity_workspaces.sql`
and `20261201050000_entity_claims_single_owner.sql`; organizer in
`20260830000001_phase6_host_organizer_access.sql` and `supabase/reconcile-prod-schema.sql`.

### 2.13 Participation points and feedback credits — proposals

| Candidate | Proposed lifecycle and actors | Integrity, cancellation and audit requirements |
| --- | --- | --- |
| School occurrence awards (254–258) | Dancer opts in to one occurrence, including drop-ins; authorized school staff confirms attendance after it happens, previews recipients, then grants a fixed private award. | One award per dancer/occurrence across retries and issuers. Dancer decline/removal and staff correction need a reversible record. Cancelled/rescheduled and recurring dates need explicit occurrence identity. TTL and stored states unknown. |
| Social occurrence awards (259–263) | At-door opt-in including walk-ins; organizer authorized for the exact occurrence confirms evidence and issues a fixed award even at a free event; issuer and occurrence visible privately. | Reuse check-in only if linked to consenting dancer. RSVP, payment, lineup role and shared code are not qualified proof. Dedupe with school awards for the same occurrence; corrections and cancellation must preserve evidence. No award writer or ledger found. |
| Feedback credits (264–271) | Compare informal give-one/ask-one to a credit balance only after a free text pilot. Accepted specific feedback can earn a credit; recipient confirms usefulness, moderator adjudicates disputes. The requester reserves credit for a focused request and spends only after accepted useful feedback. | Cancel, timeout or disallowed feedback returns the reservation. Keep private, atomic earned/reserved/spent/returned history with idempotent award/refund/correction. No self-awards, forced positivity, volume farming or purchase/media prerequisite. No stored state, expiry duration or enforcement proof. |

### 2.14 Workflow diagrams

The lesson path is one inquiry, not an appointment booking. The publication
path is a transition that creates a separate resource, not an event state alias.

```mermaid
stateDiagram-v2
  [*] --> new
  new --> viewed: provider opens
  new --> responded: provider replies
  viewed --> responded: provider replies
  responded --> accepted: provider accepts
  responded --> declined: provider declines
  accepted --> completed: instructor completes
  new --> cancelled: requester or instructor
  viewed --> cancelled: requester or instructor
  responded --> cancelled: requester or instructor
  accepted --> cancelled: requester or instructor
```

```mermaid
flowchart LR
  Intake[Submission intake] --> Queue[Pending review]
  Queue --> Approved[Approval under row lock]
  Approved --> Event[Approved event with its own lifecycle]
  Approved --> Link[Submission stores event ID]
  Retry[Approval retry] --> Link
  Event --> Takedown[Event cancellation or archival does not reopen submission]
```

## 3. Reuse existing mechanisms, not workflow states

| Mechanism | Reuse or copy this shape | Where it does not apply |
| --- | --- | --- |
| Authority and edge checks | Reuse `entity_workspace_require`, `event_credit_require_manager`, `instructor_inquiry_provider_lock` or `can_manage_event_attendance` only when the workflow uses that exact authority. Keep allowed edges with the writer. | Attendance and submission edits have direct RLS-governed writers. Legacy organizer review attribution and direct policies need separate review. |
| Transaction-local domain helper | `materialize_event_submission` already shares atomic publication across moderator approval and eligible self-publish. `instructor_inquiry_transition` already shares inquiry edge/timestamp/history logic across entry points. | Neither helper applies to other workflows. An “approved” label is not shared behavior. |
| Serializing competing intent | Row lock for a decision on an existing row; per-aggregate advisory lock before first insert or cross-row writes; revision checks for a stale form; a scoped unique key for replay. | Choose the actual collision key. Per-request locking does not serialize distinct requests for one listing. A constraint is not proof of complete authority or audit. |
| Time and side effects | Reuse transaction time (`now()`) for a single business decision and append audit/notification rows in the cause transaction where needed. Affiliation records one revision/time in the row and history. | No universal `updated_at` trigger or outbox contract across existing paths. Founder provider delivery runs after commit and has separate recovery behavior. |
| Reversal and display | Keep a distinct reversal record for irreversible history. Derive `removed`, expiration and current eligibility from their sources. | A hidden guestbook comment can become visible again. A historical approval is not proof of current access or association. |

No new runtime function is needed here. Error codes are compatibility
contracts, not interchangeable values. Shared test scenarios (unrelated
actor, stale revision, conflicting decision, duplicate input and one history
effect) are reusable without abstracting the work's state machine.

## 4. Reusable technical contract

These are rules for consumers. They add no table and no engine.

### 4.1 Transition validation

- Keep the allowed edges in exactly one server function per workflow. The
  comparison in `instructor_inquiry_transition` is the reference shape.
- Validate arguments and authorize the caller before revealing protected
  resource existence, current state or allowed edges. Recheck state under the
  lock; recheck revocable authority when the workflow requires it.
- Lock or compare a version before deciding. After waiting for a lock, resolve
  the actor again; authority can change while the transaction waits.
- Reject an unknown or disallowed edge with `55000`. Reject a malformed target
  with `22023`.
- A second decision on an already-decided row must be a defined outcome:
  either a result value such as `already_decided` or `55000`. Pick one per
  workflow and document it. Do not alternate.
- Do not derive a permission from a status word. `approved` on a claim grants
  membership; `approved` on a listing request only records a decision.

### 4.2 Server-side authorization

- Resolve the actor from `auth.uid()` and stored membership; never from a
  parameter.
- Check account state (`account_is_active`) and the entity state (active, not
  archived) in the same check.
- Use the narrowest existing seam. Do not add a new `is_owner` column, and do
  not treat a school affiliation or guest credit as roster authority.
- Revoke all table and function access, then grant execute to the exact role.
  Public reads go through dedicated read functions.
- For a hidden target, return the same not-found answer to an unauthorized caller
  as to a missing row. `instructor_inquiry_not_found` is the reference.
- Two admin predicates exist: `is_admin()` (JWT role) and `is_platform_admin()`.
  Confirm which one a consumer uses before copying a guard.

### 4.3 Transaction integrity

- Keep one transaction for each state change and its durable side effects.
  Enqueue transactional notices there when applicable; send after commit.
- Use a row lock, conditional write, or aggregate lock suited to the invariant.
  Use a partial unique index only when the policy calls for one pending row per
  identity.
- Write the history row from the same statement path as the status change.
- Never write a derived display state into the status column.

### 4.4 State-change timestamps

- Store `timestamptz`, never a local timestamp.
- Keep `created_at` and `updated_at`; update `updated_at` by trigger.
- Record the workflow moment separately: `reviewed_at`, `decided_at`,
  `closed_at`, `viewed_at`, `first_response_at`, `reversed_at`, `ended_at`.
- Use `now()` for a business decision and `clock_timestamp()` only where the
  order of two writes in one transaction matters (the affiliation history does
  this). Do not mix both for the same field.
- A reversal keeps the original time and adds its own. Never overwrite the
  original.

### 4.5 Error handling

| Code | Meaning | Use |
| --- | --- | --- |
| `42501` | Not authorized | Missing role, inactive account, hidden target |
| `P0002` | Not found | Row absent, or caller may not see it |
| `22023` | Invalid argument or target | Bad status word, bad field, bad role list |
| `23505` | Duplicate active request | Unique pending key |
| `55000` | Invalid transition or already decided | Wrong current state |
| `40001` | Stale revision | Optimistic lock lost |
| `23514` | Constraint refused (legacy) | Used for "already decided" in claims and listing requests; keep for compatibility |

Rules:

- Use a generic message for authorization and not-found. Do not reveal whether a
  private row exists.
- Keep internal notes in a separate column from applicant-visible text.
- Do not encode a user-facing label in an error message; the client maps the
  code.
- Existing codes are part of the API. Change one only with its consumer tests.

### 4.6 Idempotency

- Give every create path a natural key and a unique index. Examples: one pending
  request per `(entity, user)`, one credit per `(event, role, identity)`, one
  message per `client_key`.
- On conflict, return the existing outcome. Do not raise a duplicate error when
  the caller's intent is the same.
- For edits, use a version or revision in the `where` clause. A mismatch returns
  `40001` and no write.
- For a decision, a repeated call by the same actor returns the stored outcome; a
  call by a different actor returns "already decided". The credit path shows
  this; the claim path raises `23514`. Keep each workflow's existing behaviour
  until its owner changes it.
- A retry must not create a second history row. Key the history by revision or
  by `(workflow, intent)`.

### 4.7 Notification dispatch

- Enqueue in the transaction of the cause, with a unique `idempotency_key`.
- Store the facts needed to render; do not store a rendered body in the outbox.
- Claim with `for update skip locked`, set a lease token and expiry, and cap
  attempts. The existing outboxes use 5 attempts and a 23-hour cutoff.
- Recheck eligibility at claim time: account active, entity active, consent on,
  subject not closed or reversed. Suppress, do not send, when the check fails.
- On revocation, suppress pending and leased rows for the affected subject or
  category in the same transaction.
- Reuse the outbox matching the message class. Transactional and opt-in messages
  keep separate consent rules.

### 4.8 Audit evidence

- Use `audit_logs` for an action on an entity: `actor_id`, `action`,
  `entity_type`, `entity_id`, `metadata`, and where available `before_state`,
  `after_state`, `reason`, `target_type`, `target_id`.
- Use a dedicated history table when the workflow needs an ordered, typed
  timeline: inquiry events, affiliation revisions.
- Write audit in the same transaction as the change. Never update or delete an
  audit row.
- Record from and to state, the actor side or role, the reason, and the source
  reference (request id, message id, revision).
- Missing dedicated audit is an observed gap, not proof of missing all history.
  Guestbook owner moderation and artist–DJ counterpart decisions lack an
  audit entry; attendance reversal has actor/time columns but no dedicated
  audit log. Sessions 402/404 own audit policy and moderation requirements.

## 5. Mapping to the shared vocabulary

| Shared word | Existing values that mean it | Do not conflate with |
| --- | --- | --- |
| `draft` | event `draft`; planned review draft | `pending` (awaiting a decision) |
| `pending` | request `pending`; guestbook `pending`; outbox `pending` | `in_review`; delivery retry |
| `in_review` | submission `in_review`; `needs_information` is a sub-state | `pending` |
| `approved` | claim, listing, credit, organizer, submission, link request | `confirmed`, `accepted`, `listed` |
| `rejected` | claim, listing, organizer, submission | `declined` (counterpart said no) |
| `withdrawn` | submission, claim, listing, credit request, link request | `cancelled` (a scheduled thing) |
| `cancelled` | inquiry, event | `ended`, `withdrawn` |
| `ended` | affiliation; inquiry has `completed` instead | `archived` |
| `archived` | entity, event | `removed` |
| `confirmed` | affiliation consent; RSVP attendance | `approved` |
| `completed` | inquiry service finished | `ended` |
| `removed` | derived credit state; membership status | `archived` |
| `new` / `viewed` / `responded` | inquiry received / opened / provider replied | a moderator review lane |
| `pending` proposal | affiliation `requested_by_instructor`, `invited_by_school`; a confirmed link can also carry a separate proposal | `confirmed` existing roles |
| `accepted` / `revoked` / derived `expired` | founder credential consumed / revoked / elapsed; inquiry `accepted` means a provider decision only | Host access, provider delivery or verified booking |
| `visible` / `hidden` | guestbook display while not deleted | report `actioned` / `dismissed`, or soft deletion |
| `attempting` / `sent` / `failed` | founder invitation delivery outcomes | application or credential decisions |
| `main_list` / `waitlist` / `confirmed` | RSVP placement plus separate confirmation flag | physical attendance or payment |
| active / reversed | check-in derived from `reversed_at`, with actor/reason on reversal | cancelling the event or deleting the attendee |

Conflicts to resolve in prose, not by renaming:

1. **`approved` is overloaded.** For a claim it grants access. For a submission
   it publishes. For a listing request it records a decision and sometimes
   writes an association. A consumer must read the workflow, not the word.
2. **`pending` covers four different waits**: applicant, moderator, recipient,
   and delivery retry.
3. **`confirmed` has two meanings**: mutual consent (affiliation) and attendance
   (RSVP). Both are correct in their domain.
4. **`rejected` and `declined` split by who refused**: a reviewer or moderator
   rejects; a counterpart declines.
5. **`cancelled`, `ended`, `withdrawn`, `archived`, `removed` are five different
   exits.** `cancelled` stops a scheduled occurrence; `ended` closes a
   relationship; `withdrawn` is the applicant's own exit; `archived` is a
   listing's storage state; `removed` is a derived credit state.
6. **Reports use `open`, `actioned`, `dismissed`.** Map to `pending`, `approved`,
   `rejected` for reading only.
7. **Scene's planned `Open → Considering → Trying → listed`** has no stored
   vocabulary yet. Session 224 owns it.

## 6. Terminal states and reopening

- **Final for that record:** closed inquiry, withdrawn submission, resolved
  report, consumed credential and reversed check-in. Replay may return the
  prior result without opening a new decision. Terminal status does not
  necessarily forbid other authorized edits (for example, submission detail
  edits after rejection).
- **New intent:** new claim, request, invite or inquiry when its entry guard
  allows it. Affiliation may re-propose on the same pair with a new revision.
- **Separate restoration:** guestbook owner approval changes visibility, not the
  report decision. A fresh lineup consent can restore an association, not
  rewrite the earlier approval. Restoring an event does not reopen the submission.

## 7. Preserve these domain rules

Do not flatten these into one model:

- Review eligibility needs a completed service. Recognition may accept a
  self-log or peer thanks.
- Affiliation consent needs both sides; a claim needs one reviewer.
- Event submission approval creates an event; listing request approval may only
  link or record.
- Check-in reversal is permanent; credit removal is reversible by new consent.
- RSVP confirmation is not attendance; check-in is not payment.
- Scene moderation has an operator conflict-of-interest rule; review moderation
  has a private dispute. Both share intake, not decisions.
- Transactional reminders send without marketing consent; Scene and digest
  notices require opt-in.

## 8. Implementation opportunities

None of these are executed here.

| ID | Opportunity | Owner | Trigger | Risk if skipped |
| --- | --- | --- | --- | --- |
| WO-1 | Reuse a domain-specific label helper only if a second consumer truly needs the same mapping | Domain owner | No current need shown | Shared strings can hide distinct decisions |
| WO-2 | Audit coverage for guestbook moderation, roster/check-in changes and artist–DJ link decisions | 402 | Before 404 or 141 | Unreviewable removal of a comment, credit or check-in |
| WO-3 | One outbox adoption checklist; no new outbox table | 403 | Before 124, 129, 214 | A sender without claim-time consent recheck |
| WO-4 | Inventory the shared authorization seams and the two admin predicates | 398 | Before 215–216 or 252 | Copying `is_admin` where `is_platform_admin` is required |
| WO-5 | Award ledger and reversal contract | 406 | Before 246, 268, 269 | Double award and no reversal trail |
| WO-6 | Shared fixtures for two actors, two sides, one pending row and one revoked role | 412 | Before 136, 141, 258 | Every proof rebuilds roles and passes by accident |
| WO-7 | Extend report intake targets, keep decision effects separate | 404 | Before 216 or 232 | Scene reports forced into DJ comment targets |
| WO-8 | Approval serialization and replay guard documented in §2.5 | 400 | Applied | Do not bypass the shared materializer |

Explicitly rejected:

- A universal `workflows` table or a generic transition engine.
- One shared `status` enum column across the request tables.
- Renaming stored values to the shared vocabulary.
- A new notification service to replace the existing outboxes.
- A universal consent field; consent is per purpose.

## 9. Verification and open findings

| Evidence on Parrot | What it proves |
| --- | --- |
| `node scripts/artist-rsvp-acceptance/verify.mjs --case K104` | Inquiry edge, actor and closed-thread behavior against isolated fixtures. |
| `node scripts/artist-rsvp-acceptance/verify.mjs --case K112` | Affiliation authority, proposal conflict/replay, stale revision, confirmed-role changes and history. |
| `node scripts/artist-rsvp-acceptance/verify.mjs --case K54` | Concurrent lineup decisions and crossed invite/request converge without double credit. |
| `node scripts/artist-rsvp-acceptance/verify.mjs --case F4` / `--case F6` | Duplicate normalized-email RSVP preserves the original; concurrent promotions and capacity changes respect aggregate limits. |
| Read-only `pg_constraint` catalog check on Parrot dev | Confirms listed status constraints for existing request, affiliation, report, founder credential, credit and event lanes; not proof of per-edge enforcement or production parity. |
| `CONTAINER=<fixture> bash supabase/manual/submission-approval-concurrency.sh` | Full migration replay in a network-isolated Parrot Postgres 17 fixture. Denied unrelated and invalid approvals; a second approval returned the same event. An approval lost to an already-held rejection lock and refused the rejected state on retry. |

- **Submission desk is not the approval RPC.** Owner edits are constrained by
  `20261121220000_submitter_submission_update_guard.sql`; the moderator desk
  has a separate direct update path without an expected prior status. The
  rejection-first fixture passed; the opposite direction is not certified.
  Do not claim all desk writes obey first-decision-wins. Event states (`draft`, `pending`, `approved`,
  `rejected`, `cancelled`, `archived`) are independent of submission review.
- **Competing decisions still need proof outside the tested lanes.** Artist–DJ
  counterpart decisions have a source-level read/update race. Non-DJ claim
  decisions lack a verified listing-wide lock. Neither gap is marked as
  reproduced. Organizer reconciliation SQL cannot certify the effective
  deployed path, and direct policies are not the same lifecycle enforcement.
- **Audit/visibility boundaries:** review whether DJ-owner reapproval should
  undo a platform hide. Confirm whether listing-request approval without a
  resulting association should expose a different result. Neither change
  belongs in this audit.
- **Candidates are not verified:** no implemented student review/dispute,
  Scene request closure, Practice Room feedback, recognition or participation
  point workflow was confirmed. No tests claim those edges passed.
