# Audit contract

## Purpose

State how the application records who changed what. Use it before you add a
mutation that another person may need to review.

## Scope

Covers `audit_logs`, the event trigger and the typed history tables. It does not
cover delivery attempts (see [notification-contract.md](notification-contract.md))
or analytics (see [analytics-privacy.md](analytics-privacy.md)).

## Rules

1. Write the audit row in the same transaction as the change. Never in a later
   request, and never from the browser.
2. Never update or delete an audit row.
3. An audit write must not block the mutation it observes. The event trigger is a
   plain insert and raises nothing. This is stated in
   `20260813000100_audit_logs.sql:13`.
4. Record the actor, the action, the entity type and ID, and the facts needed to
   explain the change. Keep free text out of the actor field.
5. Use a typed history table when the workflow needs an ordered timeline with a
   role or side per step. Use `audit_logs` for one action on one entity.
6. Absence is a defect. If a moderation, roster or decision path can change public
   or private facts and writes no row, record that gap instead of adding a second
   audit table.

### Shape of `audit_logs`

`20260813000100_audit_logs.sql` creates: `id`, `actor_id` (references
`auth.users`, nullable), `action`, `entity_type`, `entity_id`, `metadata` (jsonb)
and `created_at`. The index orders by `created_at desc`.

`docs/operations/workflow-lifecycle-contract.md` §4.8 also lists `before_state`,
`after_state`, `reason`, `target_type` and `target_id` "where available". These
are not in the base table. Confirm a column exists before you write it.

## Existing implementation references

| Topic | Source |
| --- | --- |
| Table, trigger and indexes | `20260813000100_audit_logs.sql`; `20260818000001_phase12_audit_indexes.sql`; `20260818000002_phase12_audit_constraints.sql` |
| Audit view and read RPC | `20260818000000_phase12_audit_view_and_rpc.sql` |
| Event change trigger | `log_event_change()` in `20260813000100_audit_logs.sql` |
| Submission audit trigger | `20260817000000_event_submissions.sql` |
| Import audit | `20260818000007_event_import_audit.sql` |
| Inquiry timeline | `instructor_inquiry_events` in `20261202080000_instructor_inquiries.sql` |
| Affiliation timeline | `school_instructor_relationship_history` in `20261205120100_school_instructor_relationships.sql` |
| Credit audit actions | `event.credit_*` rows written by `20261202030000_event_join_requests.sql` |
| Audit rules | `docs/operations/workflow-lifecycle-contract.md` §4.8 |
| Verified gaps | same document §4.8 and §8 (WO-2) |

## Verification status

The base table, its trigger comment and the two group indexes were read on
2026-12-12. The audit view and RPC were not read. No audit row was written.

## Related sessions

402 owns this contract. Consumers: 215, 216, 224, 231, 232, 246, 268, 269, 404,
406.

## Ownership

Session 402. A new audited action updates this table.

## Known gaps

- Guestbook moderation, roster and check-in changes, and artist–DJ link decisions
  write no `audit_logs` row. Session 402 closes this before session 404 adds
  actions.
- The audit view's filters are not documented here. Read
  `20260818000000_phase12_audit_view_and_rpc.sql` before you query it.
- No test asserts that a rejected write leaves no audit row.
- Whether a service-role writer can be distinguished from an end user in
  `audit_logs` is unverified.

## Last verification date

2026-12-12.
