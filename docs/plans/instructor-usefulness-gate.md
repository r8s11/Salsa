# Instructor inquiries: usefulness gate record

Session 118, 2026-12-04 (America/New_York). Written with the owner. Evidence-only record: it activates nothing, changes no code and sends no email.

Contract: [instructor ecosystem design](../superpowers/specs/2026-12-02-instructor-ecosystem-design.md), "Desk, validation and rollout" (release gate: collect instructor feedback on inquiry usefulness, confirm a student could continue the conversation, and never treat an email open as success) and "Boundaries and future opportunities". Also the [roadmap extension](../superpowers/specs/2026-12-02-instructor-roadmap-extension-design.md): the Release paragraph and the Phase 9 and Phase 11 rows.

## Environment and authorization

- **Real pilot exchange:** none authorized or run. The owner confirmed on 2026-12-04 that no real exchange has happened and no feedback has been collected.
- **Production access:** none used. No production data was read.
- **Disposable evidence used:** the local acceptance harness only. It is a temporary PostgreSQL 17 database with every migration replayed, at commit `092d43e`, using `scripts/artist-rsvp-acceptance/verify.mjs`. The only criterion that accepts disposable accounts is the delegate path.

## Criteria

The criteria were fixed before any collection. None is a numeric target and no threshold is invented. Allowed outcomes: **Demonstrated**, **Not demonstrated** (with what was observed), **Not collected** (with the unblocker and its owner).

| # | Criterion | What counts | Outcome | Evidence or unblocker |
|---|---|---|---|---|
| 1 | Exchange | A real inquiry in which the instructor replied and the student wrote after that reply. This must happen once as a guest and once as a signed-in member, read from stored records as a sequence only, never message text. | **Not collected** | No real exchange was authorized. Unblocker: the owner authorizes a pilot on production after migrations 102–107 and the Edge functions are applied. That pilot needs the verified instructor and one guest and one member student. The owner then reads the message sequence (sides and order only). Owner: product owner. |
| 2 | Instructor usefulness | At least two real instructors, the pilot and one other, each say in their own words that an inquiry gave enough to answer. Each also names any missing or wasted field. | **Not collected** | No instructor has been interviewed. Unblocker: once criterion 1 is met, the owner asks the pilot instructor and one other verified instructor the questions below and records consent first. Owner: product owner. |
| 3 | Student continuation | At least one real student (member or guest) confirms four things: they found the answer, they understood it was not a reservation, they replied, and the thread still worked after the link aged. | **Not collected** | No student has been interviewed. Unblocker: the student from criterion 1, with consent, is asked the questions below. The aged-link check needs a gap longer than the 48-hour link lifetime and the 24-hour guest idle limit. Owner: product owner. |
| 4 | Delegate path | A real or disposable-account delegate acts on assigned conversations only. | **Demonstrated** (disposable accounts) | Re-observed 2026-12-05 00:31 UTC: `node scripts/artist-rsvp-acceptance/verify.mjs --case K107D` → `K107D PASS` at `092d43e`. It shows:<br>• The delegate reads, replies, accepts and declines only assigned inquiries.<br>• The delegate is refused unassigned inquiries and other instructors' inquiries, and cannot complete or cancel.<br>• After a revoke or reassign the delegate's next call is refused.<br>• Ending the owner's authority ends the grant, and restoring it does not revive the grant.<br>Browser proof is in the session 107 handoff. **Limit:** fixtures, not a real delegate. A real delegate's view on whether they could do the job is still part of criterion 2's questions. |
| 5 | Attendance or booking source | An auditable source that tells real attendance or a completed booking apart from the instructor's own assertion. | **Not demonstrated** | Observed: the only end state is `completed`, which only the instructor can set (`instructor_inquiry_transition`, `20261202080000_instructor_inquiries.sql`). Nothing records a lesson taking place, a payment, or confirmation from the student. Event check-in (`20260831000000_phase5_host_attendance.sql`) covers events, not lessons. **Consequence:** no review, badge or listing may call anything "verified attendance" or "verified booking". Unblocker: a separately designed and approved source, for example student-confirmed attendance. Owner: product owner, through a future design session. |

## Consent and participants

| Participant role | Consent | Feedback |
|---|---|---|
| Pilot instructor | Not asked: no exchange yet | None |
| Second instructor | Not asked | None |
| Student (member or guest) | Not asked | None |
| Delegate (real) | Not asked | None |

No identities are recorded here. When feedback is collected, record consent first, per participant, and write only what each person agreed to share. Leave out names, email addresses, message text and inquiry content unless that person approves it.

### Questions to use

- **Instructors:**
  - Was the inquiry enough to answer without asking for more?
  - Which field was missing or wasted?
  - Were the statuses understandable?
  - Could a delegate do the job with only the assigned conversations?
  - Was anything confusing or unsafe?
- **Student:**
  - Could you find the answer?
  - Was it clear this was not a reservation?
  - Could you reply?
  - Did the thread still work after the link aged?

## What does not count

None of these counts as evidence, and none was used: an email open, a click, a notification, an accepted inquiry, a completion the instructor marked, a view count, or a role-played participant. Missing feedback is recorded as Not collected, never as 0 or passed.

## Release blockers (for session 110)

| Blocker | Criterion | Owner |
|---|---|---|
| No real exchange observed | 1 | Product owner: authorize and run the pilot exchange |
| No instructor usefulness feedback | 2 | Product owner: interview two instructors with consent |
| No student continuation feedback, including the aged link | 3 | Product owner: interview the pilot student with consent |
| Delegate path proven only with disposable accounts | 4 | Product owner: decide whether disposable proof is enough for release, or ask a real delegate in the criterion 2 interviews |
| No attendance or booking source | 5 | Product owner: decide whether reviews wait for a designed source |

These are release blockers, not failed tests.

## What later sessions may rely on

- **Reviews:** may not start. They need criteria 1, 2, 3 and 5 Demonstrated, and only criterion 4 is. Even then, a review session must design eligibility, reporting, moderation and instructor response itself, and may never call anything verified attendance without a source for criterion 5.
- **Commerce:** may not start from this record. Even with every criterion Demonstrated, commerce needs its own approved feature design. This record authorizes nothing.
- **Session 110 (release):** may rely on criterion 4 as disposable-account proof only, and must treat criteria 1–3 and 5 as open blockers.
- **Delegation as a product capability:** may be cited as built and tested (sessions 107 and 118), not as validated by users.

## Recommended next step

The owner authorizes a single pilot exchange on production once migrations 102–107 and the Edge functions are deployed and smoke-tested. That exchange is the verified instructor, one guest and one signed-in student, and it satisfies criterion 1. After it, ask the questions above with consent, then rerun this gate and update each row's outcome. Keep reviews and commerce out of scope until then.
