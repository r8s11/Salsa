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

## Evidence table (session 405, 2026-12-13)

| Claim | Source row | Who can create it | Revocation | Strength |
| --- | --- | --- | --- | --- |
| Confirmed lesson | `instructor_inquiries` with provider `accepted`/`completed` status | instructor owner or authorized member (RPC `instructor_inquiry_reply`, status RPCs) | inquiry cancel or moderation reversal updates the status | sufficient for the inquiry outcome metric; insufficient as proof of attendance or payment |
| Attended session | `event_check_ins` (+ `event_attendees`) | host staff through the host check-in RPC | `reversed_at`/`reversed_by` with a reason (`20261109000200_host_check_in_reversal`) | sufficient for host counts; insufficient as payment proof |
| Taught session | `event_credits` (role instructor) plus `event_credit_removals` | organizer/representative decision, then the credited party accepts | removal row is kept (`event_credit_removals`), so history survives | sufficient for a lineup credit; insufficient as a teaching-quality claim |
| Claimed listing | `entity_claims` (approved) or active owner `entity_members` | claimant request, reviewer decision | claim status change or owner membership removal | sufficient for control of the page (trust label `control`); insufficient for teaching qualification |
| Verified affiliation | `school_instructor_relationships` confirmed by both sides | school manager on one side, instructor on the other | relationship status change | sufficient for the `affiliation` trust label; insufficient for roster authority |
| Saved instructor | `instructor_saves` via `save_instructor` | signed-in active member | unsave RPC or account deletion (cascade) | sufficient as demand signal; insufficient for any credential |
| Purchased service | payment provider record plus Shopify order | the provider webhook, not the browser | refund or chargeback | sufficient for purchase; insufficient for attendance |
| Self-report | profile fields a person edits (`instructor_training_entries`, bio, credentials) | the owner of the profile | the owner edits or deletes it | insufficient for any verified decision; shown as stated only |

## Predicates for 126, 249 and 250 over existing data

- **126 (review eligibility):** `exists (select 1 from event_check_ins i where i.event_id = e.id and i.attendee_id = a.id and i.reversed_at is null)` AND the attendee's profile is active AND the event has started. This is the strongest existing evidence; it proves attendance, not a completed lesson or payment, so a review built on it must say "attended", not "took a lesson".
- **249/250 (recognition and trust):** reuse `instructor_trust_labels` (control, affiliation, credential) and `instructor_saves_count` for demand; no new predicate is invented. A recognition that needs teaching quality has no evidence today.

## Evidence the database cannot produce today

- A completed-lesson record that ties attendance to payment for one inquiry.
- A verified credential (only self-stated entries exist).
- A review with a schema (126/128 blocked).
- A verified purchase-to-attendance link beyond the provider record.

## Self-evidence and duplicate rule

One person's row never counts twice for the same decision, and nobody's own statement counts as verification of themselves: a person cannot be both the issuer and the subject of the evidence (no self-credit, no self-affiliation confirmation, no self-review), and a decision reads each source row at most once (a duplicate check-in or credit is one event after reversal-aware dedupe). A derived label from a person's own stated field is marked stated, never verified.
