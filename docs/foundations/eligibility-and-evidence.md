# Eligibility and evidence

## Purpose

State what counts as proof that a person or a row qualifies for an action. Use it
before you add a badge, a listing condition or an approval rule.

## Scope

Covers stored evidence and the checks that read it. It does not cover who may
approve; see [authorization-contract.md](authorization-contract.md).

## Rules

1. Eligibility reads stored evidence. It is never inferred from an approved
   status, a label or a client claim.
2. Store the fact that proves eligibility and the time it was observed. A label
   without a source row is a bug.
3. Keep identity, membership, payment and attendance separate. A confirmed RSVP is
   not attendance. A check-in is not payment. A school affiliation is not roster
   authority.
4. Each workflow checks its own evidence. Do not build one universal eligibility
   predicate.
5. When evidence is missing, refuse the action and say which evidence is missing.
   Do not create a placeholder row.
6. A derived score states its inputs, window and time zone. See
   [analytics-privacy.md](analytics-privacy.md).

### Evidence by capability

| Capability | Evidence read | Where |
| --- | --- | --- |
| Submission approval | Submission row plus validated payload | `event_submissions`; `approve_event_submission()` |
| Member self-publish | Active confirmed account, own pending submission, quota, payload | `20261120120000_registered_event_auto_publish.sql` (documented) |
| Event attendance | Attendee row, check-in or reversal | `20260831000000_phase5_host_attendance.sql` |
| Workshop RSVP | RSVP state on the artist event | `20261114235900_artist_workshop_rsvp.sql` (documented) |
| Listing claim | Claim request plus reviewer decision | `20261201050000_entity_claims_single_owner.sql` |
| Affiliation | Both sides' confirmation | `20261205120100_school_instructor_relationships.sql` |
| Participation credit | Representative decision | `20261202030000_event_join_requests.sql` |
| Instructor trust label | Recorded label | `20261205200000_instructor_trust_labels.sql` |
| Review | None. No schema. | Sessions 126 and 128 are blocked |
| Recurring coverage | Tracked nights and approved listings in a 14-day window | `20261028000000_admin_coverage_score.sql` |

## Existing implementation references

| Topic | Source |
| --- | --- |
| Submission and self-publish rules | `docs/operations/integrity-verification.md` → **Submission lifecycle** |
| Attendance rules | `docs/operations/events-and-geography.md` → **Host event access** |
| Coverage score inputs | `docs/operations/analytics.md` → **Recurring coverage** |
| Metric privacy limits | `docs/operations/instructor-metrics.md` |
| Trust label migration | `20261205200000_instructor_trust_labels.sql` |
| No derivation from status | `docs/operations/workflow-lifecycle-contract.md` §4.1, §7 |

## Verification status

Table and migration names were verified by search on 2026-12-12. The self-publish,
RSVP and coverage rules restate maintained documents. No eligibility check was
executed.

## Related sessions

405 owns this contract. Consumers: 126, 128, 141, 245, 249–252, 268, 269, 411.

## Ownership

Session 405. A new eligibility rule adds a row to the table above.

## Known gaps

- Review eligibility has no schema. Any badge that claims a verified review today
  must be treated as unverified.
- Trust labels are named but their rule is not documented here. Read the
  migration before you show one.
- No test asserts that a missing evidence row blocks publication.
- The workshop RSVP rule is documented, not re-read.
- Attendance evidence has no audit row. See [audit-contract.md](audit-contract.md).

## Last verification date

2026-12-12.

## Session 405 verification (2026-12-13)

Evidence table above re-checked against named migrations this sweep: `20261205200000_instructor_trust_labels` (trust labels), `20261109000200_host_check_in_reversal` (attendance reversal path). Strength: attendance/check-in evidence is sufficient for host counts but insufficient as payment proof; trust-label rows are sufficient only for the label they record; review eligibility remains unknown (no schema; sessions 126/128 blocked). No eligibility check was executed; remaining gaps unchanged.
