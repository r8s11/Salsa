# Owner controls in `plan:review`

Extend the existing plan:review interactive terminal interface with owner approval and task management controls.

Allow the owner to:

- Approve a task for execution.
- Place a task on hold.
- Remove a hold.
- Assign or remove model restrictions.
- Inspect active and stale claims.
- Release claims with explicit confirmation and existing ownership safeguards.
- Review implementation and acceptance evidence.
- Approve completion when mandatory acceptance criteria are satisfied.
- Request additional work.

Requirements:

- Reuse existing workflow commands and validation.
- Keep execution approval, model assignment, implementation status and acceptance approval separate.
- Preserve dependency and capability restrictions.
- Require confirmation before modifying task state.
- Record owner actions in an audit trail.
- Never approve incomplete mandatory acceptance checks.
- Keep backlog.yaml and phases.md synchronized.
- Support legacy tracker rows.
- Do not introduce a separate dashboard or database.

Add targeted regression tests and report usage instructions. Stop.

## Proposed decisions for approval

- Preserve eligibility of existing backlog rows with no explicit owner state. Support rows explicitly awaiting approval. Use separate execution approval and hold fields, so removing a hold never grants approval. Show both independently of assignment and lifecycle.
- Reuse the backlog lock, paired tracker write and local audit path used by `plan:assign`. Preserve existing `a`/`u` actions and add a keyboard action menu for the other mutations. Use the same operation in direct CLI and review paths where an operation already exists.
- Show claims across the claims store, including claims whose task is outside the current filters. Only the claim owner can release it, including when stale. Revalidate the claim identity after confirmation; refuse if it was replaced.
- Reuse the per-session evidence collector. Completion is separate from execution approval. Require positive, current evidence for the selected task and proof for every mandatory check; if evidence cannot be mapped to a mandatory check, refuse and explain what is missing. Never treat an exit code from a report-only invocation, or one passing check, as proof that every mandatory check passed.
- Request additional work with a nonempty owner note. Keep the task in review, preserve the existing handoff and assignment, and show the request in the console. Require refreshed evidence that addresses the request before completion; do not silently requeue the task for rebuilding or approve execution.
- Approved completion records the owner action, marks the tracker row done, removes the closed task from the open backlog, and preserves the handoff. Legacy rows get their missing columns from canonical data. Failed validation must not leave a successful audit entry or mismatched plan files.
