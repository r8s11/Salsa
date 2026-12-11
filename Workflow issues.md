# Workflow issues log

## 2026-12-10 — do the next task (selection)

- Backlog and tracker drift: session 86 was `todo` in `backlog.yaml` and an untyped row in the
  legacy To-do table of `phases.md`, but its work is committed (`ec1b681 feat(venues): add public
  visit and access notes`), its handoff records passing acceptance, and its guide is live.
  **Resolved:** the backlog record is removed, the tracker row is `done`, and the handoff carries a
  closeout note.
- Missing 86 evidence: the handoff claims 390/1280 screenshots, but no `086-shots` directory or
  eval-evidence files exist. K86 cannot be replayed here because no parrot session is connected
  and the working-tree `verify.mjs` is dirty. **Open, recorded:** the `done` status rests on the
  recorded acceptance; a later run must use the committed script revision and name it. Do not
  treat the current working tree as the baseline.
- Backlog/playbook mismatch on 79: `backlog.yaml` needed `[69, 72, 77, 78]`, playbook 079 needed
  `69, 72, 77, 78, 157, 162`. **Resolved:** both backlog and tracker now carry the full list. 157 is
  done; 162 records the organizer payload fix (drop `series_id`, no RPC allowlist widening) and a
  passing seeded 390/1280 save and reopen. 79 remains `todo` for the separate unfamiliar-reader
  walkthrough.
- Session 80 was selected for incomplete acceptance closeout. **Resolved:** backlog and tracker both
  record `in review`; selection must skip it until the signed-in owner/manager/editor walkthrough
  and screenshot inspection are recorded.
- Session 164 reported duplicate `status` and `source` keys. **Resolved:** the duplicate block is
  removed; the record is `todo`, matching the tracker and its unfinished prerequisite 80.
- `verify.mjs` is modified and uncommitted in the working tree. **Open, recorded:** a K86 rerun from
  this tree cannot certify the committed baseline. Use the HEAD revision for case K86.

## Authority after reconciliation

- `docs/plans/backlog.yaml` is canonical for open task identity, status, priority, dependencies and
  execution ownership.
- The playbook owns acceptance criteria. The handoff owns implementation and verification evidence.
- `phases.md` is a checked mirror. `phases-compressed.md` is a historical snapshot, not a source.
- `npm run check:plan` validates the three records; `npm run plan:view` generates the open view.
