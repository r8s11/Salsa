# Moderation contract

## Purpose

State how a report is taken, how content is hidden and who decides. Use it before
you add a report target, a hiding action or a moderation queue.

## Scope

Covers report intake, review decisions and hiding actions. It does not cover the
review of a listing claim or a submission payload beyond the decision state; see
[workflow-lifecycle.md](workflow-lifecycle.md).

## Rules

1. Intake is open to an active signed-in account. It is not open to anonymous
   visitors.
2. A report names one target by kind and ID. One target kind per row, one table.
3. A reporter cannot open a second report on the same target while one is open.
   Enforce it with a partial unique index.
4. Validate the target at intake: it must exist and be publicly readable. Return
   the same not-found answer for a hidden target as for a missing one.
5. Keep the report and the decision separate. `open`, `actioned` and `dismissed`
   are report states. A hide, archive or removal is a separate change with its own
   effect and its own audit row.
6. A moderator is not the subject of the decision where the workflow forbids it.
   Read the workflow's conflict rule before you add a decision.
7. Read decisions through a moderator-only path. Do not expose the reporter's
   identity in a public view.

### Report shape

`public.content_reports` checks `target_kind in ('dj','comment')` and
`reason in ('spam','harassment','inappropriate','other')`, limits `note` to 1000
characters, and defaults `status` to `open`. A unique index covers
`(reporter_id, target_kind, target_id)` where the row is open. A partial index
orders the open queue by `created_at desc`. `submit_content_report()` requires an
active account (`42501`), a valid argument (`22023`) and a visible target
(`P0002`).

## Existing implementation references

| Topic | Source |
| --- | --- |
| Report table and intake RPC | `20261201150000_content_reports.sql` |
| Submission review states | `20260817000000_event_submissions.sql` |
| Moderator predicate | `is_moderator()` in `20260817000000_event_submissions.sql:25` |
| Guestbook status and hiding | `20261201130000_dj_guestbook.sql`; `20261201140000_dj_guestbook_own_comments.sql` |
| Guestbook moderation row in the desk | `src/features/workspaces/components/DjModerationRow.tsx` |
| Block | `20261201110000_dj_blocks.sql` |
| Scene membership gate | `20261211000000_scene_board_security.sql` |
| Planned scene states | `docs/operations/workflow-lifecycle-contract.md` §2 and §5 |
| Preserved conflict rules | same document §7 |

## Verification status

The report table and the first part of its intake RPC were read on 2026-12-12.
The duplicate-report branch at the end of that RPC was not read. The guestbook and
scene tables were listed, not read. No moderation action was executed.

## Related sessions

404 owns this contract. Consumers: 216, 224, 231, 232, 246, 258, 268, 402.

## Ownership

Session 404. A new target kind adds a row to the target list and a check value.

## Known gaps

- Reports accept only a DJ page or a guestbook comment. Events, venues, schools,
  artists, instructors and Scene posts have no intake path. Session 404 closes
  this before session 216 or 232 needs it.
- Guestbook moderation writes no audit row.
- The duplicate-report response is unverified. Read the `unique_violation` branch
  before you depend on it.
- Scene has a membership gate but no request or moderation states in the schema.
  Session 224 owns that state machine.
- No test covers a moderator deciding their own target.

## Last verification date

2026-12-12.

## Session 404 verification (2026-12-13)

Intake exists only where the contract states: `submit_content_report` found in `supabase/migrations/20261201150000_content_reports.sql`; reports cover DJ pages and guestbook comments. No new report target, hide/restore RPC, or audit row was executed in this pass. Remaining gaps unchanged: events/venues/schools/artists/instructors/Scene have no intake path; guestbook moderation writes no audit row; duplicate-report branch and self-moderation test unverified.

## Controls table (session 404, 2026-12-13)

| Control | Target kind | Who may act | Audit entry |
| --- | --- | --- | --- |
| Report intake | `dj`, `comment` | any active signed-in member (`submit_content_report`) | none at intake; the report row is the record |
| Triage queue | open reports | platform admin (`admin_content_reports`) | none (read only) |
| Decision hide | comment | platform admin (`admin_resolve_content_report(..., 'hide')`) | `content_report.hide` with target kind and id |
| Decision dismiss | any open report | platform admin | `content_report.dismiss` |
| Author reply | guestbook comment owner | the comment owner (own-comments RPC) | none |
| Hide by owner | comment | the comment owner or a moderator | none (a known gap: the guestbook writes no audit row) |
| Restore | hidden comment | moderator desk | none |
| Block | DJ page from a member | DJ owner (`dj_block`, `dj_unblock`) | none (the block row is the record) |
| Mute | DJ page for a member | the member (`member_mute_dj`, `member_unmute_dj`) | none |
| Appeal | none | none | no appeal table or RPC exists |

## Abuse cases per surface

- **DJ page:** spam guestbook comments, harassment in a comment, impersonation; blocking is the owner's tool, and a block is never disclosed to the blocked member.
- **Guestbook comment:** a hidden comment stays in the table (status change), and the reporter's identity is never shown to the DJ.
- **Event submission:** rejected or pending rows are hidden from the public view; approval is a moderator decision.
- **Member profile and username:** reserved names are refused; username changes are versioned (see `member-usernames.md`).
- **Scene (planned):** a membership gate exists but no request or moderation state; 224 owns it.
- **Duplicate reports:** one open report per reporter and target; the second attempt raises `23505`.

## Rules not added

No automated classification and no second report table were added. Report targets beyond DJ and comment stay a gap for 216/232.
