---
feature: Owner controls in plan review
status: passed
approved: 2026-12-10
rd: rd.md
---

# Evals: Owner controls in `plan:review`

Local task owners manage execution and acceptance from the existing keyboard interface. Exercise mutations against disposable plan files, claims and audit paths; never against the live backlog.

## Build contract

- Build only after the owner approves this eval. Run `node ~/.agents/skills/write-evals/scripts/evals.mjs run docs/plans/plan-review-owner-controls/eval.md` after implementation.
- Automated cases select targeted tests in the existing script suites. No application build or browser dashboard is required for this terminal-only change.
- Terminal layout reference is below. Capture PTY output for the manual case; no web mockup or runtime surface.

## Traceability

| Requirement | Cases |
| --- | --- |
| Approve execution, place and remove holds, keep approval separate | U1, F1, F2 |
| Assign and remove restrictions through existing workflow | U2, F1, R1 |
| Inspect active and stale claims; confirm owner-only release | U3, F3 |
| Inspect implementation and acceptance evidence | U4, U6 |
| Approve completion only when every mandatory check passed | U4, F4 |
| Request additional work | U5, F4 |
| Confirm mutations, audit actor and action, synchronize tracker and backlog | U1–U5, F1, F5 |
| Preserve dependencies and capabilities, reuse validation, support legacy rows | F2, F5, R1, R2 |
| Existing terminal only, targeted tests and usage instructions | R1, U6 |

## Usage

### U1 — Execution approval and holds are independent
- **Setup:** Disposable backlog with one existing implicit approval and one task explicitly awaiting approval; matching tracker rows.
- **Steps:** Confirm approval, confirm hold, and confirm removal of the hold. Repeat hold and removal for a task still awaiting approval.
- **Expected:** Approval, hold and release produce separate audit entries with owner, task, before/after and action. Removing a hold preserves the underlying approval in both cases. Status, assignment, and acceptance remain unchanged.
- **Verify:** `npx vitest run scripts/plan-review.test.mjs -t 'execution approval and holds'`

### U2 — Owner sets and clears model restrictions
- **Setup:** Open task with a hold and no model restriction.
- **Steps:** Use the existing assignment and clear actions, confirming both.
- **Expected:** The same model policy and tracker label as `plan:assign`/`plan:unassign`, with audit entries. The hold, approval, and lifecycle are unchanged.
- **Verify:** `npx vitest run scripts/plan-review.test.mjs -t 'owner model restrictions'`

### U3 — Claims are visible and owned claims can be released
- **Setup:** One current-owner claim, one stale claim and one claim outside the current task filter.
- **Steps:** Open claims, select the owned claim, and confirm the exact release target.
- **Expected:** Active and stale claims show ID, owner and heartbeat regardless of task filters. Only the confirmed owned claim disappears, and its release is audited.
- **Verify:** `npx vitest run scripts/plan-review.test.mjs -t 'claims inspection and owned release'`

### U4 — Evidence review and acceptance approval
- **Setup:** In-review task with current implementation, passing evidence for every mandatory check and a dependent task.
- **Steps:** Open evidence; confirm completion for the selected task.
- **Expected:** Show the implementation summary, criteria, results and blockers before confirmation. Record approval separately, retain the handoff, close the task in the tracker and remove it from the open backlog. The dependent task can now pass that prerequisite.
- **Verify:** `npx vitest run scripts/plan-review.test.mjs -t 'completion with mandatory evidence'`

### U5 — Additional work preserves the handoff
- **Setup:** In-review task with an existing handoff and model assignment.
- **Steps:** Enter a nonempty work request and confirm.
- **Expected:** The note appears in review and audit. Existing assignment, approval, handoff and review state survive; the task is not silently rebuilt or marked done.
- **Verify:** `npx vitest run scripts/plan-review.test.mjs -t 'request additional work'`

## Failure

### F1 — Cancelled and stale mutations do not write
- **Setup:** Save initial copies of task, tracker, claim and audit files; open the terminal action confirmation.
- **Steps:** Decline each mutation. Separately change the plan or acquire a claim before confirming a task mutation.
- **Expected:** Declines do not change any workflow file. A stale confirmation or conflicting active claim cannot apply the reviewed change or create a success audit entry.
- **Verify:** `npx vitest run scripts/plan-review.test.mjs -t 'cancelled or stale owner mutation'`

### F2 — Approval does not override eligibility checks
- **Setup:** Tasks blocked by missing prerequisites, capabilities, or a mismatched runner; one awaiting approval and one held. Include both `plan:next` and direct claim paths.
- **Steps:** Approve/open holds selectively, then try selecting and claiming with otherwise valid inputs. Supply missing requirements for the positive controls.
- **Expected:** Holds and pending approval exclude tasks from selection and acquisition; approving or clearing a hold never bypasses model, capability or dependency validation already applicable to the operation.
- **Verify:** `npx vitest run scripts/check-plan.test.mjs scripts/plan-claim.test.mjs -t 'owner eligibility gates'`

### F3 — Release rejects foreign or replaced claims
- **Setup:** Another owner's active and stale claims and a current-owner claim that is taken over or replaced after preview.
- **Steps:** Confirm release for each; also try a claim without confirmation.
- **Expected:** All remain in place and no successful release is audited. The terminal explains owner or stale-target rejection.
- **Verify:** `npx vitest run scripts/plan-review.test.mjs -t 'rejects foreign or replaced claims'`

### F4 — Incomplete mandatory evidence fails closed
- **Setup:** In-review fixtures with missing, failed, skipped, historical, and unaccounted mandatory checks. Include a passing check mixed with an omitted mandatory check, and evidence older than an open work request.
- **Steps:** Try to approve completion for each; refresh evidence with proof for every mandatory check and the work request in a positive control.
- **Expected:** Only the positive control can close. Rejected attempts show the reason, leave both files unchanged and record no successful completion approval.
- **Verify:** `npx vitest run scripts/plan-review.test.mjs -t 'rejects incomplete mandatory evidence'`

### F5 — Legacy rows and paired writes stay consistent
- **Setup:** One legacy status-less tracker row, an unrelated neighbor and a fixture with an invalid tracker write target.
- **Steps:** Confirm owner changes and completion on the legacy row; run plan validation. Repeat against the invalid target.
- **Expected:** Only the selected legacy row gains the required columns and matches canonical state. Invalid writes do not modify the backlog or create a successful audit entry.
- **Verify:** `npx vitest run scripts/plan-review.test.mjs -t 'legacy tracker owner writes'`

## Regression

### R1 — Existing workflow tests pass
- **Setup:** Existing Node workflow fixtures.
- **Steps:** Run the review, assignment, claim, selection and evidence suites.
- **Expected:** Existing CLI behavior and regression tests pass with the targeted owner control cases.
- **Verify:** `npx vitest run scripts/plan-review.test.mjs scripts/plan-assign.test.mjs scripts/plan-claim.test.mjs scripts/check-plan.test.mjs scripts/check-acceptance-evidence.test.mjs`

### R2 — Existing plan and maintained docs still validate
- **Setup:** Current checkout with its existing plan files; do not mutate them.
- **Steps:** Run the validators.
- **Expected:** Current records remain consistent and documented usage passes the doc gate.
- **Verify:** `npm run check:plan && npm run check:docs`

## Terminal reference

```text
199 — Specify weekly planning with saved schools
Execution approval: Approved   Hold: None
Implementation: In review      Acceptance: Awaiting owner
Assignment: Unrestricted       Claim: None

j/k move · a assign · u clear · o owner actions · c claims · e evidence · ? help · q exit

Task 199 — Approve completion?
Evidence: all mandatory checks satisfied
Effect: mark tracker done and remove task from the open backlog
Confirm [y/N]
```

### U6 — Read and confirm in the existing terminal
- **Setup:** Isolated plan fixture with in-review task, active/stale claims and passing evidence.
- **Steps:** Open `npm run plan:review` in a PTY. Open help, claims and evidence. Preview completion, decline once and confirm once. Exit with `q`.
- **Expected:** Task ID and action are visible at confirmation. Approval, hold, assignment, implementation and acceptance are independently readable. The prompt defaults to no; declining keeps the task open and confirming removes it from the open list. Usage documentation names the keys and ownership/evidence limits.
- **Verify:** manual — record PTY output for help, claims, evidence, declined confirmation and confirmed completion in `eval-evidence/U6.txt`.
