# Workflow lifecycle

## Purpose

Point readers to the one lifecycle contract, and state the rules that every
request, review and record workflow follows. Use it before you add a status, a
transition function or a request table.

## Scope

Covers the shared conventions only. The per-workflow matrix, states, transitions,
actors, side effects and audit sources live in
`docs/operations/workflow-lifecycle-contract.md`. This document does not repeat
them.

## Rules

The eight shared patterns, stated once:

1. One guarded RPC owns a transition. Tables are revoked from clients.
2. The server resolves the actor. No role parameter.
3. A row lock, advisory lock or revision check comes before the write.
4. "One active request per key" is a partial unique index.
5. The cause, its history row and its notice commit in one transaction.
6. The outbox is the notification seam. See
   [notification-contract.md](notification-contract.md).
7. A reversal is recorded, not deleted. See
   [idempotency-and-reversals.md](idempotency-and-reversals.md).
8. A display state may be derived. Do not store it in the status column.

Shared vocabulary, terminal rules and the seven known conflicts are in the
operation contract, §1 and §5–§7. Key points to keep:

- `approved` is overloaded: access for a claim, publication for a submission, a
  decision for a listing request. Read the workflow, not the word.
- `rejected` is a reviewer's refusal. `declined` is a counterpart's refusal.
- Reopening uses a new row. Do not flip a terminal row back to pending.

Rejected designs, restated so they are not retried:

- A universal `workflows` table or a generic transition engine.
- One shared `status` enum across request tables.
- Renaming stored values to the shared vocabulary.
- A universal consent field.

## Existing implementation references

| Topic | Source |
| --- | --- |
| Workflow matrix, 10 workflows | `docs/operations/workflow-lifecycle-contract.md` §2 |
| Shared conventions | same document §3–§4 |
| Status mapping and conflicts | same document §5 |
| Terminal and reopen rules | same document §6 |
| Domain rules to preserve | same document §7 |
| Implementation opportunities WO-1–WO-8 | same document §8 |
| Inquiry transition function | `instructor_inquiry_transition()` in `20261202080000_instructor_inquiries.sql:163` |
| Affiliation revision and history | `20261205120100_school_instructor_relationships.sql` |
| Submission states and audit trigger | `20260817000000_event_submissions.sql` |
| Credit request states | `20261202030000_event_join_requests.sql` |
| Link request states | `20261202070000_dj_artist_profile_links.sql` |
| Attendance and check-in | `20260831000000_phase5_host_attendance.sql` |
| Scene membership gate | `20261211000000_scene_board_security.sql` |

## Verification status

The operation contract was source read on 2026-12-11. Its evidence labels separate
verified, playbook and unverified rows. This pointer document adds no new claim.
No workflow was executed.

## Related sessions

400 owns this contract. Consumers: 398–414, plus 126, 128, 224, 231, 245, 249–252,
258, 268, 269.

## Ownership

Session 400. A new workflow adds a section to the operation contract and, if it
changes a shared convention, a line here.

## Known gaps

- Reviews, community requests, feedback requests and recognition have no schema.
  Their rows are policy, not verified code.
- `approve_event_submission` and the submission concurrency guard are unverified
  (operation contract §9). Confirm the guard before you depend on it.
- WO-1 (a shared status label helper) and WO-4 (an authorization seam inventory)
  are not implemented.
- This contract and the operation contract must not diverge. Extend the operation
  document first.

## Last verification date

2026-12-12.
