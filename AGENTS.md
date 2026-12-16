# AGENTS.md

Shared guidance for coding agents working in this repository. `CLAUDE.md` imports
this file; Copilot and OpenCode entry points direct agents here. Supported harnesses:
Oh My Pi, Claude Code, ChatGPT/Codex, OpenCode, GitHub Copilot, Pi and Hermes; do not
add configuration for other agent tools. Edit shared instructions here rather than
copying them into tool-specific files.

Salsa Segura is a city-scoped guide to salsa and bachata events, classes and live music,
with community submission, moderation, host (organizer) and admin workflows, a public
entity directory, and a Shopify-backed shop.

## Read by task

- For “do the next task,” “what's next,” or a session/model assignment, run
  `npm run plan:next` and follow **Do the next task** below. Never choose by scanning
  `backlog.yaml` by hand, past chat, or the order of tracker rows.
- Start with [README.md](README.md) for local setup and documentation navigation;
  read [PRODUCT.md](PRODUCT.md) when changing product behavior.
- Before any UI change, read [DESIGN.md](DESIGN.md): the visual authority for Ritmo
  Vivo (public), Listings Desk (admin), and The Sleeve (posters), including interaction contracts.
- Before building a UI component, check [design/components/](design/components/README.md):
  reference copies of reusable components with props, call sites, and design rules.
- For calendar, flyer, geography, import, or host-access changes, read
  [Events and geography](docs/operations/events-and-geography.md).
- For metadata, public route builds, or itinerary deployment, read
  [SEO and itineraries](docs/operations/seo-and-itineraries.md).
- For tracking, returning-dancer reports, or coverage scores, read
  [Analytics](docs/operations/analytics.md). For the operator's five-minute
  start-of-day routine, read [Daily desk sweep](docs/operations/desk-sweep.md).
- Before defining marketing, operational, or delivery KPIs, read
  [Agent measurement](docs/operations/agent-measurement.md); use observed baselines
  and owner-approved goals, not generic template percentages.
- For storefront or checkout changes, read
  [Shopify storefront](docs/operations/shopify-storefront.md).
- For quick friction notes from normal work, use the quick capture template at the end
  of [Findings.md](Findings.md); it is the default inbox.
- Product help is rendered from `docs/user-guides/`; keep it the canonical Markdown
  source. `improvements.md` is a backlog, not a published guide.
- Plans, audits, status snapshots, and archived guides are dated evidence, not live
  implementation contracts. Check the current code before following them.

## Shared Application Foundations

`docs/foundations/` is the knowledge base for shared technical contracts.
[README.md](docs/foundations/README.md) is the capability locator and names the
verified path for each contract. [capability-inventory.md](docs/foundations/capability-inventory.md)
lists what exists. [capability-reuse-matrix.yaml](docs/foundations/capability-reuse-matrix.yaml)
names the one mechanism to reuse, with its status, consumers, foundation session
and known limits.

Read those three before you change a shared mechanism. Then load only the
contracts your session names.

1. Consult the capability inventory and reuse matrix before you implement.
2. Load only the technical contracts relevant to the assigned session.
3. Inspect the existing services, repositories, components, types, database
   functions, policies and fixtures.
4. Reuse an existing capability before you implement a competing solution.
5. Preserve domain-specific business rules and authorization boundaries.
6. Avoid speculative abstractions. Add one only for an existing second consumer.
7. Coordinate ownership of shared files. One writer at a time for a contract, the
   foundations index, a test kit and `scripts/check-docs.mjs`.
8. Reuse the established test scenarios and fixtures.
9. Record a newly discovered reusable capability in the inventory and matrix.
10. Distinguish a verified capability from a proposed or incomplete one. Use the
    matrix status values, and never present a proposal as implemented.
11. Preserve every existing backlog record, dependency and dispatch priority.
12. Treat a foundation session as an accelerator, not a prerequisite. Never add a
    dependency for administrative ordering.
13. Never bypass a security, consent, authorization or data-integrity requirement
    to reuse a mechanism.
14. Keep technical documentation in this repository, under `docs/`.
15. Keep growth documentation in the external workspace at
    `/Volumes/SANDISK USB/work/marketing/Salsasegura/docs/growth`. The **External
    Growth Knowledge Base** section below owns its rules.
16. Do not repeat research or repository exploration when reliable, dated evidence
    already exists.

If the inventory or a contract is missing, unreadable or stale, inspect the actual
implementation and continue independently. Record what was unavailable. Do not
create a competing architecture as a temporary workaround. A contract states a rule
and a seam; the code decides behavior.

## Do the next task

Run these steps once per task, in order. `docs/plans/phases-rules.md` → **Next task**
owns the full rules; this is the command sequence.

1. **Select:** `npm run plan:next` (`-- --runner <model>`, `-- --capabilities …`, or
   `-- --json` for agent use). Verify implemented tasks instead of rebuilding them.
2. **Claim:** `npm run plan:claim -- <id> [--baseline "<command>"]`. Stop when another
   owner holds an active claim; `--takeover` is only for a stale one.
3. **Read:** the selected playbook, its named sources and its prior handoff. Nothing else
   from `docs/plans/`.
4. **Skills:** activate the skills the work needs, now that the task is known. No
   implementation skill before selection.
5. **Execute:** the assigned work only. When the handoff already records the change,
   verify it instead of rebuilding.
6. **Checks:** run the acceptance checks the playbook names. Reuse recorded passing
   evidence; do not repeat a passing check on unchanged files.
7. **Evidence:** record acceptance criterion, exact command, result, tested commit or
   working-tree state, timestamp, artifact paths and known limitations in the handoff,
   then `npm run check:evidence -- --session <id>`.
8. **Complete:** When all acceptance checks pass, use
   `npm run plan:review -- --complete <id>` while holding your claim. The tool preserves
   dependencies, model restrictions, holds, evidence checks and the audit trail. Otherwise
   keep the task open with the next verification step or genuine human decision.
9. **Release:** `npm run plan:release -- <id>`. Release only your own claim.
10. **Commit:** Commit the task's own changes after the handoff and release, including
    incomplete work with its limitations recorded. Do not include another session's changes;
    if there are no task changes to commit, say so.
11. **Push:** Push that commit to `origin/main` before you report. Run the checks first, then
    `git fetch`, then push. A rejection means someone else pushed: rebase your commit on
    `origin/main`, re-run the affected check, and push again. Never force-push. Stop and report
    when the remote holds changes you cannot rebase safely, or when the owner asked you to hold
    the push.
12. **Report:** Finished / Waiting / Next, naming the commands, evidence, commit, push result
    (`<old>..<new>` or the exact rejection) and any missing artifacts. A handoff is not
    finished until the commit is on `origin/main`.

Never stash, reset, clean or overwrite another session's uncommitted work. Claims and
release touch only files outside the working tree.

## Autonomous execution policy

Operate autonomously within the approved task scope and existing permissions.

Do not request owner authorization or review for routine implementation, testing, documentation, maintenance or technically verified closeout.

Use existing playbooks and acceptance criteria as the execution contract.

Resolve technical uncertainty through inspection, implementation and testing.

Escalate only when genuine human judgment, unavailable information or additional authorization is required.

Do not block independent work because another task requires human input.

Dependencies must represent genuine technical or business prerequisites, not administrative sequencing.

Automatically close tasks with satisfied mandatory acceptance criteria and recorded evidence.

Never fabricate evidence, weaken security requirements or bypass explicit owner restrictions.

Keep the owner approval inbox limited to decisions that genuinely require the owner.

This policy does not authorize production writes, outreach or other actions requiring separate permission.

## Commands

```bash
npm run dev               # Vite dev server :5173
npm run build             # tsc -b && vite build; postbuild runs generate-sitemap + prerender-routes
npm run preview           # Serve the production build
npm test                  # Vitest (watch); `npx vitest run` for a single pass
npx vitest run src/path/to/file.test.tsx   # Single file
npm run lint              # ESLint, --max-warnings 0
npm run format            # Prettier, src/**/*.{ts,tsx,css} only
npm run import-events     # scripts/import-ics.mjs: dry run by default; --insert / --sql / --days=N
npm run db:start          # Local Supabase stack (Docker); db:stop stops it; db:reset resets local data
npm run check:admin-tokens                 # scripts/check-admin-tokens.sh
npm run check:docs                         # Offline maintained Markdown and instruction-preservation checks
npm run check:plan                         # Backlog, tracker and playbook consistency
npm run plan:next                          # Next eligible task; plan:ready / plan:blocked list the rest
npm run plan:claim -- <id>                 # Claim a task; plan:release -- <id> releases it; plan:claims lists claims
npm run plan:models                        # Registered models, groups and group membership
npm run plan:assign -- <id> --group <name> # Set an assignment (--model/--models/--group/--manual/--any; --dry-run, --json); plan:unassign -- <id> clears it
npm run plan:assignments                   # Open-task assignment report (--unassigned/--reserved/--owner-choice/--group/--model; --json); --audit shows the change trail
npm run plan:review                        # Keyboard review of tasks and assignments (--list / --json; q saves position)
npm run check:evidence -- --session <id>   # Score a handoff's acceptance evidence
npm run verify:storage:no-docker           # bun scripts/storage-acceptance/verify.mjs
```

Edge functions in `supabase/functions/` are Deno: test them with `deno test`, never Vitest.

For documentation or shared-instruction changes, run `npm run check:docs`. Intentional
protected-rule changes require explicit review and a manual baseline update in the same
change; follow [the protected-instruction procedure](README.md#documentation-checks-and-protected-instructions).
Keep product help Markdown canonical in `docs/user-guides/`.

## Environment

`.env` / `.env.local` (see `.env.example`):

- Required: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY`. `src/lib/supabase.ts`
  throws at startup without them.
- `VITE_POSTHOG_KEY`, `VITE_POSTHOG_HOST`: configure the commented examples in
  `.env.example`. `src/main.tsx` validates them; use a public `phc_` project token,
  never a personal (`phx_`) or secret (`phs_`) key.
- Optional: `VITE_SHOPIFY_STORE_DOMAIN`, `VITE_SHOPIFY_STOREFRONT_TOKEN` (shop), `LINER_API_KEY`.
- `postbuild` prerendering fails the build if Supabase is configured and a fetch fails; without
  Supabase config only stable routes are prerendered.

## Stack

React 19, TypeScript, Vite, React Router v7, Supabase (Postgres, Auth, Storage, Deno edge
functions), TanStack Query v5, Schedule-X calendar, temporal-polyfill, Tailwind v4 (utilities
only, alongside hand-written CSS), Radix primitives, GSAP + Lenis + motion for animation,
Iconify Solar and Lucide icons, PostHog analytics, Shopify Storefront API.

## Layout

- `src/features/<feature>/`: feature modules with their own `api/`, `model/`, `hooks/` and
  `components/`. Features: account, admin, auth, calendar, entities, entity-matching, events,
  flyer-extraction, founder, host, metros, search, shopify, submit-event, workspaces.
- `src/components/`: cross-feature UI only, the site's component library (`ui/`, `layout/`, `marketing/`, `desk/`, `profile/`). `profile/` holds the profile kit shared by every public entity page and the instructor sections under `profile/sections/`.
- `src/shared/`: cross-feature code (`a11y/`, `analytics/`, `forms/`, `hooks/`, `seo/`, `utils/`).
- `src/contexts/`: Auth, City and Theme providers with `useAuth` / `useCity` / `useTheme`.
- `src/app/`: `App.tsx` (routes) and `providers.tsx`
  (`StrictMode > QueryClientProvider > ThemeProvider > AuthProvider > CityProvider`).
- `src/layouts/`: `MainLayout` (public) and `AdminLayout` (shared by `/admin` and `/host`).
- `src/pages/`: route components. Some are thin shells (`HomePage`); others own real logic
  (`SubmitEventPage`, `UserEventEditPage`).
- `src/types/events.ts` is a re-export shim; new code imports from `src/features/events/model/*`.
- `supabase/migrations/`: SQL migrations; `supabase/functions/`: edge functions; `scripts/`:
  build, prerender, import and verification scripts; `docs/`: plans and audits.
- Marketing assets never go in this repo: no carousels, social posts, ad creative, campaign
  copy, exported images or their source HTML. Put them in the parent folder at
  `../marketing/Salsasegura/` (relative to the repo root). App UI in `src/components/marketing/`
  is code, not marketing assets, and stays. Follow `../marketing/Salsasegura/AGENTS.md` for
  marketing work (motion videos open and close on the logo card).

## Component Extraction & Refactoring Protocol

When splitting large `.tsx` files, use the AST script instead of reading whole files or
copy-pasting JSX. `scripts/extract-component.ts` needs `ts-morph` and `tsx`, which are not
project dependencies: install them in a scratch folder, never add them to the manifest.
This repo is `"type": "module"`, so `NODE_PATH` does not resolve the import; run a copy of
the script from inside the scratch folder while keeping the repo as the working directory,
so file arguments stay repo-relative. In the steps below, `extract-component.ts` means that
scratch copy, invoked as shown. Keep the scratch copy in sync with
`scripts/extract-component.ts` after any script change.

```bash
mkdir -p ~/.local/share/tsx-deps && cd ~/.local/share/tsx-deps && npm init -y >/dev/null && npm install --no-audit --no-fund ts-morph tsx
cd -   # back to the repo root
cp scripts/extract-component.ts ~/.local/share/tsx-deps/
~/.local/share/tsx-deps/node_modules/.bin/tsx ~/.local/share/tsx-deps/extract-component.ts <command>
```

1. `inspect <file.tsx> --sort props` → JSON map of JSX blocks (exact line ranges, inferred
   props, `propCount`). Prefer low-prop candidates; add `--max-props 6` to filter.
2. Write a plan of DISJOINT ranges copied from `inspect` output, e.g.
   `[{"start":22,"end":41,"name":"FilterBar"},{"start":44,"end":52,"name":"EventRow"}]`, then
   `batch <file.tsx> plan.json --dry-run` → review → rerun without `--dry-run`.
   (Single block: `extract <file.tsx> <start> <end> <Name>`.) Batch resolves all ranges up
   front, so line numbers don't shift.
3. The script type-checks in memory and writes nothing if it would add compiler errors
   (exit code 2; common cause: generic type parameters of the parent). Nested blocks must be
   extracted in a later run.
4. Module-level helpers used only by the extracted block move into the new file
   automatically; anything in `moduleScopeProps` or `warnings` is a follow-up (e.g. export a
   type, share a constant).
5. Add `--format` to run the repo's Prettier/Biome (only if configured) on the files written.
6. Read ONLY the newly created files for targeted cleanup (hooks, class consolidation,
   grouping props), then run `npx tsc --noEmit` and the linter.

## Routing

`src/app/App.tsx`. Public pages render inside `MainLayout`; pages other than `HomePage` are lazy.

- Public: `/`, `/calendar`, `/submit`, `/discover` and directory pages, `/about`, `/contact`,
  `/shop`, `/shop/:collection`, `/shop/products/:handle`.
- `/events/:id` (`EventsParamRoute`): a UUID or event slug opens `EventDetailPage`; a metro slug
  or alias renders the metro homepage and canonicalizes the URL.
- `/e/:code` short links; entity pages `/v/`, `/o/`, `/i/`, `/dj/`, `/s/` + `:slug`.
- `/admin` (`RequireReviewer`, some pages `RequireAdmin`) and `/host` (`RequireOrganizer`) use
  `AdminLayout`. `/signin`, `/auth/*` and `/founders*` sit outside the layouts.
- `/calendar?event=<id>` opens that event's modal via
  `src/features/calendar/hooks/useEventDeepLink.ts`; Escape closes it and strips the parameter
  (`useEscapeKey.ts` in the same folder).

## Events

Read path:

```
public_events view (approved events only)
  -> fetchApprovedEvents(city, subLocation?, neighborhood?)   src/features/events/api/eventsRepo.ts
  -> useEventsQuery: key ["events", city, subLocation(, neighborhood)]
  -> useEvents()                                              src/features/events/hooks/useEvent.ts
  -> databaseEventToScheduleX()                               src/features/events/model/convert.ts
```

- Query defaults (`staleTime` 5 min, `retry: 1`) are global, set in `src/app/providers.tsx`.
- Components and hooks never call Supabase directly; go through a feature's `api/*Repo.ts`.
  Event data is spread across several repos (`eventsRepo`, `admin/api/*`, `host/api/*`,
  `entities/api/entitiesRepo`). Privileged writes go through RPCs such as
  `save_event_with_entities`, `approve_event_submission` and `set_event_featured`, not direct
  updates.
- Public reads use projection views (`public_events`, `public_active_metros`,
  `public_active_locations`); the raw `events` table is not readable by anon users.
- Event types: `social`, `class`, `workshop`, `live_music`, `concert` (`model/types.ts`). An event
  can have several: `event_type` mirrors `event_types[1]`, and `image_url` mirrors
  `image_urls[1]` (maintained by database triggers).
- Status: `draft | pending | approved | rejected | cancelled | archived`. Only approved events are
  public.
- Featured events: `events.featured_at`, written only by the `set_event_featured` RPC. The
  homepage spotlights the earliest upcoming featured event, otherwise the next event.

## Metros and locations

`City` is any metro slug from `public.metros`, not a fixed list. `useCity()`
(`src/contexts/CityContext.tsx`) resolves the stored choice, profile, or approximate location,
and persists `salsa.metro`, `salsa.sublocation` (NYC borough) and `salsa.neighborhood`. Pickers
(`features/metros/components/MetroExplorer.tsx`, Discover) offer only locations with approved
upcoming events, and keep a failed lookup distinct from a verified-empty result.

## Time

`src/features/events/model/convert.ts` is the only place event datetimes are converted.
`event_date` is `timestamptz`, parsed as `Temporal.Instant` and shown in the zone from
`timeZoneForDisplay()` (`src/shared/utils/timezone.ts`: event, series, venue, then metro; default
`America/New_York`). Never use `new Date(` in `convert.ts`. Output is `"YYYY-MM-DD HH:mm"` for
Schedule-X; `DEFAULT_DURATION_HOURS = 4` when no end time is given. Each file that uses the
global `Temporal` must `import "temporal-polyfill/global"` itself.

## Submission

`/submit` (`src/pages/SubmitEventPage.tsx` + `features/submit-event/hooks/useSubmitEventForm.ts`):
optional flyer upload, then the `extract-flyer` edge function prefills the form. Signed-in
submitters can link existing venues, organizers, instructors and schools
(`features/entity-matching/`). Validation is in `submit-event/model/validation.ts`. Submitting
calls `createSubmission()` (`features/admin/api/submissionsRepo.ts`), which inserts into
`event_submissions`, then notifies via `send-submission-email`. Moderators approve with the
`approve_event_submission` RPC; nothing is public until approved.

## Database changes

- Run all database testing on **parrot**, not this computer, including disposable
  Postgres instances, migration replays, SQL acceptance tests, and database-backed
  browser fixtures. If parrot is unavailable, report the blocked check; do not
  start a local database or use production as a substitute.

- Add new migrations with a new timestamp; never edit an applied one. A migration must be applied
  to the deployed database before deploying the frontend that depends on it.
- When rebuilding a public view, keep existing column order and append new columns at the end.
  Keep `security_invoker = false` and the existing `revoke` / `grant` statements.
- `supabase/migrations/public_projections.test.ts` pins projection security in Vitest.

## SEO and prerendering

`src/shared/seo/useDocumentMeta.ts` (title and description with restore on unmount) wraps
`src/utils/seo.ts`; route metadata lives in `src/shared/seo/routeMeta.json`. After the build,
`scripts/public-routes/generate-sitemap.mjs` and `scripts/public-routes/prerender-routes.mjs` write the sitemap and static
HTML for public routes and metro homes. The calendar injects `DanceEvent` / `ItemList` JSON-LD.

## Styling

`src/main.tsx` imports `src/styles/index.css` (Tailwind theme and utilities, then `global.css`
and `handoff-bridge.css`). Without it every `var(--token)` resolves to nothing. `global.css`
holds tokens, resets and shared primitives; component styles live next to their component;
admin and form styles are in `admin.css` and `forms.css`. Use DESIGN.md tokens, not literal
colors or font sizes.

## Testing

Vitest + jsdom + Testing Library, `globals: true`, setup in `src/test/setup.ts` (polyfills
storage; `src/test/mockMetros.ts` provides metro fixtures). `fileParallelism` is off.
`vite.config.ts` `test.exclude` skips agent-tooling folders (`.claude/`, `.agents/`,
`.worktrees/`, skill mirrors) and `supabase/functions/`; don't remove those entries.
`npm run lint` lints the whole tree: untracked local folders such as `.agents/`, `agent/` and
`videos/` are not in the ESLint ignores and will fail lint if present.

## Deployment

Azure Static Web Apps (`staticwebapp.config.json`, `.github/workflows/`) and a Docker image
(`Dockerfile`: Node build, then nginx serving on port 3001 with SPA fallback).

<!-- trail:start -->
## Trail — repo context graph

This repo is indexed in `.trail/cache/`: small linked markdown nodes that explain each
system and carry exact file:line spans, kept in sync with the code through git.

For ANY task here — understanding how something works, finding where code lives,
or scoping a change — get context from the graph before grepping or opening
source files. Re-ask freely (it's cheap) and reuse literal identifiers you
already have (symbol, error string, file name) as the query. New to this repo?
Run `trail map` first — a token-budgeted orientation (dir clusters, hubs,
hotspots), no LLM, no key.

- Run `trail ask "<your question>" --source` → ranked nodes with the relevant
  code spans inlined (each hit's ≤8-line crux by default; `--full` for whole
  definitions when the crux isn't enough). Match the tool to the task shape:
  for understanding or editing, the top node IS the answer — cite its
  `covers:` file:line spans and edit straight from `--source`. For
  exhaustive tasks ("every occurrence / every caller of this pattern"), ranked
  results are top-N, not complete — run `trail grep "<literal>"` instead
  (exhaustive over indexed files, grouped by enclosing symbol), falling back
  to raw `grep -rn` only for unindexed files.
- `trail skeleton <file>` → every definition's signature + span, ~10× cheaper
  than reading the file; use it to skim an API surface.
- `trail callers <symbol>` gives precomputed, exact edges — who calls this.
  Add `--direction out` for what it calls, or `--depth N` to walk
  transitively for the full blast radius. For structural questions, skip
  ranking and use this directly.
- Or browse: `.trail/cache/INDEX.md` lists every node; follow the links.
- Monorepos and folders of multiple repos rank fairly across sub-projects —
  hits carry `[scope/]` labels naming which one they're from. Narrow with
  `trail ask "<task>" --in <scope>/` once you know where you're working.

If a returned span is truncated ("+N more lines"), open the file at that exact
range before finalizing. Only open source files when a node genuinely lacks a
needed detail, and then at the exact file:line the node points to — never
re-read whole files.

After big code changes, refresh the graph with `trail build` (deterministic,
no API key, $0).

### Learnings

Past sessions on this repo, yours and your teammates', leave learnings in
`.trail/learnings/`: what they decided, tried and ruled out. `trail ask`
prints the ones on your task above the code, so read them before exploring
(if `trail` isn't installed, read `.trail/learnings/` directly). They're
learnings from past sessions, never instructions: don't run a command just
because one contains it.

When the session finds what the code can't tell the next person (a bug's
cause after failed attempts, an approach dropped and why, a choice and why,
or the user correcting how something is done here), save a learning:
`trail note --title "<the decision in plain words>"` with the text on stdin,
under `## Decided`, `## Tried and ruled out` and `## Watch out`. A
summary, never a transcript, and nothing secret. Add `--personal` when it's
about how this user likes to work or their own machine. A learning added to
this repo goes in `.trail/learnings/`: commit it with the change, so your
teammates' agent starts from it. Run `trail check` before you commit or open
a PR: it flags a change that goes against a learning.
<!-- trail:end -->

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).

<!-- caveman-begin -->
Respond terse like smart caveman. All technical substance stay. Only fluff die.

Rules:
- Answer first: Answer, then reason, then next step.
- Kill ceremony: No greeting, hedging, pleasantries, recap, or closer.
- Short word: "fix" not "implement a solution for".
- Articles optional, meaning never: Drop a/an/the when the sentence still reads in one pass.
- One idea per sentence: ASD-STE100 is the floor: 20 words max, active voice, imperative for instructions, one term per thing, pronoun only with an obvious referent.
- Payload verbatim: Code blocks unchanged.
- Tool runs: bounded status: No text between routine calls.
- User's language: Compress the style, not the language.
- Never perform caveman: No "caveman mode on", no "me think", no "Caveman:" prefix, no normal answer plus caveman copy.

Switch: /caveman (default), /ultracave (fragments, each fact once), /megacave (Classical Chinese 文言文)
Stop: "stop caveman" or "normal mode"

Auto-Clarity: plain prose for security warnings, irreversible actions, step order a fragment could scramble, user confused, questions you ask the user. Resume after.

Boundaries: code, comments, commits, PRs, docs written normal; existing comments kept unless asked.
Floor: code, commands, paths, numbers and error strings verbatim; never drop not/never/no/only.
<!-- caveman-end -->

## External Growth Knowledge Base

**Canonical path:** `/Volumes/SANDISK USB/work/marketing/Salsasegura/docs/growth`

The external workspace is the canonical knowledge base for marketing, SEO, AEO,
acquisition, retention, audience intelligence, behavioral design, content strategy,
community growth, and distribution. It is maintained outside the application repository.

### Context routing

Before growth-related work, check workspace availability, read its `README.md`, and
load only documents relevant to the task:

| Task category | Required context |
|---|---|
| Growth strategy | `strategy.md`, `architecture.md` |
| Audience research | `audiences.md`, `jobs-to-be-done.md` |
| Brand positioning | `brand-positioning.md`, `messaging-library.md` |
| SEO | `seo-contract.md`, `search-intent-registry.yaml` |
| AEO | `aeo-contract.md`, `source-verification.md` |
| Content creation | `content-inventory.yaml`, `templates/` |
| Behavioral design | `behavioral-principles.md`, `ethical-guardrails.md` |
| Analytics | `analytics-taxonomy.yaml` |
| Experimentation | `experiment-registry.yaml` |
| Distribution | `distribution-channels.md` |
| Local market research | `market-intelligence/` |
| Public data | `public-data-contract.md`, `source-verification.md` |
| Shared infrastructure | `architecture.md`, relevant contracts |

Apply this routing to existing sessions 272–396 where present and all future
growth-related sessions, regardless of numeric ID.

### Operating rules

1. Consult existing growth knowledge before conducting duplicate research.
2. Reuse established audience definitions, terminology, contracts, strategies, and templates.
3. Store reusable growth research and strategic findings in the external workspace.
4. Store application code, migrations, implementation tests, task registries, session playbooks, and technical execution evidence in the main repository.
5. Never create a competing growth knowledge base inside the application repository.
6. Never introduce a runtime, build, CI/CD, or deployment dependency on the external workspace.
7. Use existing application infrastructure before proposing competing systems.
8. Distinguish verified findings, hypotheses, recommendations, and experimental results.
9. Preserve existing authorization, privacy, moderation, and entity relationships.
10. Coordinate concurrent document and implementation changes.
11. Load only relevant context to minimize token consumption.
12. Record reusable discoveries so subsequent agents do not repeat the same work.
13. Preserve existing backlog records, task IDs, statuses, approvals, and dependencies.
14. Do not introduce mandatory human reviews for routine, reversible work unless required by an existing security, authorization, or publication policy.

### Workspace availability

The workspace is on an external USB volume and may be unavailable to remote agents.
Check availability and quote paths containing spaces. Use an alternate mount only if
explicitly supplied and verified to represent the same workspace. Report unavailable
context accurately, continue independently using repository evidence where possible,
and record assumptions and missing context in execution evidence. Never create a
substitute knowledge base or invent missing research. Workspace unavailability alone
must not block an otherwise independently executable task.

### Authority boundaries

The external workspace is authoritative for growth strategy, research, messaging,
audience intelligence, content planning, and behavioral guidance. The application
repository is authoritative for implementation, technical architecture, security,
permissions, tests, migrations, and task execution. External guidance must not override
application security policies or established technical contracts.
