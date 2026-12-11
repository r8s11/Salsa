# OpenCode project guidance

Before any repository task, read and follow [AGENTS.md](../AGENTS.md) at the
repository root. It owns shared project instructions, task-specific documentation
pointers, the Trail workflow, and response-style rules. Resolve paths in that
file from the repository root. Edit shared guidance there.

## Task workflow

Use the validated plan commands; never pick a task by scanning `docs/plans/backlog.yaml`.

```bash
npm run plan:next                     # Select (add -- --json for machine output)
npm run plan:claim -- <id>            # Claim before editing
npm run plan:release -- <id>          # Release when finished
npm run check:evidence -- --session <id>
```

Follow the ten steps in [AGENTS.md](../AGENTS.md) → **Do the next task** and the
full safety rules in `docs/plans/phases-rules.md` → **Next task**.

## Model assignments

Assignments in `docs/plans/backlog.yaml` restrict who may run a task. They are not
execution history; never treat `model`/`date` as the assignment.

- Review before selecting: `npm run plan:view -- --reserved`, `--unassigned`,
  `--group <name>` or `--model <id>`. The view shows policy, models, groups, active
  claim and the restriction for every open task.
- Select with the runner named: `npm run plan:next -- --runner <model>`. Selection
  already skips a task whose assignment does not match, so never bypass a restriction
  by leaving the runner out.
- Claim only with an approved model. `npm run plan:claim -- <id> --runner <model>`
  refuses a runner outside the assignment, including a model group. Do not claim a
  reserved task with another model, do not use `--allow-claimed`, and never substitute
  an unapproved model. If this harness cannot select the approved model, stop and
  report it.
