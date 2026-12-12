# Foundation execution waves

## Purpose

Recommend a dispatch order for sessions 397–414 that maximises reuse and reduces
concurrent write conflicts. This is a schedule, not a dependency set.

## Scope

Covers the 18 Stage AF sessions only. It uses the existing dispatcher, assignment
and claim tools. It adds no dispatcher, task manager, claim mechanism or approval
system.

## What the existing tooling does

| Need | Existing mechanism | Limit that shapes this plan |
| --- | --- | --- |
| Choose the next task | `npm run plan:next` (`--runner`, `--capabilities`, `--json`) | Selects in backlog order and ignores claims. It returns 285 today, not an AF session: 97 earlier tasks are eligible. |
| List eligible work | `npm run plan:ready` / `plan:blocked` (`--json`) | Reuse hints, not a gate. |
| Reserve a task for a runner | `npm run plan:assign -- <id> --group <name>` or `--model` | The only way to give two parallel runners different tasks. Changing an assignment changes no dependency. |
| Take a task | `npm run plan:claim -- <id>` | Shared per clone through `git rev-parse --git-common-dir`. Stop when another owner holds an active claim. |
| Finish | `npm run check:evidence -- --session <id>`, then `npm run plan:review -- --complete <id>`, then `npm run plan:release -- <id>` | Completion needs current evidence. |
| Inspect state | `npm run plan:claims`, `npm run plan:assignments` | 387 holds an active claim; 272 and 273 are stale. Leave them alone. |

Wave number is not stored anywhere. It is a human schedule. Sessions stay `todo`,
`needs: []`, and in their current backlog order.

### Why order alone cannot parallelise

`plan:next` walks the backlog from the top. Run on 2026-12-12, it selects 285 and
reports 97 skipped earlier tasks. The AF records sit at the end of the backlog, so
no runner reaches them by order while earlier work stays open.

An assignment does not change that. `plan:assign --group` records who should run a
task. It does not move the task up, and `--runner` filters rather than jumps.

So the AF waves use the one other existing path: **name the session ID and claim
it**. `npm run plan:claim -- 398` records the same owner, worktree, baseline and
heartbeat as a selected task, and completion uses the same evidence and review
path. Two differences are real and must be recorded:

- The claim is not the output of `plan:next`, so say which wave and why.
- `plan:next` is still the default flow. Use it for ordinary work; use the named
  claim only for a scheduled AF wave.

Do not reorder the backlog to make AF come first, and do not mark earlier tasks
done to clear the queue.

## Waves

Waves are scheduling preferences. A session may start earlier when its inputs are
ready. It must not start while a conflicting session holds the same files.

| Wave | Sessions | Reason |
| --- | --- | --- |
| 1 — Inventory | 397 | Every other session uses the inventory as its map. |
| 2 — Security and authority | 398, 399, 401, 408 | Roles, ownership, consent and public visibility decide who may act and what may be seen. Later contracts cite them. |
| 3 — Domain mechanisms | 400, 402, 403, 404, 405, 406, 407, 409 | Each needs a Wave 2 answer about the actor, the owner or the visible row. |
| 4 — Implementation acceleration | 410, 411, 412, 413 | Components, metrics, fixtures and journeys consume the Wave 2–3 contracts. |
| 5 — Release reliability | 414 | The release checklist can only name the checks the other sessions actually use. |

### Can session 412 start earlier?

Partly. Split its own deliverables:

- **Fixture catalogue, naming rule, date base, gap list** — read-only. It needs
  only `src/test/`, the two test kits, `supabase/tests/` and the acceptance
  scripts. Start it in Wave 2, in parallel with 398–401, and in a lane of its own.
- **One shared builder adopted by two existing tests** — needs the role names from
  399, the request states from 400 and the consent shape from 401. Start this part
  after Wave 3. Do not adopt it earlier, because the names will change.

Recommendation: run 412 in Wave 2 for the catalogue, keep the builder step open
until 400 and 401 report. Do not split the backlog record; one session owns both
steps and reports which one is done.

## Per-session plan

Group names are from `scripts/plan-model-groups.json`. A recommendation is not an
assignment. No assignment was written for this document.

| # | Model group (primary) | Required capabilities | Expected files or areas | Main write conflicts | Safe to run with |
| --- | --- | --- | --- | --- | --- |
| 397 | general-development (sonnet) | terminal, edit | `docs/audits/`, `docs/foundations/capability-inventory.md`, `capability-reuse-matrix.yaml` | Owns the index row for every contract | none — run first |
| 398 | complex-engineering (sol) | terminal, edit, database | `docs/foundations/authorization-contract.md`, a dated access review, a policy only for a proven defect | Any session that edits a policy; 408 on public reads | 399, 401, 412 |
| 399 | complex-engineering (opus) | terminal, edit, database | `docs/foundations/entity-ownership.md`, `src/features/workspaces/model.ts` only for a proven mirror defect | 398 on membership predicates; 410 on workspace model | 398, 401, 412 |
| 401 | complex-engineering (sol) | terminal, edit | `docs/foundations/consent-and-revocation.md`, a consent and retention table | 403 on revocation and suppression; 404 on hide versus consent | 398, 399, 408 |
| 408 | general-development (sonnet) | terminal, edit | `docs/foundations/visibility-and-cache.md`, an invalidation map | 398 on public read rules; 411 on analytics storage | 398, 401, 412 |
| 400 | complex-engineering (sol) | terminal, edit | `docs/foundations/workflow-lifecycle.md`, `docs/operations/workflow-lifecycle-contract.md` | 405 and 406 on terminal states; 404 on report states | 402, 407, 409 |
| 402 | general-development (sonnet) | terminal, edit, database | `docs/foundations/audit-contract.md`, an event taxonomy | 404 on moderation audit rows | 400, 403, 405 |
| 403 | complex-engineering (sol) | terminal, edit | `docs/foundations/notification-contract.md`, outbox comparison | 401 on revocation; 404 on report notices | 402, 406, 409 |
| 404 | complex-engineering (opus) | terminal, edit | `docs/foundations/moderation-contract.md`, a control matrix | 402 on audit; 231 and 232 on Scene targets | 400, 403, 407 |
| 405 | general-development (sonnet) | terminal, edit | `docs/foundations/eligibility-and-evidence.md`, evidence table | 400 on terminal states; 406 on credit evidence | 402, 407, 412 |
| 406 | complex-engineering (sol) | terminal, edit, database | `docs/foundations/idempotency-and-reversals.md`, write table | 400 on decisions; 405 on credit evidence | 403, 409, 412 |
| 407 | general-development (sonnet) | terminal, edit | `docs/foundations/occurrence-and-timezone.md`, occurrence inventory | 408 on public date filters; 409 on poster timing | 400, 404, 405 |
| 409 | general-development (sonnet) | terminal, edit, images | `docs/foundations/media-access-contract.md`, media table | 410 on upload components; 413 on upload screenshots | 400, 403, 406 |
| 410 | design (astra) | terminal, edit, browser | `docs/foundations/workspace-components.md`, component inventory | 399 on the workspace model; 409 and 413 on component edits | 411, 412 |
| 411 | general-development (sol) | terminal, edit | `docs/foundations/analytics-privacy.md`, `docs/operations/analytics.md`, metric dictionary | 408 on analytics storage; 404 on report counts | 410, 412 |
| 412 | general-development (sonnet) | terminal, edit, database | `src/test/`, `supabase/tests/support/`, a `*TestKit` file | 413 on evidence folders; 410 on test files for components | 398, 399, 401, 408, 410 |
| 413 | verification (gemini-4-argon) | terminal, edit, browser, accounts | `docs/audits/`, screenshots, one targeted fix | 410 on the fix; 412 on fixtures | after 410 and 412 reports |
| 414 | verification (sonnet) | terminal, edit | `docs/foundations/release-validation.md`, release checklist | 397 on the index row | last |

Notes on the table:

- No AF session declares `capabilities` in the backlog, so `--capabilities` filters
  nothing for these records. The column states what the work needs, for a future
  assignment.
- A task that needs `accounts` or `database` must run where that capability exists.
  285 and several earlier tasks already need `accounts`.
- `database` means a disposable database on parrot, never this machine.
- No session needs `images`.
- A migration is a conflict with every other migration in the same wave. Allow at
  most one session per wave to add one. 398 is the only candidate, and only for a
  proven defect.

## Parallel execution matrix

Maximum three lanes. Above three, review quality drops and the shared index file
serialises the work anyway.

| Wave | Lane A | Lane B | Lane C | Serial tail |
| --- | --- | --- | --- | --- |
| 1 | 397 | — | — | — |
| 2 | 398 | 399 | 401 | 408, 412 catalogue |
| 3 | 400 + 402 | 403 + 404 | 405 + 406 | 407, 409 |
| 4 | 410 | 411 | 412 builder | 413 |
| 5 | 414 | — | — | — |

Why these pairs share a lane: they read the same rows and would otherwise edit the
same paragraph in the same contract. One lane keeps the prose consistent.

### Single-writer files

These files are written by one session at a time, in this order:

1. `docs/foundations/README.md` — the index row. 397 owns it; other sessions report
   their row in the handoff.
2. `docs/operations/workflow-lifecycle-contract.md` — 400 owns it.
3. `docs/operations/test-scenario-catalog.md` — 412 owns it.
4. `docs/operations/analytics.md` — 411 owns it.
5. `scripts/check-docs.mjs` — a new Markdown file must be added to the maintained
   list. Do it in the same change as the file, never in a parallel lane.

## Commands

All commands below exist. Run them from the repository root.

### Read the state before you dispatch

```bash
npm run plan:claims
npm run plan:assignments -- --json
npm run plan:ready -- --json
```

`plan:claims` shows the active claim on 387 and the stale claims on 272 and 273.
Do not take over a stale claim unless you intend to finish that task.

### Wave 1, serial

```bash
npm run plan:next
npm run plan:claim -- 397
# work, then:
npm run check:evidence -- --session 397
npm run plan:review -- --complete 397
npm run plan:release -- 397
```

### Wave 2, three lanes

Each worker uses its own worktree of this clone and claims its named session.

```bash
# lane A
npm run plan:claim -- 398
# lane B
npm run plan:claim -- 399
# lane C
npm run plan:claim -- 401
```

Record the intended runner before or with the claim, so the assignment report
matches what ran. This changes assignment fields only:

```bash
npm run plan:assign -- 398 --group complex-engineering --dry-run
npm run plan:assign -- 399 --group complex-engineering
npm run plan:assign -- 401 --group general-development
```

A claim on an already-claimed task is refused while the heartbeat is inside the
time-to-live. Do not use `--takeover` unless the claim is stale.

Each worker then works, records evidence, completes and releases its own ID.

### Serial fallback

If parallel work is not wanted, run one worker and repeat the same claim, work,
evidence, complete and release steps. The order is 397 → 414 as this document
lists it. `npm run plan:next` is not the selector for these waves, for the reason
in the previous section.

### Finish a wave

```bash
npm run check:plan
npm run plan:assignments
```

## Guardrails

- Do not add `needs` to an AF record. A wave is not a prerequisite.
- Record the wave number in the claim baseline note or the handoff. No field holds
  it today.
- Do not reorder the backlog. Priority stays as it is.
- One session, one claim, one commit. Take only your own files.
- A session that finds its contract already drafted verifies the draft and records
  the delta. A draft is not evidence.
- Keep growth guidance in
  `/Volumes/SANDISK USB/work/marketing/Salsasegura/docs/growth`. Do not copy it
  here.
- If a lane cannot start, record which input is missing and continue with an
  independent lane. Do not block the whole wave.

## Existing implementation references

| Topic | Source |
| --- | --- |
| Selection, claims, assignments, evidence | `docs/plans/phases-rules.md` |
| Backlog records and order | `docs/plans/backlog.yaml` (AF records at lines 1562–1705) |
| Tracker mirror | `docs/plans/phases.md` (Phase AF table) |
| Model groups | `scripts/plan-model-groups.json`; `npm run plan:models` |
| Selection and restriction code | `scripts/check-plan.mjs` |
| Claim implementation | `scripts/plan-claim.mjs` |
| Foundation contracts | `docs/foundations/README.md` |

## Verification status

Read on 2026-12-12: `phases-rules.md`, the 18 playbook objectives and write
locations, the AF backlog block, `npm run plan:models`, `plan:groups`,
`plan:assignments`, `plan:claims`, `plan:next` (selected 285, 97 skipped) and
`plan:ready`. No task was claimed, assigned or dispatched for this document. No
wave was executed.

## Related sessions

397–414. Consumers: the owner who dispatches them.

## Ownership

Session 397 owns the plan. Session 414 confirms the release wave after it runs.

## Known gaps

- `plan:next` is order-first and claim-blind, and it does not reach AF today. An
  AF session starts from a named claim, which is a recorded deviation from the
  default selection path.
- Assignments are local state, not committed records. Do not treat them as a
  schedule.
- No tool prints a wave. This table is the only record.
- 412's builder step has no owner-approved stopping point. One session must report
  both steps separately.
- The recommended models are untested for these tasks. Change a lane's model if
  its runner cannot meet the capability.
- Sessions 398 and 408 both read public policies. Their reports can disagree; only
  398 may change a policy.

## Last verification date

2026-12-12.
