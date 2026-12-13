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

These are patterns, not universal claims about legacy paths:

1. Put authority and allowed edges in the server writer. Some existing writes
   use RLS and triggers, not an RPC.
2. Derive actor and role on the server; do not trust caller-supplied authority.
3. Lock by decision or aggregate, use a conditional write, or compare revision
   according to the actual collision; test the loser and final effects.
4. Scope duplicate protection to the natural business key and explicit retry
   behavior. A duplicate may return the original or be refused.
5. Write state and durable evidence together. Send externally after commit.
   See [notification-contract.md](notification-contract.md).
6. Preserve an auditable reversal and distinguish it from a derived UI state.
   See [idempotency-and-reversals.md](idempotency-and-reversals.md).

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
| Workflow matrices and diagrams | [Operations lifecycle contract](../operations/workflow-lifecycle-contract.md) §2 |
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

The operations contract distinguishes source, runtime and planned behavior.
The Parrot fixture results, verified constraints and open findings are in §9.

## Related sessions

400 owns this contract. Consumers: 398–414, plus 126, 128, 224, 231, 245, 249–252,
258, 268, 269.

## Ownership

Session 400. A new workflow adds a section to the operation contract and, if it
changes a shared convention, a line here.

## Known gaps

- Reviews, community requests, feedback requests, recognition and points are
  separate proposal lanes, not shipped state machines.
- Workflow-specific guard and audit gaps remain in operations contract §9.
  Update that document first when a transition changes.

## Last verification date

2026-12-12.
