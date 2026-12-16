# Rules for every session

Read your record in [`backlog.yaml`](backlog.yaml) and your existing session playbook. Check its `needs` against the backlog or recorded completion evidence in prerequisite handoffs. For instructor work, read only the named design sections and evidence. Do not load the rest of `docs/plans/`.

## Planning records

- [`backlog.yaml`](backlog.yaml) is canonical for approved open sessions: one record per existing number. `needs` owns prerequisite IDs; `playbook` points to execution steps, acceptance, and evidence. Keep approved decisions and model guidance in these rules or their linked specs; keep history in the existing archive and completed handoffs.
- [`phases.md`](phases.md) is the human tracker. Update the backlog first, then mirror scope labels, `needs`, status, and execution metadata in the matching row. Once completion and the mirror row are recorded, remove the completed record from the open backlog; retain its tracker/archive row and handoff.
- Root `Findings.md` stays the append-only closeout inbox. Parked and advisory items stay non-runnable. On explicit triage, put approved work in the backlog first, then update the tracker and link an existing playbook or add a new numbered one. Preserve existing IDs and paths. Completed session playbooks and handoffs live in `docs/plans/sessions/completed/`.

## Record ownership

One category has one authority. Mirrors are checked against it, never trusted on their own.

| Category | Authority | Mirrors and checks |
|---|---|---|
| Task identity, title, stage, playbook | `backlog.yaml` | matching tracker row |
| Lifecycle state | `backlog.yaml` `status` while a task is open; `phases.md` and `phases-archive.md` once closed or parked | tracker row |
| Priority | `backlog.yaml` order | `npm run plan:view` |
| Dependencies | `backlog.yaml` `needs` | playbook `**Needs:**` and tracker `Needs`; `npm run check:plan` fails on disagreement |
| Acceptance criteria | session playbook `Done when` and its optional `acceptance` file | handoff pass/fail report |
| Implementation provenance | git commit plus playbook Handoff `Files` and `Behavior` | `Findings.md` closeout |
| Verification evidence | playbook Handoff `Evidence` and `Checks`, naming the exact command and result, plus the appended `Findings.md` entry | tracker status only |
| Execution ownership | `backlog.yaml` assignment fields (`requested_model`, `requested_models`, `requested_model_groups`, `preferred_model` + `fallback_models`); `model` and `date` for the actual runner | tracker Model and Date columns |
| Model groups | `scripts/plan-model-groups.json` defaults, overridden by a `model_groups:` entry in `backlog.yaml` | `npm run check:plan` rejects unknown groups and invalid identifiers |
| Execution capabilities | `backlog.yaml` optional `capabilities` list: `terminal`, `edit`, `browser`, `images`, `accounts`, `database` | `npm run plan:next -- --capabilities …` |
| Deployment state | playbook Handoff `Deployment` and `Rollback` plus migration order; `done` never means deployed | none |

- `phases.md` mirrors open records but is not a source. `phases-compressed.md` is a historical snapshot and must not drive selection.
- `npm run check:plan` rejects duplicate keys, duplicate IDs, unknown fields, missing playbooks, unknown prerequisite IDs, dependency cycles, and any disagreement among backlog, playbook and tracker. `npm run plan:view` prints the open-task table generated from the backlog in priority order, with each task's assignment policy, models, groups, active claim and eligibility restriction. `--unassigned`, `--reserved`, `--group <name>` and `--model <id>` narrow the view (`--model` lists assigned tasks whose policy allows that model); `--compact` prints one block per task when the table is too wide; an unknown group or invalid model fails before listing. `npm run plan:next` selects in backlog order and skips every task whose `needs` are not all done with positive handoff evidence. `npm run plan:ready` lists every eligible task, and `npm run plan:blocked` lists every skipped task with a generated dependency chain; both print the task ID, title, playbook path and reason, and accept `--json` for agents (`npm run plan:ready -- --json`).
- A duplicate YAML key is an error. Last-key-wins parsing is not accepted for plan records.
- Lifecycle reuses those statuses: `todo` without a recorded handoff is pending implementation; `in review`, or a handoff recording implementation, is awaiting technical verification and must not be rebuilt. Select and claim eligible verification work. A `done` tracker row requires positive acceptance evidence; a commit alone is not acceptance. Explicit holds and genuine external or owner decisions remain blocked.


## Concurrent sessions and claims

- `docs/plans/` is Git-ignored apart from a tracked subset (`TODO.md`, earlier specs, `documentation-ci/`, sessions 56–59). `backlog.yaml`, `phases.md`, `phases-archive.md`, `phases-rules.md` and the other playbooks exist only in the checkout that created them; a linked worktree starts without them. Never assume another worktree sees the same backlog, and do not copy claim state into `docs/plans`.
- Claims live in the Git common directory (`git rev-parse --git-common-dir` → `salsa-plan/claims/`), which every worktree of one clone shares and which no ignore rule needs to change. `SALSA_PLAN_CLAIMS_DIR` overrides it for disposable runs.
- `npm run plan:claim -- 86` records owner, runner, worktree, branch, HEAD, uncommitted paths, documented baseline failures and any `--baseline "<command>"` results, then heartbeats. A second owner is refused while the heartbeat is inside `--ttl` (default 120 minutes); a stale claim needs an explicit `--takeover`. `npm run plan:claims` lists active and stale claims, `npm run plan:release -- 86` releases only your own claim, and `node scripts/plan-claim.mjs heartbeat 86` refreshes it.
- Claims never stash, reset, overwrite or delete working-tree changes and never edit backlog or tracker rows. Leave every other session's uncommitted files as found.
- Limits: claims are shared per clone on one machine, not across clones or machines, and `plan:next` does not consult them; claim the selected task before editing.

## Next task

- **Entry:** “What's next?” is read-only: run `npm run plan:next` and `npm run plan:claims`, then report the selection, skipped reservations and any active claim. “Do the next task” runs the steps below once and reports the outcome and next ID. “Keep going” repeats them serially. If the checkout lacks `docs/plans/backlog.yaml`, report the local plan as unavailable; do not reconstruct it from the inbox or chat.
- **Select:** `npm run plan:next` (`-- --json` for machine output) selects implementation or technical verification in backlog order. It preserves explicit holds, model restrictions, capabilities and dependency gates. `npm run plan:ready` lists eligible tasks and `npm run plan:blocked` explains skips. Never re-rank by scanning the backlog or tracker.
- **Claim, read, work, finish:** after selection:
  1. `npm run plan:claim -- <id> [--baseline "<command>"]`. Stop if another owner holds an active claim; `--takeover` is only for a stale claim.
  2. Read the selected playbook and the sources and handoff it names; nothing else from `docs/plans/`.
  3. Activate the skills the work needs. No implementation skill before the task is identified.
  4. Execute the assigned work only. Verify a recorded implementation; do not rebuild it.
  5. Run the acceptance checks the playbook names. Reuse recorded passing evidence; do not repeat a passing check on unchanged files.
  6. Record acceptance criterion, exact command, result, tested commit or working-tree state, timestamp, artifact paths and known limitations in the handoff; `npm run check:evidence -- --session <id>` scores it. A committed implementation never marks the task done.
  7. After all acceptance criteria pass, run `npm run plan:review -- --complete <id>` while holding your claim. The completion path validates evidence, prerequisites and restrictions and updates backlog and tracker under lock. Otherwise leave a specific technical verification step or genuine human decision.
  8. `npm run plan:release -- <id>`. Only the owner can release; never delete another session's claim.
  9. Report Finished / Waiting / Next with the commands, evidence and any missing artifacts.
  A completed evidence report can record a negative or unknown verdict. Count the report as delivered, but apply its verdict separately to each downstream playbook’s gates. For example, 118’s delivered report lets 134 write a design only; it does not unblock 126 or authorize commerce.
- **Capabilities:** A task may declare mandatory execution capabilities in `backlog.yaml` (`terminal`, `edit`, `browser`, `images`, `accounts`, `database`). Never infer them from a model name, stage label or playbook wording. `npm run plan:next -- --capabilities terminal,edit,browser` reports `missing capabilities: …` and skips those tasks; `--capabilities none` declares none explicitly, and omitting the flag filters nothing. Reservation checks still run first.
- **Authorization and assignments:** Approved playbooks authorize routine work within scope. A separate owner authorization or completion review is not required. Unassigned work uses the current worker; an individual or group reservation still requires a matching runner. Use `--runner <model>` when a restriction applies. Preserve explicit holds and ask for genuine policy decisions or external information rather than inventing them. Existing production, database, security and outreach permissions do not change.
- **Model groups:** `scripts/plan-model-groups.json` defines reusable groups; `requested_model_groups` restricts a task to members of those groups. Individual and group restrictions are never bypassed. Administrative `owner-choice` placeholders do not require a model assignment.
- **Review and evidence:** `npm run plan:approvals` reports genuine decisions, restrictions and outstanding technical verification. Agents claim and complete verification work without waiting for owner review. `npm run plan:review -- --complete <id>` uses the existing locked, audited completion path and refuses missing or failing mandatory evidence.
- **Managing assignments:** `npm run plan:models` lists resolved groups, `npm run plan:assignments` lists current assignments, `npm run plan:assign -- <id>` sets one and `npm run plan:unassign -- <id>` clears one (`npm run plan:assignments -- --audit` shows the local change trail: timestamp, owner, command, task and label). `npm run plan:review` is a keyboard review over the same view and write path: `j`/`k` or arrows move, `s` skips, `/` searches, `a` assigns, `u` clears, `?` help, `q` saves the position for `npm run plan:review` to resume. It previews and confirms each change, locks actively claimed tasks, and writes through the validated assignment operation, so the audit trail stays identical. `--list` and `--json` print without a terminal. `plan:assign` takes one of `--model`, `--models`, `--group`, `--prefer` with `--fallback`, or `--manual`; it validates the edited record before writing, supports `--dry-run` and `--json`, and refuses an actively claimed task unless `--allow-claimed`. It writes only assignment fields, never the `model` and `date` execution history. `do the next task, stop at escalation` instead pauses at the first otherwise eligible reserved task. An explicitly selected reserved task runs only on the owner-approved model; if this harness cannot verify or select it, report what to open or select. Never substitute another model. Keep `requested_model` separate from the actual runner.
- **Legacy tracker rows:** when an earlier-work row moves to a status, move only that row into a status-bearing table so it can carry the status; keep the rest of the index unchanged.

## Execution

- One session, one change. Do not start the next session.
- Make no production writes without the user's yes: no `supabase db push`, no `supabase db query --remote` without `--read-only`, no Edge function deploy and no `git push`. Commit locally with the eval `commit` namespace, and take only your own files.
- Add each migration as a new file with a new timestamp after `20261201050000`. Never edit an applied migration. Keep existing `revoke` and `grant` statements on any function you replace; patch DJ functions with the `pg_temp.dj_patch` pattern from `20261201040000_dj_profile_phase3.sql`.
- Every new table: RLS on, client access revoked, reachable only through SECURITY DEFINER RPCs with `set search_path = public, pg_temp`. Owner-only DJ actions use `dj_require_owner`.
- Do not use local machine for database work. User server named "parrot"
- No fabricated numbers. A metric that is not instrumented reads "Not tracked yet", never 0.
- UI changes use DESIGN.md tokens, never literal colors, radii or font sizes, with 44px touch targets and reduced-motion guards. Read DESIGN.md before any CSS session. The DJ page keeps its soft-retro theme.
- Checks:
  - Typecheck: `npx tsc --noEmit -p tsconfig.json` (0 errors).
  - Lint: `npx eslint <changed files> --max-warnings 0`.
  - Tests: `npx vitest run <the test files for the code you changed>`.
  - SQL: replay every migration with `node scripts/artist-rsvp-acceptance/verify.mjs` (Homebrew Postgres 17 first on `PATH`), then run the session's acceptance SQL as the roles it names (anon, member, owner, blocked member, admin). Without Docker, follow the `supabase-acceptance-without-docker` skill.
- Known pre-existing failures: “Los Angeles day and time” in `src/features/entities/tests/EntityPages.test.tsx` and timezone cases in `src/features/entities/model/format.test.ts` can fail because of ICU (`2026 M10 9`). `AdminFounderRequestsTable.test.tsx` has two viewer-zone date assertions. Report unrelated failures; do not fix them within another session.
- UI sessions also run `npx vite --port 5173` and check the page in the eval `browser` at 390 and 1280 wide, signed out and signed in where it matters. Measure the change, for example with computed styles or `getBoundingClientRect`, and take one screenshot at each width.
  - Doc sessions run `npm run check:docs`.
  - Evidence: `npm run check:evidence` scores every handoff for acceptance criterion, verification command, result, tested commit or working tree, timestamp, artifacts and known limitations, and flags missing screenshot directories and modified verification scripts. `--session <id>` prints one record; `--strict` fails any `in review` session without current, complete evidence. It reports recorded evidence only; it never invents a missing artifact or re-run.
- Posting helpers must not block an otherwise authorized event. Keep guest/repeating-event moderation, existing retained-link review, and policy confirmations. Do not add mandatory posters, credit selections, or duplicate confirmation.
- Poster review is shared by the admin editor and public submit page. Keep source flyers visible, preserve manual values and never describe an uncertain save as persisted. Sessions 155 and 161 own request-id and orphan recovery; do not add duplicate confirmation.

## Instructor pilot and roadmap (101–142)

The [pilot design](../superpowers/specs/2026-12-02-instructor-ecosystem-design.md) and [approved roadmap extension](../superpowers/specs/2026-12-02-instructor-roadmap-extension-design.md) define scope. Follow `Needs`, not session number. Audit the current source/catalog boundary against 101 before changing it; do not repeat the global audit. Use a disposable database and a capturing mail sender. Existing `done` rows do not certify production. Never force-add ignored plan files, change production or activate delivery as part of a session.

Keep the actual-model/date columns blank until execution. Document expected versus actual outcomes and exact commands in the session handoff: (1) infrastructure reused, behavior, files and database changes; (2) authorization, privacy, rollback and unresolved blockers; (3) acceptance evidence, tests run with results and recommended next session. Say `none` when no database or product change was needed. Say `not run` with reason and unblocker for unavailable checks. Do not mark an unproved feature done.

The closing session for each product phase consolidates its handoffs into one phase report: infrastructure audit; implementation summary; files changed; database changes; security considerations; tests and results; outstanding issues/production blockers; acceptance criteria with pass/fail/blocked evidence; recommended next phase. Store the report in the closing playbook or link it there. Closers: 7→114, 8→116, 9→128, 10→124, 11→134 (design only), 12→133, 13→139, 14→135, 15→110. An unavailable measure, policy decision or real participant is a blocker for the dependent claim, not a reason to fabricate evidence.

## DJ Phase 4 sessions (16–30)

The approved design in [`docs/superpowers/specs/2026-12-01-dj-phase4-community-design.md`](../superpowers/specs/2026-12-01-dj-phase4-community-design.md) is the contract. Read only the design sections your session names.

Phase 4 owner decisions recorded at approval: "Express appreciation" is a comment, with no separate reaction (Applause dropped). Existing Top 7 picks of other kinds (artist, instructor, school, organizer) stay until the owner edits the list; the editor offers only DJ pages, venues and following members.
