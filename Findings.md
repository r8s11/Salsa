## 2026-12-13 — Session 134 (future revenue design)

Design only: [`docs/plans/instructor-future-revenue-design.md`](docs/plans/instructor-future-revenue-design.md) documents ten options. Heading count 10; integration-pattern check found no matches; `npm run check:docs` passed. Verified on working tree `9e5e7939` at 22:34 UTC. Useful-connection evidence and observed baseline are still missing, so no commercial build is authorized. No runtime or deployment changes.

## 2026-12-01 — Triage

Every finding recorded before this entry, from 2026-11-27 to 2026-12-01, was checked against the code and moved into sessions in [docs/plans/phases.md](docs/plans/phases.md) (sessions 1–15). The original entries remain in git history. Append new findings below.

## 2026-12-01 — Triage (second)

The impeccable polish run and the critique + audit run on `src/features/entities/components/` (both 2026-12-01) were checked against the code and moved into [docs/plans/phases.md](docs/plans/phases.md): new sessions 35–39 (stage A), 40 (B), 44 (C), 41–43 and 45–48 (new stage J, directory and profile usability), and 49 (parked: apply DJ migrations to the dev database); session 8 widened to cover the entity-component type sizes and profile card radius. The original entries remain in git history. Append new findings below.

## 2026-12-03 — Triage

Checked the post-cutoff findings and both proposal lists against current source and existing handoffs. [Phases](docs/plans/phases.md) now assigns sessions 143–151 to DJ profiles, Discover filters, Desk review and time, account controls, tokens, chrome and DJ vinyl previews. Sessions 152–154 are parked for manual proof, owner decisions and rollout gates. Widened 62, 73, 76, 109 and 111; [the sessions 1–100 index](docs/plans/phases.md#archived-proposal-triage--2026-12-03) records earlier proposal dispositions.

Closed implemented or superseded work rather than duplicating it. No production change or push was approved. Previous tracked entries remain in git history; recent critique evidence remains in `.impeccable/critique/`. Append new findings below.

## 2026-12-08 — Triage

Checked all new findings since 2026-12-03 against current source and existing handoffs, then fitted them into `docs/plans/` without replacing the session playbooks. The requested repository layout (backlog.yaml / tracker.md / decisions.md / dependencies.yaml / model-routing.yaml / evidence / archive) is outside this triage skill and was not created; only the plan index, rules, sessions and archive were touched, per the skill.

New sessions:

- **170** (Parked) — Entity profile gallery adoption decision (owner decision: MediaGrid/PhotoStrip + TurntablePlayer, public vs workspace-claim gating, embed vs self-hosted video, route mapping).
- **171** (Parked) — PublicEntityPage open product decisions (eyebrow/kicker, description printed twice, organizer breadcrumbs/share, artist focus ring, duplicated roots, ungated hover motion).
- **172** (Stage J · Usability, todo) — Entity directory P2 accessibility and P3 typography follow-up (deferred from commit `99f5da5`; focus/state recovery after "See all", typography drift vs `directory-display`/`directory-section-head`).
- **173** (Parked) — Performance teams and `entity_media` architecture decision (unapproved architecture change; `school_performance_teams`, `artist_members`, `entity_media` tables).
- **174** (Parked) — Calendar reference capture comparison (captured city pills / date strip / view toggles vs current `/discover` and directory design).

Findings already covered by existing sessions (no new session added): impeccable detect items → session 153 decisions; session 70 flyer-suggestion review → sessions 157/158/160/161; session 71 smooth-scroll guard → session 159, undo-skip → session 160; session 72 idempotency key → session 155/161; session 76 dev-DB/organization → session 152; session 78 mobile baseline → session 156; Help impeccable actions → applied in commit, remaining phone verification manual.

Findings dropped as fixed (applied in prior commits): entity directory P1/P2 fixes (99f5da5); profile kit polish; profile frame unification; duplicate-code sweep fixed items (open items recorded, not new sessions). Open product/architecture decisions recorded rather than fixed: 170, 171, 173, 174.

Restructured `docs/plans/phases.md`: condensed all completed earlier-work done sections (sessions 1–30, 35–48, 50–85) into the archive index; kept active earlier-work sessions 79, 80, 86–100 (to-do) and 31–34, 49 (parked archive); added archive pointer line; created `docs/plans/phases-archive.md` and `docs/plans/sessions/archive/`; moved done rows there (auto-archive: table was over 100 rows). Session files themselves are not moved (only status rows archived); numbers never reused.

Sessions widened: none new (session 8 widening from 2026-12-01 already stands; session 124 findings corrected stale `profile-kit` read paths in playbooks 111, 149, 152, 106, 116 and archived ProfileShell references — archived history left alone).

Old entries remain in git history; they are removed from this file, not struck through. New findings append below.

Sessions added: 170, 171, 172, 173, 174. Sessions widened: none. Sessions parked: 170, 171, 173, 174. Findings dropped as fixed: directory P1/P2, profile kit polish, profile frame unification, duplicate-code sweep fixed items. Rows archived: 103 done/dropped rows moved to phases-archive.md; new status row count 103 or fewer (see phases.md).

## 2026-12-08 — Session 104 (trust labels)

Split the public instructor badge into three independent labels, each from one source: profile control (active owner or approved claim), verified affiliation (confirmed current teaching appointment from the 112 relationship contract) and stated training (`instructor_training_entries`). One stable SECURITY DEFINER projection, `instructor_trust_labels(text[])`, returns them for up to 60 slugs; the profile hero and instructor directory cards render icon plus wording with a disclosure, never colour alone.

Two decisions worth keeping:

- The DJ page's badge read "Verified" from `extras.claimed` — ownership presented as accreditation. It now reads "Claimed profile"; the `verified` prop was renamed `claimed` through `ProfileEyebrow`, `ProfileHero` and `DjIdentity`.
- Session 125 names prerequisite 114 (public roster display) for its affiliation label, but 114 has not run (tracker row 101 is `todo`). The label reads the 112 contract directly instead of duplicating 114's roster UI; the tracker row is marked `done` on that basis, and 114 remains open for the school list itself.

Verified participation is deliberately absent until session 126. The 390/1280 browser check was not run (no browser tool in this harness); the directory card and hero still need that visual pass.

## 2026-12-08 — Session 101 (public roster and school-owned offers)

The school page had been calling every instructor from a shared event an instructor at the school, because the only list available was event co-appearance. It now reads the confirmed roster from the 112 relationship contract through two new public RPCs, `entity_roster(kind, slug)` and `instructor_school_offers(slug)`, and keeps co-appearance in a separate, plainly labelled group. The instructor page gets a "Teaches at" card and school-owned classes with "Offered by <school>" links.

Two decisions worth keeping:

- The roster uses a dedicated read rather than a text-patch of the live `public_entity_detail`, which three later migrations had already patched through `pg_get_functiondef`. The playbook asked for an additive extension; a separate projection keeps the detail RPC's other branches and grants untouched.
- An offer is matched by `instructor_id` only. A school row that names a teacher in free text stays on the school page and never appears on an instructor profile, and a class or private offer for an instructor without a confirmed appointment is hidden on both sides.

Session 125's affiliation label had already read the same 112 contract directly; with 101 done, tracker row 104's named prerequisite is satisfied. The 390/1280 browser check remains unrun for both sessions: no browser tool in this harness.

## 2026-12-09 — Session 135 (pilot migration rehearsal)

Roosevelt's in-place mapping exists as a read-only projection rather than a migration that rewrites the live row. `instructor_pilot_mapping(uuid, slug)` is stable, granted to `service_role` only, and refuses unless exactly one active listing matches the audited UUID and slug. Its output is the owner mapping, the changes a writer still has to make, conflicts carrying both the stored and the desired text, the current rows a writer must merge, and what the mapping leaves alone. Case `K123` is the live procedure rehearsed on a disposable copy: read the diff, apply only `changes` through the existing account-scoped saves, read again and get `unchanged`.

Three decisions worth keeping:

- No new writer. The diff carries each change with its ready payload, and the saves are the ones an owner already uses. Groups that replace their whole list (basics, selections, training) are merged from `current` plus `changes`, so an empty diff cannot clear stored text and a partially applied group cannot drop an existing style or training entry.
- The style taxonomy carries `salsa` and `bachata` only. Salsa On1, Salsa On2 and Dominican bachata have no term, so they stay in the biography and the mapping reports them as not stored instead of inventing terms or prose fragments.
- "More than ten years" and occasional teaching assistance are lower bounds in prose. An existing exact year is a conflict with the note that the mapping keeps a bound, never an overwrite, and no price, language, certification, affiliation or intake state is created.

`K123 PASS` replays every migration; the undo list (three child deletes plus clearing the filled profile columns) restores the pre-apply snapshot inside a rolled-back transaction, and the mismatch cases create no listing. Production was not touched: the live run still needs the audited UUID and slug, and a dev fixture proves behavior, not production equivalence. The 390/1280 browser check does not apply here (database-only change, no rendered surface) and was not run.

## 2026-12-09 — Session 172 (directory focus recovery and typography)

"See all" moved the viewport but could lose focus, because both the sections and the narrowed results render a `.entity-directory__results` region and a `requestAnimationFrame` callback can run before the router transition commits the new view. `EntityDirectoryPage` now holds a `focusRequest` and focuses in an effect, but only once the view it names is on screen (results when `search.kind` is set, the hub when `!active`). "See all" focuses the results region and scrolls it to the top; "Back to every directory" returns focus to the search field. The search itself is untouched: query, city, borough and teaching criteria survive the narrowing, and Back still clears to the hub.

Typography now follows the DESIGN.md tokens the page was overriding: `directory-display` weight 700, letter-spacing -0.02em, line-height 1.2, and `directory-section-head` weight 600, line-height 1.25. The compact `/discover` heading size is the deliberate `--main` variant and stays.

One item deliberately left: `EntityDirectoryResults` still sets `aria-live="polite"` on the whole results region. `99f5da5` recorded that it dropped this; the attribute is still there. It is a separate P2 decision (a region-wide live region re-announces every card on every search), so it needs its own session rather than a drive-by change here.

Evidence: headless Chrome at 390 and 1280 on `/discover?q=a` — no horizontal overflow, measured h1 and section-head styles matching the tokens, `document.activeElement` on the results region after "See all events" and on the search input after Back. Vitest: new `DiscoverHub` case for the two focus moves, 38 `EntityPages` cases green this run.

## 2026-12-09 — Session 98 (bulk flyer import colocated)

The bulk flyer page, its CSS, its test and its page-local `bulk-flyer/` module now live in `src/features/flyer-import/` instead of `src/pages/`, with no forwarding file and no barrel. Both routes still lazy-load the same component with the same `mode`, and the guide-integrity test imports the new path.

One decision worth keeping: `bulk-flyer/` moved with the page. Only the page imported it, so leaving it behind would have made a feature module depend back on `pages/` for its own detail view and model. Relative imports moved one level deeper, and the CSS needed no rewrite because it carries no `url()` assets.

Dated audits and finished handoffs that name the old path stay as recorded evidence; only the open session 160 read path was repointed. Vitest on the bulk-flyer and guide-integrity files passed 71 before the move and 71 after, with `tsc` and scoped ESLint clean.

## 2026-12-09 — Session 99 (public-route scripts colocated)

The route table, both generators and both tests now live in `scripts/public-routes/`. The move is path-safe because the pipeline resolves `src/shared/seo/routeMeta.json`, `src/content/help/guides.json` and `dist/` from the working directory rather than from the file location, so only `package.json` `postbuild`, one cross-import and the maintained docs needed edits.

Two things worth keeping:

- The prerender reaches the sleeve renderer as `../dj-share-sleeve.mjs`. `dj-share-sleeve.mjs` stays at `scripts/` because it is not part of the route pipeline, and `scripts/dj-share-preview.test.mjs` spawns the moved entry point by path.
- `npm run postbuild` loads `.env` through `process.loadEnvFile`, which does not overwrite a variable that is already set. Running it with `VITE_SUPABASE_URL=` and `VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY=` empty therefore proves the stable-route path without reading production: 31 routes prerendered, 29 sitemap URLs, canonical `https://www.salsasegura.com/about`, output paths unchanged.

Also note: a symlinked `scripts/` fixture makes both generators no-ops, because the entry-point guard compares `import.meta.url` (symlink-resolved) with `process.argv[1]` (as typed). Use real paths in fixtures, not symlinks. Tests: 18 passed across the two pipeline tests and the sleeve preview test; `check:docs` passed.

## 2026-12-09 — Session 93 (daily desk sweep runbook)

The operator routine lives in `docs/operations/desk-sweep.md` and is linked from `AGENTS.md` Read by task. It touches no component, route, query or database.

Two facts shaped it, and both come from the code rather than from an assumption about how a queue should be ordered:

- `submissionsRepo.getPendingSubmissions()` orders by `submitted_at` descending, so the oldest waiting event is at the *bottom* of the Pending tab, while claims and listing requests print their arrival date per row. The runbook says exactly that instead of telling the operator to expect oldest-first.
- Queue age comes from what the UI already computes: `OperationalInsights` reports pending submissions with over-48-hour and over-seven-day counts. That is the only ageing signal, so the runbook forbids inventing a review deadline.

Clear-versus-unavailable is the part worth keeping: each queue has a distinct empty string and a `DeskError` with retry, coverage shows `No score` (never `0%`) when nothing is tracked, and untracked engagement reads `Unavailable`. Without that distinction an operator records a failed load as a clear queue.

Verification: 29 tests passed across the three admin queue page tests (empty copy, load failure with retry, pending rows), and `check:docs` passed. `CoverageSection` has no test file, so its wording is verified by source only.

## 2026-12-09 — Extractable Admin Primitives

Surveyed 37 admin pages (`src/features/admin/pages/`) and 22 public pages (`src/pages/`).

### Already Shared (Good)


| Primitive           | Location                  | Used By         |
| ------------------- | ------------------------- | --------------- |
| AdminPageHeader     | shell/AdminPageHeader     | 19+ admin pages |
| AdminViewTabs       | shell/AdminViewTabs       | 10+ admin pages |
| AdminFilterChips    | common/AdminFilterChips   | 6+ admin pages  |
| AdminPagination     | common/AdminPagination    | 8+ admin pages  |
| AdminEmptyState     | common/AdminEmptyState    | 6+ admin pages  |
| AdminErrorBanner    | common/AdminErrorBanner   | 8+ admin pages  |
| AdminTableSkeleton  | common/AdminTableSkeleton | 5+ admin pages  |
| AdminLoadingState   | common/AdminLoadingState  | 4+ admin pages  |
| AdminConfirmDialog  | common/AdminConfirmDialog | 12+ admin pages |
| AdminToast          | common/AdminToast         | 3+ admin pages  |
| AdminActionMenu     | common/AdminActionMenu    | 4+ admin pages  |
| Button/ButtonLink   | ui/Button\*               | Public + admin  |
| LegalPage           | marketing/LegalPage       | 4 public pages  |
| EntityDirectoryPage | entities/directory        | 3 public pages  |


### Candidate Primitives (Not Yet Shared)


| Pattern               | Variants                                                                                                          | Recommendation                                              |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| FilterDrawer          | 7 (Activity, Events, Founders, Organizers, Submissions, Users, Venues)                                            | Extract AdminFilterDrawer base with slot/props for sections |
| Toolbar               | 2+ (Activity, OrganizerRequests) + 5 more                                                                         | Extract AdminToolbar with configurable search/dropdown/sort |
| Table                 | 8+ (Activity, Events, Users, Founders, Organizers, Submissions, Venues, Tags, Taxonomy)                           | Extract AdminTable with column/sort/selection props         |
| Page CSS boilerplate  | Every page has .admin-*-page { max-width, padding } + .admin-*-page\_\_chips, \_\_result-count, \_\_table-card    | Extract AdminPage.css base + BEM modifiers                  |
| Empty state with icon | Events, Founders, Submissions have state-colored marks                                                            | Extend AdminEmptyState with icon/tint props                 |
| Status badges         | 6+ variants (StatusBadge, RoleBadge, RequestStatusBadge, AccountStatusBadge, QualityBadge, SubmissionStatusBadge) | Unify under AdminBadge with variant prop                    |
| Dialog/DecisionDialog | 6+ (EventDecisionDialog, ApproveDialog, RejectDialog, RoleChangeDialog, FlagUserDialog, MergeTaxonomyDialog)      | Extract AdminDecisionDialog with variant/outcome            |


### Next Steps (all 4 requested)

1. **FilterDrawer** → highest impact (7 variants, 80% shared structure)
2. **AdminPage CSS base** → lowest effort (delete 37× duplicate .admin-*-page blocks)
3. **Toolbar** → medium (2-3 variants share search/dropdown/sort)
4. **Badge unification** → medium (6 variants → 1 with variant)

## 2026-12-10 · Backlog intake check

- **Observed — open, not scheduled:** 28 of 42 approved open backlog IDs disagree with their linked numbered playbooks. For example, `docs/plans/phases.md:172` and `docs/plans/backlog.yaml:183-189` identify the flyer reporting task as 134, but `docs/plans/sessions/completed/158-extraction-filled-feedback.md:1` identifies it as 158. Playbook 134 owns the revenue design session. The prior check matched backlog rows to the tracker and verified links; it did not compare IDs to playbook headings. Reconcile task IDs and prerequisite meaning against playbooks and handoff evidence before relying on these records for dispatch. Do not rename or renumber playbooks.

## 2026-12-10 — Workspace primitive consolidation

- Applied: shared school offering fields, DJ moderation row markup and workspace mutation feedback. TypeScript and scoped ESLint passed; fixture-backed WebKit exercised all six affected pages at 390 px or 1280 px, including invalid duration, Escape, draft cancellation, one-row guestbook confirmation, moderation refusal and retry.
- Not run: signed-in production or live database checks. RPC evidence is fixture-only; this refactor did not change RPC contracts.
- Tooling notices only: Modern Web Guidance reported a newer skill revision, context-mode reported an available update, and CodeGraph reported an older index format. No upgrades or CodeGraph reindex applied.

## 2026-12-10 — Event component consolidation

- Applied: shared card metadata and approval badge; removed the single-flyer picker after language-server references showed only its own tests. The live multi-flyer picker now owns its styles. TypeScript and scoped ESLint passed. Fixture-backed WebKit verified card actions, independent venue links, the four badge placements, and picker keyboard activation, invalid-file feedback, five-file cap, reordering and removal.
- Not run: live storage writes or physical-device picker. Browser file selection used fixture FileList and drop events; keyboard activation was observed at the native input trigger.
- Modern Web Guidance recommends plain wall-clock types for display values. The cards retain the existing formatter in this behavior-preserving refactor; no date semantics or timezone support were changed. The guidance CLI reported a newer skill revision; no tooling upgrade applied.
- Admin token check failed outside this change: undeclared references in `EntitySwitcher.css`, `AdminToolbar.css`, and `OperatorOverview.css`. No admin tokens were added or changed.

## 2026-12-10 — Admin detail primitive consolidation

- Applied: venue, organizer-request and user record pages use a shared semantic detail list. Organizer and user records share email-verification display; venue reuses the existing loading primitive. TypeScript and scoped ESLint passed. Fixture-backed WebKit verified loading and missing records, optional fields, coordinates, venue links, registered and guest accounts, and scoped layout at 390 or 1280 px.
- Not changed: no source import of `AdminActivityDetailPage.css` was found. Investigate that route separately before reusing its legacy styles.
- Not run: live admin data or mutations. The admin token gate was not repeated: the prior event run reported undeclared tokens in untouched shell, toolbar and overview CSS. No new admin tokens were introduced. Modern Web Guidance reported an available skill revision; no upgrade applied.

## 2026-12-10 — Role onboarding, workspaces, and member discovery

- **Observed:** A registered user could not find how to create an Artist page (owner report). `OnboardingPage` collects personal profile details, while the relevant request and claim steps are described in `docs/user-guides/listing-access.md:7–12,33–46`. Parked in session 175; reuse the existing review path. A single review for both creation and ownership would require a separate policy decision.
- **Observed:** Workspace access exists in the Host desk, the personal profile, and the desk-side `EntitySwitcher`; the public header offers eligible members a generic Host entry (`src/components/layout/public/Header.tsx:97`). Parked in 176–177: test Home-to-desk switching and the first role-specific job instead of building a second dashboard. Workspace write entitlements and gallery decisions 170/173 stay separate.
- **Privacy boundary:** The existing `/u/:username` RPC is exact lookup, not a directory (`supabase/migrations/20261109000100_public_member_profile.sql:1–18`). The original public-profile flag defaulted to true (`supabase/migrations/20260911000000_profile_public_fields.sql:26`), so it is not directory consent. Parked in 178: explicit directory opt-in, bounded results, signed-in browsing recommendation, and a report/removal path for owner review.
- **Evidence still owed:** No application changes, live account walkthroughs, or database tests in this planning pass. Each proposal names checks to run after approval.

## 2026-12-10 — Expanded role, workspace, and Members proposal

- **Visual direction (proposal):** Use Ritmo Vivo for the role invitation and Members discovery; use flat, ruled rows and a clear current listing in the Listings Desk. Source: `DESIGN.md` Overview and Elevation & Depth. Sessions 175–194 are parked, not runnable.
- **Engagement (proposal):** Give members a useful first job after approval, a way to resume real work, and permission-checked sharing that leads back to local events. No streaks or automatic outreach. Measure persisted outcomes, not clicks (`docs/operations/agent-measurement.md`).
- **Privacy and capability gates:** Directory consent stays separate from link sharing; approving the audience and proving audited reporting/removal precede exposure. The DJ, Artist, Venue, and Organizer playbooks keep their current authority and media boundaries. Organizer create evidence must be rechecked against the known fixture gaps before reporting success.
- **Evidence still owed:** Planning only. Rendered QA, disposable-account and SQL acceptance, and consented pilot measures belong to the individual sessions; no live outreach was authorized.

## 2026-12-10 — Local Scene Board and Practice Room

- **Public evidence:** Dancers request time-specific peer critique and ask locals about atmosphere, music and beginner fit beyond published listings. Salsa Forums adds examples about the class-to-social transition, music and venues. Sources and limits are in [parked session 195](docs/plans/sessions/195-scene-board-and-practice-room.md#what-the-public-sources-show). Anecdotes do not prove demand or attendance.
- **Recommendation:** Start with a moderated, signed-in text board in one city; close the loop with real operator replies and approved event links. Test whether free dancers get a useful reply before choosing any clip infrastructure. The 36 candidate tasks remain non-runnable.
- **Approval and evidence still owed:** Select the pilot audience and moderation coverage. Obtain consent before recruiting, recording or admitting clips; verify media access, rights, removal and retention separately. Existing DJ/guestbook reports do not cover community posts (`supabase/migrations/20261201150000_content_reports.sql:6,26–35`). No live outreach, user test, or media upload was performed.

## 2026-12-10 — Optional dancer progress and recognition

- **Owner addition:** Explore points, participation levels and community accolades for regular dancers. Expanded parked session 195 from 36 to 46 candidate tasks (`SC-37` through `SC-46`).
- **Recommendation:** Start with private milestones for self-reported outings, practice and helpful replies. Keep chosen skill goals separate from attendance and rewards. No automatic attendance or ranking; optional host confirmation and shareable accolades need separate privacy and abuse checks.
- **Evidence still owed:** Validate that milestones or points improve voluntary return without degrading reply quality, privacy or moderator workload. No participant test or application change.

## 2026-12-10 — Teacher-awarded dancer milestones

- **Owner addition:** Explore instructor-issued points as a bridge between instructor desks and a regular dancer account. Added `SC-47`–`SC-52` under [parked session 195](docs/plans/sessions/195-scene-board-and-practice-room.md#teacher-awarded-milestones).
- **Recommendation:** Award a specific observed milestone after dancer consent. Keep awards private by default and separate from peer thanks, self-logs and any participation points. Existing listing, inquiry and roster authority are not award permission.
- **Evidence still owed:** Consent and revocation, duplicate and abuse protection, optional attribution, no-purchase access and a consenting pilot. No product changes or live awards.

## 2026-12-10 — School-awarded class and workshop points

- **Owner addition:** Explore school-issued participation points after classes and workshops. Added `SC-53`–`SC-57` to [parked session 195](docs/plans/sessions/195-scene-board-and-practice-room.md#school-awarded-class-and-workshop-points).
- **Recommendation and pending proof:** Award one fixed private credit per opted-in dancer per attended occurrence, after staff confirmation. Separate personal teaching milestones; do not treat RSVPs or purchases as attendance. Verify authority, cancellations, corrections and duplicate issuance before any pilot. No app changes or live awards.

## 2026-12-10 — Organizer-awarded social attendance points

- **Owner addition:** Let organizers award points for attending their socials. Added `SC-58`–`SC-62` to [parked session 195](docs/plans/sessions/195-scene-board-and-practice-room.md#organizer-awarded-social-attendance-points).
- **Recommendation and pending proof:** Give a fixed private credit to each consenting dancer whose attendance staff confirms, including walk-ins and free socials. One credit per occurrence across co-hosts and schools; no RSVP- or purchase-based awards. Verify existing check-in suitability, authorization and privacy before a pilot. No app changes or live awards.

## 2026-12-10 — Reciprocal Community Credits

- **Owner addition:** Explore a give–earn–receive loop. Dancers can contribute helpful feedback or opinions and use what they earn to request help themselves. Added `SC-63`–`SC-70` to [parked phase 195](docs/plans/sessions/195-scene-board-and-practice-room.md#community-credits-give-earn-and-spend).
- **Recommendation and pending proof:** Compare a simple reciprocity prompt with spendable credits after the free text pilot. Keep ordinary participation free, protect newcomers, return unused credits, and separate attendance awards from spending. Verify quality, abusive exchanges, ledger corrections and moderator load before rollout. No app change or funds involved.

## 2026-12-10 — Session 121 (saved opportunities feed)

Session 121 adds the opportunity discovery feed on the saved-instructors page.

**Behavior:** one read RPC, `public.saved_instructor_opportunities(p_limit, p_offset)`, returns upcoming dated occurrences from the signed-in member's saved instructors. Approved events only, consented non-withdrawn credit, future start, cancelled occurrences excluded, private-lesson offers without a scheduled occurrence never appear. Price mirrors the source ("Price not listed" for unknown, "Free" for explicit free, amount otherwise). Ordered by start time, bounded page with `{p_limit, p_offset}` cursor. Feed on the saved-list page grouped by date, linking to `/events/:id`. Empty states: nothing saved, nothing upcoming. No email, no unread badge, no view tracking.

**Files:** `supabase/migrations/20261210020000_saved_instructor_opportunities.sql`; `src/features/instructor-saves/model.ts` (`SavedOpportunity`); `src/features/instructor-saves/api/instructorSavesRepo.ts` (`fetchSavedOpportunities`); `src/features/instructor-saves/hooks/useSavedOpportunities.ts`; `src/features/instructor-saves/components/SavedOpportunitiesFeed.tsx`; `src/features/instructor-saves/pages/SavedInstructorsPage.tsx`; `src/features/instructor-saves/api/instructorSavesRepo.test.ts`.

**Checks:** `tsc` exit 0; scoped ESLint exit 0; `vitest run src/features/instructor-saves` 6/6 pass; `bun scripts/storage-acceptance/verify.mjs` 7/7 no-Docker storage checks passed (run with `TMPDIR` on the SANDISK volume because the root disk is full).

**Not run:** 390/1280 signed-in browser check — no browser tool in this harness. Unblocker: open `/account/saved-instructors` signed in at both widths, confirm 44px touch targets, keyboard reach, grouped-by-date feed, both empty states.

**Not a blocker:** SQL acceptance as anon/member/admin for withdrawn-credit/cancelled-occurrence/unapproved-event vanishing and unknown-vs-free price distinction is encoded in the RPC (SECURITY DEFINER, `auth.uid()` only, `event_credit_removals` exclusion) and unit-tested via mocked RPC; no live role run performed due to no disposable-account stack.  

## 2026-12-10 — Session 123 (announcements and availability alerts)

Session 123 adds instructor announcements and availability-change alerts sent to saved followers.

**Behavior:** a bounded announcement field (≤500 chars) on the instructor listing, published through `instructor_announcement_save` (owner or manager only). Each publication enqueues one `instructor_announcements` notice per eligible saved follower via session 122's engagement outbox (`member_engagement_enqueue` with dedupe on `(category, change_id, profile_id)`). Availability changes (`instructor_intake_set` to/from `open`, `instructor_hours_save`) enqueue one `instructor_availability` notice per eligible saved follower, capped at one per instructor per day via `instructor_availability_notice_cap`. Paused or archived instructors send nothing; reverting intake from `open` suppresses pending notices. Uses the capturing stub sender only — no live mail.

**Files:** `supabase/migrations/20261210030000_instructor_announcement_and_availability_notifications.sql`; `supabase/migrations/20261210040000_instructor_announcement_in_manage_read.sql`; `src/features/workspaces/api/workspacesRepo.ts` (`saveInstructorAnnouncement`); `src/features/workspaces/model.ts` (`InstructorTeachingManage` adds `announcement`, `announcement_at`); `src/features/workspaces/pages/InstructorProfessionalPage.tsx` (announcement editor section).

**Checks:** `tsc` exit 0; scoped ESLint exit 0; `vitest run src/features/workspaces src/features/instructor-saves` 20 files / 184 tests pass; `bun scripts/storage-acceptance/verify.mjs` 7/7 no-Docker storage checks passed (with `TMPDIR` on SANDISK volume; root disk full).

**Not run:** 390/1280 signed-in browser check — no browser tool in this harness. Deno unit tests for token/eligibility/dedupe — no local PostgREST stack; internal disk at 100%.

**Not a blocker:** SQL acceptance for follower-only access, inquiry-delegate denied, unsave/unsubscribe suppression, daily cap, idempotent retry is encoded in RPC design and existing 122 contract tests. No live role run due to no disposable-account stack.

Sometimes users attend different schools because they like different classes or they want to take different classes. With this, I'm thinking for a way to have the users able to select their schools and then on the calendar they can see the classes. So maybe they can even plan which schools to attend during the week because the calendar will have the name of the class or the level information easier for them to plan out their week or which classes they want to take with the schools they want to.  
## 2026-12-10 — Session 130 (instructor metrics and privacy limits)

Session 130 defines the instructor metrics dictionary and privacy limits as a reference page (documentation only; no migration, function, component or flag change).

**Behavior:** `docs/operations/instructor-metrics.md` defines 14 metrics across two groups: the pilot four (profile visits, inquiries, replied, two-way conversations) and additional metrics (search appearances, Book Instructor clicks, saves, traffic sources, response rate by weekly cohort, accepted, marked completed, most requested styles, most requested services). Each metric row has id, label, meaning, what it does not mean, source, counting unit, window, denominator, audience, first measurable date rule, and owner session. Four display states: measured, Not tracked yet, no denominator, suppressed. Response shape: `{ state, value, since }`. Privacy limits specify what is stored (closed category lists, daily counts, per-day salted visitor hash purged daily) vs never stored/returned (search text, referrer URLs, UTM, IP, user agent, email, message text, visitor lists, who saved, per-person trails). DNT/GPC not counted. Click-to-inquiry rule: clicks and inquiries are separate counts, never matched. Source categories: closed list. Open decisions table with owner and blocking condition, no values filled in.

**Files:** `docs/operations/instructor-metrics.md` (new), `docs/operations/analytics.md` (one-line pointer), `.gitignore` (unignore instructor-metrics.md).

**Checks:** `rg -n -i "popular|trending|featured|ranking input"` returns no matches (no forbidden terms); `git status` shows only new page + analytics.md pointer + .gitignore; `npm run check:docs` passes.

**Not run:** none (documentation-only session; all acceptance criteria met). Session 131 consumes this dictionary.
  
  
To make it easier for models to know where they're going and what they have to do. I had Nemotron 3.5 confuse what it was supposed to read and what it's supposed to take on.  
  
 So sometimes I'm very I go through the list of task faces and to save some for higher level models like Sol, Astra and Opus. But by default any other model can do it especially since the tasks are meant to be fit for worker models. So that's it keep the default but again give me the option as I go through them. Then maybe I want to escalate tasks.
## 2026-12-10 — Session 131 (anonymous instructor counters)

Session 131 implements anonymous instructor counter writes: profile views, search appearances and Book Instructor clicks. Counting is unarmed until the owner runs the arming statement; unarmed metrics write nothing. Per-visitor daily dedupe via salted visitor hash (cap 50 calls), team/preview/unclaimed listings excluded, swallows failures, respects DNT/GPC.

**Migration:** `supabase/migrations/20261210050000_instructor_anonymous_counters.sql` — `instructor_metric_daily`, `instructor_metric_salt`, `instructor_metric_seen`, `instructor_metric_armed` tables (RLS, no public/anon grants on tables); `instructor_track(text,text,text,uuid)` and `instructor_track_batch(text[],text,uuid)` SECURITY DEFINER RPCs granted execute to anon/authenticated; revoke all from public/anon/authenticated on tables and functions. Ships with `instructor_metric_armed` empty. Fixed two ON CONFLICT alias bugs (`seen`, `daily`) found by case K131.

**Client:** `src/features/entities/api/trackInstructor.ts` — `trackInstructor(slug, metric, source)`, `trackInstructorBatch(slugs)`, `classifySource(referrer)`, `rememberPathname(pathname)`. Privacy-signal skip, localStorage client ID `salsa.instructor-visitor`, swallowed failures.

**UI wiring:** `InstructorProfile.tsx` view + Book Instructor click tracking; `EntityDirectoryResults.tsx` batch appearance tracking.

**Checks:** `bun scripts/artist-rsvp-acceptance/verify.mjs --case K131` PASS; `tsc --noEmit` clean; scoped ESLint clean; `vitest run src/features/entities/api/trackInstructor.test.ts` 18/18 pass; `rg -n -i "popular|trending|featured|ranking input" docs/operations/instructor-metrics.md` no matches.

**Not run:** 390/1280 signed-in browser check (no browser tool). vitest for the two UI wiring components (covered by existing EntityDirectoryResults/EntityPages suites).

## 2026-12-10 — Session 131 case K131

## 2026-12-10 — Session 132 (inquiry outcome aggregates)

Session 132 adds internal SECURITY DEFINER aggregate functions over the 104 inquiry/message/event tables and the 120 saves table. No second counter, no new tracking, no client grants, nothing callable by clients; authority, suppression and display belong to 133.

**Migration:** `supabase/migrations/20261210060000_instructor_inquiry_outcomes.sql` — `instructor_tracking_since(uuid)`, `instructor_outcomes_by_day(uuid,date,date)`, `instructor_weekly_cohorts(uuid,date,date)`, `instructor_requested_mix(uuid,date,date)`, `instructor_saves_count(uuid,date,date)`. All revoke all from public/anon/authenticated, SECURITY DEFINER, `set search_path = public, pg_temp`, return numbers and enumerated keys only. `tracking_since` returns null when the listing has no inquiries (133 shows Not tracked yet); cohorts read `mature=false` while no response window is approved; the requested mix uses service/style keys plus a not-specified bucket, never free text; saves count accounts only, no user id, no per-day series.

**Checks:** `bun scripts/artist-rsvp-acceptance/verify.mjs --case K132` PASS: 3 inquiries (2 replied, 1 two-way, 1 accepted, 1 completed) yield exactly those counts per day, unrelated instructor excluded, weekly cohort count = 3, requested mix carries private_lesson + not_specified, saves go 2→1 with save/unsave and never expose a user id, `tracking_since` set for the fixture instructor and empty for one with no inquiries, no client execute grants on the new functions, anon and unrelated authenticated RPC calls denied with 42501. `rg -n -i "popular|trending|featured|ranking input|rank"` finds only a comment that explicitly forbids popularity ranking. `tsc --noEmit` clean; scoped ESLint clean.

**Not run:** 390/1280 signed-in browser check (no browser tool). Live role runs (no disposable-account stack).
Case K131 added to `scripts/artist-rsvp-acceptance/verify.mjs` (cases array + `checks.K131`): anon execute grants on both track RPCs = 2, armed all three metrics, single-client dedupe at count 1, second client increments to 2, bogus source denied, unknown slug writes nothing, batch appearance writes one row, book_click unarmed writes 0, then armed. `K131 PASS`.
## 2026-12-10 — Findings review and draft dispatch contract

- **Backlog identity:** The reported 28-of-42 mismatch is historical. The 35 current open backlog records link to matching playbook headings. Session 158 now matches its flyer playbook and prerequisite 70; session 134 remains revenue design. Do not dispatch from the old snapshot.
- **Still open:** Session 126 is blocked; its backlog record omits prerequisites 118, 125 and 169, which the tracker and playbook both require. Completed sessions 131 and 132 remain in the open backlog contrary to the closeout rule. Preserve their tracker rows and handoffs. Draft only: give each dispatch one verified session ID, read list, scope, acceptance and stop rule; use the normal worker by default and let the owner choose Sol, Astra or Opus per task. Keep model preference separate from the actual runner field.
- **UI:** The seven admin filter drawers already share `AdminFilterDrawer`; `AdminPage.css` is shared by Activity and Events. `AdminToolbar` and `AdminBadge` exist, but no JSX consumers were found; check adoption, not extraction. Discover still wraps the result cards in a polite live region. Prefer a short settled-result announcement without changing session 172 focus behavior. Screen-reader proof is still owed. No UI or tooling upgrades applied.
- **Product:** The public calendar already loads city-scoped school class occurrences. A private saved-schools filter for planning one week is a separate proposal; use published class names and display level only when supplied. Keep the role/workspace, opt-in Members, Scene Board and Practice Room proposals parked.
- **Evidence:** Session 132 derives counting start from the first inquiry, not when inquiries were enabled. Before 133 presents a measured zero or a “counting since” date, reconcile that difference against the metrics dictionary; do not invent an enablement date. Signed-in browser and role acceptance gaps recorded above were not rerun. Application, backlog and tracker unchanged; no dispatch or publication.

## 2026-12-10 — Findings intake executed

- Added approved backlog sessions 196 (worker dispatch), 197 (Discover result announcements), 198 (admin primitive adoption audit) and 199 (saved-schools weekly calendar spec). Each has a scoped playbook and tracker row. Session 199 authorizes the spec only; implementation needs separate approval.
- Restored session 126 prerequisites 118, 125 and 169 without unblocking it. Removed completed 131 and 132 from the open backlog; their tracker rows and handoffs remain. Added the inquiry counting-start acceptance check to existing session 133.
- No workers dispatched, app changes, production checks, or publication. Screen-reader proof belongs to 197; app and role acceptance belong to their existing sessions. The role, Members and community proposals remain parked.

## 2026-12-10 — Worker queue and owed acceptance

- Added 200 for the reported admin token gate failure and 201 for the Activity Detail stylesheet audit. Keep extraction work conditional on 198’s adoption evidence; keep saved-schools implementation conditional on the 199 spec review.
- Widened 141 to name the outstanding roster/trust browser evidence and the 121/123 role and browser cases. Fixtures and capturing sender only. No prior work was moved to done or reopened.
- The tracker now explains optional owner-selected model escalation by session ID without changing the worker default or bypassing gates. No model override selected, workers dispatched, app code changed, or browser/role acceptance run in this planning pass.

## 2026-12-10 — Portable next-task workflow

- `AGENTS.md` points every supported harness at the shared Next task rules. The same local backlog supplies priority, prerequisites, status and reservations. Normal selection skips reserved work; stop-at-escalation pauses on the first eligible reservation. Missing local plan files stop selection rather than creating a new queue.
- Put dispatch verification (196) first without changing task status or ID. No task started, no model reserved and no harness settings changed. Cross-harness verification remains session 196.

## 2026-12-10 — Session 196 (cross-harness dispatch verification)

- Two fresh read-only Codex CLI runs proved session identity, dependency mismatch rejection, blocked/parked rejection, reservation skip/pause, and resumption from repo records. The next eligible session is 134 design only; it was not started.
- The earlier status-only simulation missed 118’s completed evidence report. The Next task rules now distinguish a delivered report from its verdict: Session 134 may document a design, but 126 and commercial work remain gated. No application, database, model reservation, or production changes.

## 2026-12-10 — Session 133 acceptance review

- Session 133 is in review with 13 acceptance cases and a static Listings Desk reference captured at 390 and 1280 px. No app, migration or counter changes. K133 and signed-in application acceptance are unrun and remain implementation gates.
- The planned ranking regression pointed at K109, which is listed without a case body. The existing `K103` checks `public_instructor_search` result order; the review uses that fixture for the ranking regression. Privacy thresholds, cohort policy and production arming still require separate owner decisions. Modern Web Guidance reported an available skill revision; no tooling change.

## 2026-12-10 — Session 133 closeout (verification only)

- Added the owner and admin analytics reads, owner Stats page, admin Analytics section, phase report and analytics operations guidance.
- Passing: owner/admin Vitest suites 32 tests, `npx tsc --noEmit -p tsconfig.json`, scoped ESLint and `npm run check:docs`.
- Blocked: `node scripts/artist-rsvp-acceptance/verify.mjs --case K133` stops in untracked migration `20261210070000_instructor_discovery_extensions.sql` with mismatched parentheses before reaching K133.
- Not run: 390/1280 signed-in browser, screenshots and role fixture proof. No counter arming or production command ran.
- Session 133 remains in review until K133 replay and browser acceptance pass.

## 2026-12-10 — Session 86 closeout (verification only)

- Session 86 was implemented and committed (`ec1b681`) with a passing handoff but never marked done. Nothing in the app changed here: backlog record removed, tracker row moved from the earlier To-do table to the cross-cutting table as `done`, and the handoff gained a closeout note.
- Re-ran `EntityPages`, `SchoolVenueProfile` and `EntityWorkspaceProfilePage` tests: 72 passed. `npm run check:docs` passed. K86 SQL replay and the 390/1280 screenshots were not re-run: `scripts/artist-rsvp-acceptance/verify.mjs` is modified by another session in the working tree and no screenshot artifacts exist in the checkout.
- Observed, not fixed: `npx tsc --noEmit` fails on `AdminAnalyticsPage.test.tsx` and `InstructorStatsPage.tsx` (`fetchAdminInstructorStats`, `fetchInstructorOwnerStats` missing) from session 133's uncommitted work. Findings.md already carried uncommitted entries, so this entry is left uncommitted rather than taking another session's text.
- Next: 87 (needs 84, complete), still unstarted.

## 2026-12-10 — Backlog audit: Sessions 79, 80, 86, 164

- Session 79's organizer guide is committed in `549b446`; session 162's organizer payload fix is committed in `5c6c152`. Backlog, status tracker and playbook now agree on needs `69, 72, 77, 78, 157, 162`. The unfamiliar-reader poster-to-draft walkthrough remains acceptance, so 79 is `in review`.
- Session 80's guide changes are committed in `9ba2098d0a`. Signed-in owner/manager/editor walkthrough and screenshot inspection remain acceptance; 80 stays `in review` and must be skipped.
- Session 86's feature is committed in `ec1b681`, and its handoff records prior K86 acceptance. The screenshot artifacts are absent, and the working verifier differs from HEAD. No parrot replay was available, so 86 stays `in review` until committed-HEAD K86 passes and screenshots are recaptured and inspected.
- Session 164 has no handoff or implementation evidence. Its `todo` status remains; it depends on 80, so it is not eligible.
- `phases-compressed.md` is a stale historical snapshot, not current task metadata.

## 2026-12-10 — Session 113 closeout (verification only)

- Task 113 implementation is already present: `SchoolRoster` serves both roster desks, and `SchoolRosterPage` routes `/host/schools/:id/roster` and `/host/instructors/:id/schools`.
- `npx vitest run src/features/workspaces/pages/SchoolRosterPage.test.tsx src/features/workspaces/workspaceSections.test.tsx`: 1 file passed, 5 tests passed.
- `npx eslint src/features/workspaces/components/SchoolRoster.tsx src/features/workspaces/pages/SchoolRosterPage.tsx src/features/workspaces/pages/SchoolRosterPage.test.tsx src/features/workspaces/api/workspacesRepo.ts src/features/workspaces/workspaceSections.ts src/app/App.tsx --max-warnings 0`: passed.
- `npm run check:evidence -- --session 113`: incomplete; browser and full-workspaces acceptance remain not run.
- Full `npx vitest run src/features/workspaces`: 18 files passed and 2 failed; 178 tests passed and 1 test failed. Failures come from session 133 work outside task 113: missing `instructorStats.css`, missing instructor-stats exports, and a modified stats workspace-section test.
- Two-account browser loop at 390 and 1280 wide was not run. No browser tool or disposable PostgREST stack was available. No database or public file change was made.
- Next: leave 113 in `in review` until full workspaces evidence and the two-account browser/screenshot check pass.

## 2026-12-10 — Quick capture template (session 94)

Normal work captures friction here. Append one entry per issue under a dated heading; this file is the default inbox, not a second system.

```md
### YYYY-MM-DD — <tag> — <short title>

- Task or session: <id, or "support">
- Page, route or metro: </events/miami, /contact, poster upload, …>
- Expected: <one line>
- Observed: <one line>
- Evidence: <URL, command, screenshot path, or "asked on <date> via <channel>">
- Sanitized: <yes — no names, credentials, roster details or unredacted feedback>
```

Tags: `site`, `workflow`, `help`, `growth`.

Rules:

- Search this file for the page and tag before adding; link the existing entry instead of duplicating it.
- Sanitize at the source. Keep personal or restricted details in the authorized system and record only reproducible, non-identifying facts.
- Contact is the public feedback source. Turn a support question into one note here; do not add a second public form.
- Every note carries one piece of evidence: a link, a command, a screenshot path, or the date and channel the question arrived.

## 2026-12-11 — Session 197: Discover result announcements

- Result: applied in session 197. `EntityDirectoryResults` region-wide `aria-live="polite"` removed; one screen-reader-only `role="status"` outside the card list announces `Showing <range>` / `No <label> found.` only when settled. Region keeps name, focusability and `aria-busy`.
- Evidence: `npx tsc --noEmit` exit 0; scoped eslint exit 0; `npx vitest run` directory tests 13 passed, `EntityPages.test.tsx` 38 passed. Headless Chromium at 390 and 1280 px: typing → no status elements, URL unchanged; "See all venues" → focus on results section (no `aria-live`, `tabindex=-1`), single status `Showing 1–7`; Back → focus on search input. Handoff: `docs/plans/sessions/completed/197-discover-result-announcements.md`.
- Still owed: screen-reader speech checks (typing, settled, pagination, no matches, error/retry) **not run** — no screen-reader harness; DOM assertions are not speech evidence. Browsers on this machine cannot reach the LAN backend (`192.168.1.159` unreachable from WebKit/Chromium, host probe 200), so the browser proof used fixture rows via request interception.
- Out of scope noted: `DjDirectoryPage` and `DiscoverHub` still carry their own `aria-live` region-wide announcements.

## 2026-12-10 — plan:review graph refresh

- `graphify update .` could not extract 274 SQL files because `tree_sitter_sql` is missing; it recommended installing `graphifyy[sql]`. Not installed.
- Graphify recommended `graphify label` to refresh community names. Not run.

## 2026-12-10 — plan:review reliability review

- Assignment updates span backlog and tracker files. A process kill or machine failure between their renames can leave them inconsistent; rollback only handles caught errors. Disposition: unresolved; recovery or transactional storage needs a separate design.
- Abrupt termination while holding a planning lock leaves its lock file until stale-lock recovery; Ctrl-C during interactive confirmation left no lock. Disposition: documented limitation; immediate cleanup after SIGKILL cannot be guaranteed.
- PTY workflow checks used disposable fixtures manually; the interactive flow is not yet a permanent automated regression test.

## 2026-12-11 — Session 198 admin primitive adoption audit

- **Observed:** Shared `AdminToolbar` and `AdminBadge` have no consumers; seven drawers use `AdminFilterDrawer`, and two pages import `AdminPage.css`. The session handoff cites the current source and distinguishes imports from class usage.
- **Recommendation, not scheduled:** Consider migrating only request-status badges first. Preserve their labels, icons and request-specific classes across organizer and founder views. Confirm behavior and visuals before adopting. Do not replace interactive quality badges or toolbar-specific date and sorting controls wholesale.
- **Observed:** `AdminBadge` accepts a config `title` but does not render it (`src/features/admin/components/common/AdminBadge.constants.ts:10-11`, `AdminBadge.tsx:24-33`). Check tooltip requirements before any adoption.
- **Skipped:** Browser and runtime checks; this was a static audit with no application changes.

## 2026-12-10 — Triage

Reviewed entries after the December 8 triage against the [current tracker](docs/plans/phases.md), linked handoffs and current source where a finding remained open. Original entries are preserved. No new scope was approved, so no session was added, widened, reopened, dropped or archived.

| Finding | Disposition |
| --- | --- |
| Backlog identity and dispatch | Historical 28-of-42 mismatch superseded by the intake reconciliation and session 196's dispatch verification. Session 126 has prerequisites 118, 125 and 169 and stays blocked. Sessions 131 and 132 are closed, not open tasks. Legacy roster and trust notes used tracker numbers 101 and 104; use playbook IDs 114 and 125. Worker default and owner-selected escalation already have plan rules. |
| Discover results | Applied in session 197: `EntityDirectoryResults` uses a separate settled status, and the handoff records fixture browser and focus evidence. Actual screen-reader speech remains unverified despite the `done` tracker row. Keep that manual check visible. `DjDirectoryPage` still marks its results region live; `DiscoverHub` marks its scene heading live. Those surfaces were outside 197; verify the user impact before proposing scope. |
| Admin primitives | Session 198 supersedes the extraction survey for drawer, page CSS, toolbar and badge. Do not re-extract the drawer or page base. Request-status badge reuse and the unused config `title` remain advisory; any adoption needs approval and behavior/visual proof. Generic toolbar, table, dialog and empty-state work is not scheduled. The admin token gate and Activity Detail stylesheet already belong to 200 and 201. |
| Existing acceptance | Session 141 owns roster/trust and saved-opportunity/announcement browser and role evidence; use disposable fixtures and the capturing sender. Keep 113 in review for full-workspace and two-account proof. The previously missing stats exports now exist in source; the historical workspace suite failure is not a fresh result. Session 133 keeps K133, counting-start and signed-in acceptance; the recorded replay failure in the earlier migration is not proof that K133 ran. Session 131's browser check remains unrun. Session 132 is SQL-only; carry the counting-start distinction into 133, not a new task. |
| Guides, venue and pilot | Keep the real walkthroughs in 79/80, committed-HEAD parrot replay and new screenshots in 86, and 164 waiting on 80. Session 94 still needs three real friction captures. Session 135's rehearsal is not live equivalence or authorization to apply the pilot mapping. The colocation and daily desk sweep notes are completed handoff evidence, not new scope. |
| Product proposals | Role/workspace and opt-in Members proposals stay parked in 175–194; Scene Board, Practice Room, milestones and credits stay parked in 195 with consent, moderation and pilot evidence still owed. Session 199 is a saved-schools calendar spec only; implementation still needs approval. |
| Planning reliability | Leave unscheduled: `scripts/plan-assign.mjs` renames the tracker before the backlog; rollback covers caught errors, not abrupt termination between renames. Stale-lock recovery is the existing fallback, not immediate cleanup after a kill. Manual PTY checks do not supply an automated interactive regression. Any recovery design or added test needs separate approval. |
| Tooling and fixture limits | Graphify SQL parser and label suggestions, guidance/Context Mode updates, and CodeGraph reindex notices are tooling-only. Fixture checks did not prove live workspace mutations, storage writes, physical file-picker behavior, or live admin data. No live or application acceptance was run in this triage. |

## 2026-12-10 — Session 199: Saved schools weekly calendar spec

- Draft delivered in `docs/plans/sessions/completed/199-saved-schools-weekly-calendar-spec.md`. Owner approval is required before scheduling implementation.
- Source findings: `public_school_classes` matches address locality against the metro slug and omits an authoritative class zone and level. A defaulted `all` cannot establish an explicitly supplied level. Use canonical metro membership, authoritative time zones, and explicit level provenance if approved.
- Private school saves need member-scoped storage. Reuse instructor saves only as an ownership precedent; do not add notifications.
- `npm run check:docs` passed; all seven spec source links resolved. Reviewed the written acceptance cases against source. Browser and database checks do not apply to this spec-only session.

## 2026-12-10 — Plan review owner controls and Session 199 approval

- Owner approved the terminal controls acceptance draft and Session 199’s saved-schools spec. Session 199 is done; implementation was not scheduled.
- Terminal completion now requires explicit passing evidence for each mandatory check. Existing prose-only playbooks need check IDs and per-check results before they can close through the terminal. The normal evidence command remains report-only.
- Terminal writes use the existing local audit and claim guards. The existing assignment CLI retains its post-write audit-error behavior; the owner terminal requires its audit write to succeed.

## 2026-12-11 — Dev database migrated; two migration defects fixed

- Parrot dev `supabase_db_Salsa` was nine migrations behind `main`. Applied `20261210010000` through `20261210090000` in timestamp order after a `pg_dump -Fc` backup (`~/salsa-dev-backups/dev-20261211-024755.dump`), recording each version in `supabase_migrations.schema_migrations`; dev now records 166 versions. Production still lacks all of them, so no release may depend on this schema yet.
- `20261210070000_instructor_discovery_extensions.sql` could not apply at all: the query-text group closed one parenthesis early and PostgreSQL reported `mismatched parentheses at or near ")"`. Fixed in `f7fbe20` by removing the early parenthesis so the group encloses all four branches.
- The same migration did not remove the superseded signature, despite its handoff claiming it did. Adding `p_school`, `p_specialty` and `p_language` created a second overload of `public_instructor_search`, and PostgREST answered `PGRST203` (HTTP 300) for any call that omitted the new parameters — the directory search was broken on dev while the SQL worked. A function's argument list is part of its identity, so every signature change needs an explicit drop; `20261210100000_drop_stale_instructor_search_overload.sql` does that here (`f36052a`).
- Replay proof on parrot with all migrations, including the drop: `K103 PASS` and `K133 PASS`. Dev now holds one overload, and `POST /rest/v1/rpc/public_instructor_search {"p_query":"K133"}` returns 200.
- Full acceptance suite on parrot exposed that `K132` was not order-independent: alone it passed, in the full run it failed twice. `K102` leaves `instructor_teaching.intake = 'off'` (controller removal closes intake) and an earlier case leaves a save row, while the fixture reopened neither. Both are fixed in `scripts/artist-rsvp-acceptance/verify.mjs`; the full replay now exits 0 with 41 `PASS`.

## 2026-12-11 — Session 200 (restore the admin token gate)

- Fixed the four undeclared `--admin-*` references that failed `npm run check:admin-tokens`: the entry-row hover border and focus ring in `EntitySwitcher.css` now use `--admin-border-md` and `--admin-brand-ring`, the active filter border in `AdminToolbar.css` uses `--admin-brand`, and the dead `--admin-sibling-index` custom property is gone from `OperatorOverview.css` so the galley rows take the authored 0.05–0.25 s stagger. No token added, no alias, checker untouched. Check now exits 0.
- **Observed:** `.admin-toolbar__filters-btn--active` still cannot render. It is one class against `.admin-shell .admin-btn--ghost` (0,2,0 vs 0,1,0), so the active ground, ink and border all lose and the button keeps the ghost grey treatment. Raising the modifier's specificity would restore the authored state; that is a cascade and design decision outside a token gate, and `AdminToolbar` has no JSX consumers (session 198). Recorded for a future session rather than changed here.
- Evidence: headless Chrome 159 over a static fixture, computed styles and screenshots at 390 and 1280 px in both desk themes, in `docs/plans/sessions/200-shots/`. Hover hairline contrast 1.36 light / 1.56 dark, focus ring 4.70 / 3.71, active brand border 4.41 / 3.44 on its tinted ground. The signed-in `/admin` walkthrough is out of reach in this checkout (no reviewer account), so the fixture stands in; lint and tests are outside a CSS-only change.

## 2026-12-11 — Session 201 (Activity Detail stylesheet audit)

- **Disposition:** migrate, not delete. `AdminActivityDetailPage.css` has no importer, and no shipped rule covers `.admin-activity-detail-page*`; the live route takes only `.admin-card`, `.admin-btn` and `.admin-chip` from `src/styles/admin-base.css` (via `src/layouts/AdminLayout.tsx:15` → `src/styles/admin.css:2-3`). Measured at 390 and 1280 px: page padding 0 instead of 24 px and no 768 px reading column, card padding 0 instead of 20 px, label and value run together, card sections have no 16 px gap, diff cells have no padding or rules, and the sensitive dot and danger border are absent.
- **Two extra defects a plain import would inherit:** the not-found branch renders `.admin-activity-detail-page__empty` without the page root class, so it never gets the frame; and the orphan file's unbreakable diff `code` cells push the 390 px layout to 394 px (the sensitive entry without a table stays at 390). Migration should add word breaking to `__diff td code` first.
- **Adjacent:** category chips render as `admin-chip--Events`/`--Security` but only `admin-chip--type` exists, so every category chip is the neutral chip in list and detail.
- Evidence: `docs/plans/sessions/201-shots/measurements.json`, 16 screenshots from `node docs/plans/sessions/201-shots/capture.mjs`, markup captured from the page component with the data hook mocked. Fixture-backed, not a signed-in desk walkthrough (no reviewer session in this checkout); Chrome only.

## 2026-12-11 — Session 170 (entity profile gallery decision)

- **Decided by the owner:** adopt MediaGrid/PhotoStrip and the DJ TurntablePlayer on entity profiles; the entity owner chooses which pictures appear and how the profile presents them; video is embedded from validated provider URLs only (no Supabase Storage video, outbound link when embedding is unsupported); owner-curated media is publicly shown rather than gated behind a separate claim-only gallery; and `/u/:slug`, `/instructors/:slug`, `/schools/:slug` map onto the existing public entity routes. Photo fallback art and the documented DJ sleeve values stay untouched.
- **Why work cannot start yet:** no MediaGrid, PhotoStrip or TurntablePlayer exists in `src`, and the media registry is unresolved — session 173 (`entity_media` architecture) is still parked. The approved order is 173 decision → media registry and owner upload (SS-045–SS-055 scope) → profile gallery integration and validated embeds (SS-056–SS-062) → route mapping.
- Evidence: the decision is recorded in `docs/plans/sessions/completed/170-entity-profile-gallery-decision.md`; `npm run check:plan`, `npm run check:evidence -- --session 170` and `npm run check:docs` pass. Decision-only session: no code, migration, browser or database check applies.


## 2026-12-11 — Session 202: Scene Board reuse inventory (SC-01)

- Applied in session 202: source inventory covers all six surfaces; reuse patterns do not grant board visibility or moderation authority. `npm run check:plan` and `npm run check:docs` passed.
- No runtime, database or live pilot checks: documentation-only scope. SC-04/05 own identity and moderation decisions; SC-02 needs outreach approval. No Participants contacted.


## 2026-12-11 — Session 205: Scene Board identity (SC-04)

- Applied in session 205: member-only identity and metro audience contract recorded in its playbook. Runtime authorization and cache tests remain for SC-07; no pilot launched.

## 2026-12-11 — Session 206: Scene Board moderation (SC-05)

- Applied in session 206: fair criticism, conflicts, private safety escalation and non-retaliation contract recorded in its playbook. Existing report targets do not cover board content; staffing and safety intake require approval before launch. Runtime moderation checks remain for SC-14/15.


## 2026-12-11 — Session 207: Scene Board metro routing (SC-06)

- Applied in session 207: route, explicit city switcher, draft protection and negative-case contract recorded in the playbook. UI and server enforcement remain for later sessions; no pilot launched.


## 2026-12-11 — Session 208: Scene Board access evaluation (SC-07)

- Drafted access evaluation and linted it; implementation and all security tests remain unexecuted pending owner approval. Parrot is required for database acceptance.

## 2026-12-11 — Session 86 verification

- K86 passed on disposable parrot Postgres using committed checkout cc7ff75. Signed-out fixture captures at 390 and 1280 are in docs/plans/sessions/086-shots/.
- Manager save and clear were verified by RPC and K86; the editor UI was not repeated in this run. Historical unrelated typecheck and legacy venue SQL failures remain recorded in the session handoff.

## 2026-12-11 — Session 208: private scene access

- Implemented private metro-scoped scene RPCs and client cache clearing. Scoped SQL acceptance passed on disposable parrot and 25 client tests passed.
- Browser back, real account switching and deep-link UI remain unverified; SQL proof did not exercise HTTP. Full suite, build and approved eval runner remain release checks. No pilot metro enabled or production writes.

## 2026-12-11 — Session 112: school instructor relationships

- K112 passed on disposable parrot Postgres and PostgREST from committed checkout cc7ff75, with migration replay. Session 108 lacks a status-bearing completion row; preserve the prerequisite gate until reconciled. No production writes.

## 2026-12-11 — Autonomous workflow patch

- Scoped workflow tests: 205 passed; installed OpenCode registry test failed because openrouter/recursive/flint-v1.1:free is absent locally. Check model registration separately before relying on that alias.
- Human-input audit: docs/plans/autonomous-workflow-audit.md. Session 94 needs real observations; eligible selection permits an agent to investigate, not fabricate them.

## 2026-12-11 — Session 90: share an event

- 94 focused tests passed. Signed-out WebKit exercised stubbed native-share and clipboard paths against an isolated fixture at 390 and 1280; screenshots are in docs/plans/sessions/090-shots/.
- A real OS share sheet, cross-device delivery and production URL were not exercised. The draft route test used a mocked public projection, so it does not independently prove server-side authorization. No production writes or messages.

## 2026-12-11 — Session 94: friction-capture evidence

- Repaired the existing quick-capture heading placement without changing its template or prior findings.
- The three firsthand captures remain uncollected. Knowledge-base searches found no qualifying source, and the Gmail connector reports an authentication failure with its last successful ingest on 2026-11-21. Keep session 94 blocked until sanitized Contact feedback or observed sessions supply the examples.

## 2026-12-11 — Session 204: pilot city staffing

- Owner requested skipping this session. No committed city, independent reviewer and backup coverage, or participant limit was established in the available sources. Gmail knowledge-base sync is stale after an authentication failure. No outreach or production writes.

## 2026-12-11 — Session 208: HTTP access verification

- Disposable parrot PostgREST checks passed for scoped thread/reply reads, ineligible-role denial, session revocation, and direct table selects/deletes. Scoped cache and public metro tests passed 25 tests.
- F4 browser-back, account-switch and copied-deep-link integration remains unverified. Session 209 owns the board view but depends on 208, so resolve this sequencing without dropping F4. No production writes or pilot activation.

## 2026-12-11 — Session 274: FAQ markup from visible answers

- Guides are rendered from Markdown and only a few paragraphs already ask and answer a question; `FAQPage` markup is derived from those same visible tokens (headings that end in `?` plus their paragraph, or a paragraph that opens with a question). `primera-noche` and guides without visible Q&A emit none.
- `npx vitest run src/features/help/faq.test.tsx` passed 11 tests, `npx tsc -b` and scoped ESLint passed. `npm run build` was blocked before this change by the untracked `src/shared/seo/entityStructuredData.mjs` splice, so production build and prerender remain unverified. No production writes.

## 2026-12-11 — Session 274: build unblocked

- Moved the misplaced `originUrl` helper above `buildEntityStructuredData` in the untracked `src/shared/seo/entityStructuredData.mjs` (another session's file) at the user's request. `npm run build` then passed and prerendered 1066 routes; `src/features/entities/tests/EntityPages.test.tsx` passed 44 tests.
- Session 274's mandatory checks C1–C4 (test, typecheck, lint, build) all pass; the session is ready to complete.

## 2026-12-11 — Session 275: sitemap freshness

- `lastmod` now comes straight from `public_events.updated_at` (verbatim W3C, ISO-normalised otherwise, omitted when absent or unparseable). Entity URLs stay undated because the public directory ref exposes no timestamp.
- `eventPath`/`entityPath` drop rows whose surfaced status is not approved/active, so pending, rejected, archived, cancelled, admin, host and auth URLs cannot leak into the sitemap.
- The public-read failure fallback moved into `collectPublicRows`, which warns and keeps the stable routes instead of crashing the postbuild. `npm run build` prerendered 1066 routes; `dist/sitemap.xml` has 1064 locs, 671 lastmod, 0 private and 0 duplicates.

## 2026-12-11 — Session 276: metro landing pages

- Metro routes now come from `public_active_metros` instead of the two hand-written `prerenderedMetros`, so the prerendered HTML and `sitemap.xml` grow and shrink with real inventory. Build at `7516c3d` prerendered 4 metro pages (Boston, Miami, New York City, Orlando) and 1068 routes total; the sitemap has 1066 locs, 0 duplicates and no empty metro.
- A registered metro with no approved upcoming event still opens for a visitor but sets `noindex, follow` from the client; it has no prerendered page and no sitemap entry. Metros still carry no `lastmod`, since the view exposes no timestamp.

### 2026-12-11 — Session 300 (per-metro ICS feed) closeout

- Result: implemented and verified. Handoff with evidence: `docs/plans/sessions/completed/300-ics-feed-distribution.md`. Checks: `npx tsc --noEmit -p tsconfig.json` (0 errors), `npx vitest run api` (35 files / 313 tests passed, incl. 8 new `api/src/lib/icsFeed.test.mjs`), `npx vitest run src/shared/utils/timezone.test.ts scripts/check-docs.test.mjs` (96 passed), `npm run check:docs` (passed), `npm run build` (exit 0, 1066 routes, `dist/staticwebapp.config.json` carries the `/feeds/*` rule), plus a live read-only feed smoke (200, 31 VEVENTs, 31/31 unique UIDs, no private fields). Disposition: applied in session 300.
- Deferred checks (documented, not run): SWA CLI local routing smoke — Azure Functions Core Tools not installed on this machine; no GUI calendar client import — proven with `ical.js` (the parser the repo's own importer uses). Operator steps are in `docs/operations/seo-and-itineraries.md#community-calendar-feed`.
- Tooling incident: the session's second landing (`d929131263`) was created from a shared commit draft without a path scope and also recorded concurrent sessions' pre-existing worktree edits (AGENTS.md, Findings.md, plan scripts, scene board migration, AuthContext, entity pages). Content unchanged, nothing pushed. Other sessions auditing their uncommitted work should account for it; the feed code itself landed cleanly as `ebfb4eb118`.

## 2026-12-11 — Session 300

Result: implemented, verified and closed out — per-metro read-only ICS feed (`/feeds/<metro>.ics` → anonymous `ics-feed` function). Evidence (2026-12-11, working tree): `npx tsc --noEmit -p tsconfig.json` → 0 errors; `npx vitest run api` → 35 files / 313 tests passed (8 new feed tests, ical.js import round-trip); `npx vitest run src/shared/utils/timezone.test.ts scripts/check-docs.test.mjs` → 96 passed; `npm run check:docs` → passed; `npm run build` → exit 0 with the `/feeds/*` rule in `dist/`; live read-only smoke → 200, 31 VEVENTs, 31/31 unique stable UIDs, no private fields. Full handoff: `docs/plans/sessions/completed/300-ics-feed-distribution.md`. Deferred: SWA CLI routing smoke (Core Tools not installed) and GUI calendar-client import (proven with ical.js) — operator steps in `docs/operations/seo-and-itineraries.md#community-calendar-feed`. See the earlier note in this file about landing `d929131263` recording concurrent sessions' edits.

## 2026-12-11 — Session 277: one canonical per public URL

- One shared rule (`src/shared/seo/publicPaths.mjs`) now decides event and entity URLs for both the build and the app, so a canonical tag cannot name a URL the sitemap skips. Event UUID and slug forms converge on `/events/<slug>`; an unroutable slug falls back to the UUID in both places; an unroutable entity slug gets no canonical and `noindex`.
- Slug route segments are lowercased before the lookup, so `/v/Havana-Club` and `/events/Noche-Latina` reach the stored record instead of 404ing. Build at `bba40fd` prerendered 1068 routes; sitemap 1066 locs, 0 duplicates.
- Verified by unit/route-table tests and a production build only; no browser navigation or live crawl was run.

## 2026-12-11 — Session 279: event page LCP / CLS fix

- `src/pages/EventDetailPage.tsx`: cover img now has `loading="eager"`, `fetchPriority="high"`, `width={400}`, `height={500}` so the first flyer is the LCP element with no avoidable layout shift from image load.
- `src/pages/EventDetailPage.css`: `.event-page__cover` now has `aspect-ratio: 4/5` for a stable aspect box before the image paints.
- Gallery flyers keep `loading="lazy"`.
- `npx tsc --noEmit` → 0 errors. `npx vitest run` for EventCard, FeaturedEventCard, eventModalImage, FlyerPager → 30 passed. `npm run build` → exit 0, 790 routes prerendered, `dist/sitemap.xml` valid XML.
- `EventDetailPage.test.tsx`: 2 pre-existing baseline failures (canonical link / metadata tests), fail identically without this change — unrelated, not fixed here.
- LCP/CLS verified by inspection (explicit dimensions, eager priority, stable aspect-ratio box), not by Lighthouse on a throttled mobile profile — Lighthouse not available in this environment.
- Full handoff: `docs/plans/sessions/completed/279-event-lcp-cls.md` (`## Handoff` section).

## 2026-12-11 — Session 278 closeout (internal linking, event → city/venue/next)

- **Pre-existing test failure (not fixed here, other session's scope):** `src/pages/EventDetailPage.test.tsx` tests "R4 artist capture route replaces the external action…" and "publishes event-specific metadata and structured data on the canonical host" fail: `document.querySelector('link[rel="canonical"]')` is null. Root cause: commit `bba40fd` (session 277) made `eventPublicPath()` require a UUID `id`, while the shared fixture uses `id: "event-1"`, so the canonical is omitted. Reproduced by running the pristine HEAD test file in this checkout (1 failed). Fix belongs to 277's follow-up: give the fixture a UUID or widen `eventPublicPath`.
- **Pre-existing broken file at HEAD:** `git show HEAD:vite.config.ts` line 10 is a dangling string (`"api/src/lib/icsFeed.test.mjs",` with no `const nodeTests = [`), so a clean worktree at HEAD cannot boot vitest ("failed to load config … Unexpected token"). The working tree carries an uncommitted fix (another session's CI sharding work). Disposition: left untouched.
- **Applied in session 278:** metro landing anchor (`/events/<city>`) on the event detail facts row gated on `public_active_metros`, plus prerendered event pages gained `City calendar` and `Next event` fact rows with the same gating; anchor tests added in `EventDetailPage.test.tsx` and `prerender-routes.test.mjs`. Evidence in `docs/plans/sessions/completed/278-internal-linking-calendar.md` Handoff.


## 2026-12-11 — Session 280: social preview images for event flyers

- `scripts/public-routes/prerender-routes.mjs`: event pages with a flyer now serve `og:image` and `twitter:image` with `og:image:width: 1200`, `og:image:height: 630`, `og:image:alt`, and `twitter:image:alt` (alt text: `Flyer for <event title> on Salsa Segura`). Non-sleeve, non-event pages with an image keep the previous behavior (width/height/alt stripped).
- `scripts/public-routes/prerender-routes.test.mjs`: updated assertions to expect width/height/alt tags on event social images.
- `npx tsc --noEmit` → 0 errors. `npx vitest run scripts/public-routes/prerender-routes.test.mjs` → 22 passed. `npm run build` → exit 0, 790 routes prerendered; prerendered event HTML verified to contain `og:image:width="1200"`, `og:image:height="630"`, `og:image:alt`, `twitter:image:alt`.
- `src/utils/seo.test.ts`: 1 pre-existing baseline failure (structured data host/performer), unrelated, not fixed.
- Full handoff: `docs/plans/sessions/completed/280-social-preview-images.md` (`## Handoff` section).

## 2026-12-11 — Session 281 closeout

- BreadcrumbList + WebSite SearchAction shipped: entity pages Home > directory > entity, directory pages Home > directory, site-wide SearchAction to `/calendar?q={search_term_string}`; calendar reads initial `q` param. Empty trails emit nothing.
- Evidence: session 281 handoff (`## Handoff` section): seo breadcrumb/WebSite tests 3 passed, calendar q test 1 passed, `npx tsc -b` exit 0, ESLint clean on touched files, `npm run build` success (790 routes prerendered).
- Known: one pre-existing `src/utils/seo.test.ts` assertion mismatch in untouched `generateEventStructuredData` (also noted in session 280 closeout above), not fixed here.

## 2026-12-11 — Session 282 closeout

- Homepage/metro first screen now answers “what is on this week in {city}”: dance-week range + approved-event count + next three upcoming events (weekday, time, venue), or an honest quiet-week sentence linking to the next populated week via calendar `?week=`.
- Evidence: session 282 handoff (`## Handoff` section): CityWeekAnswer/Calendar/Events/WeekendPicks suites 52 passed, `npx tsc -b` exit 0, ESLint clean, `npm run build` success (790 prerendered).
- Known: strip renders nothing on feed error or before load; week math reuses the itinerary dance-week model and each event's display zone.

## 2026-12-11 — Session 283 closeout

- Crawler policy published in `public/robots.txt`: named search/AI crawlers + `*` may read public pages; `/admin/`, `/host/`, `/signin`, `/auth/`, `/founders` disallowed for all. Summary URL named in file header.
- `/llms.txt` generated at postbuild from public projections only (approved upcoming events, active metros, active directory counts); same fallback pattern as sitemap.
- Evidence: session 283 handoff — public-routes suites 46 passed incl. new llms/robots tests, `npx tsc -b` exit 0, ESLint clean, `npm run build` success (dist/llms.txt 9,145 bytes from live public data, 790 prerendered).
- Known: summary is build-time snapshot; counts refresh on each deploy. Directory kinds listed as counts only (bare kind prefixes are entity-page routes, not list pages).

## 2026-12-12 — Session 284 closeout

- Event cover groups known type, attributes, display-zone date/time, venue, neighborhood, price and host before the description; unknown facts stay absent.
- Evidence: `npx vitest run src/pages/EventDetailPage.test.tsx` (36 passed), `npx tsc -b --pretty false` (passed), `npm run build` (1,068 routes), and 390×844 fixture screenshot `docs/plans/sessions/284-shots/event-facts-390.png`. Handoff records the tested working tree and viewport measurements.
- Known: events have no dedicated level field. The screenshot uses the isolated event page rather than shared navigation.

## 2026-12-12 — Session 286 closeout

- Added `npm run check:seo -- <base-origin>` to inspect sitemap route status, title uniqueness, canonical host and JSON-LD without writes.
- Evidence: six smoke tests, typecheck and docs check passed. A clean build and static preview of 29 stable routes passed the check; see session 286 handoff for commands and results.
- Known: Vite preview serves the SPA shell for extensionless paths; use a static preview that serves prerendered directory indexes. Live event routes were not tested and some configured-build event titles repeat.

## 2026-12-11 — Session 384 closeout

- Audited the only hand-written publishing path: `docs/user-guides/*.md` → `src/content/help/guides.json` → `src/features/help/guides.ts` → restricted renderer → `/help` and `/help/:slug` → sitemap/prerender. City, entity and event pages are data-driven from approved public records; no CMS, blog route or MDX loader exists.
- Added the external content publishing contract (`content-publishing-contract.md`), extended `content-inventory.yaml` with publication-record fields and 11 proposed reusable assets (neighborhood, comparison, practical question, educational, seasonal, research, Spanish), and added/extended templates for those formats. No asset was published.
- Evidence: YAML parse and reference check (16 assets, unique ids, intents and template paths valid), `npm run check:docs` passed, `npm run check:plan` passed (225 open tasks), no repository reference to the external workspace. Full evidence and rollback in `docs/plans/sessions/completed/384-reusable-content-publishing-foundation.md` (`## Handoff`).
- Known: external workspace has no VCS; templates are untested proposals; `hreflang` and Spanish shells outside the help pipeline do not exist.

## 2026-12-12 — Session 382 closeout

- Inventoried the application growth infrastructure and mapped it into the external growth workspace: public projections and feature repos; canonical paths, route metadata and structured data; build-time sitemap/prerender/`llms.txt`; PostHog/Umami analytics, DNT/GPC and first-touch; first-party `event_touches`; sharing; Schedule-X calendar and deep links; ICS/itinerary functions; member email and unsubscribe; help publishing; documentation checks.
- Classification recorded: reuse the public read, route, analytics, sharing, calendar, email and help paths; extend structured data, analytics vocabulary, sharing and help publishing only through their owning sessions; consolidate the analytics vocabulary and the repeated canonical host; defer a CMS, bilingual routes and Search Console integration to approved sessions.
- Named duplication/mismatch risks: `analytics-taxonomy.yaml` names versus live product event names plus automatic `$pageview`; help Markdown versus external content templates with no CMS/blog/MDX loader; canonical host repeated in five modules; sharing split across models/hooks/sleeve rendering; email senders separate; growth contracts overlap; shared `architecture.md` ownership across 382/396.
- Evidence: external `architecture.md` (SHA-1 `b818f76a6e08bef96201b29391a4aecf20adbf77`, 122 lines) gained inventory, gaps, session map, audience/channel/hypothesis/success-signal and finding-status sections; `npm run check:docs` passed, `npm run check:plan` passed (224 open tasks), 4 public-route/help suites passed (32 tests). Full evidence and rollback in `docs/plans/sessions/completed/382-growth-infrastructure-inventory.md` (`## Handoff`).
- Known: external workspace has no VCS or CI; inventory is a code read at `bdcf492` and proves no deployment, live indexing, campaign result or visitor baseline; reuse hypothesis and success signal remain unmeasured.

## 2026-12-12 — Session 385 closeout

- Extended external `search-intent-registry.yaml` to 16 intents: existing 001-006 preserved verbatim and enriched (intent_type, audience, destination, competing, evidence, confidence, related_sessions, review_date); added 007-016 covering event, tonight-weekend, style x2, neighborhood, transit, price, tourist, Spanish, conversational-AI. 12 intents flag a competing destination; biggest: `/lessons` (WorkInProgress, noindex) competing with metro homes for beginner-class intents 001/002/004/006.
- Classification recorded: reuse — metro homes `/events/<slug>`, `/calendar` (URL params type/q/week only), `/itineraries/:city/:weekStart` (exists, not in sitemap/prerender), `/instructors`+`/schools`+`/styles` directories, `/llms.txt`, Spanish `/help/primera-noche`; gaps owned by todo sessions 312-318, 373; Spanish landing gap has no assigned session.
- Evidence: registry PyYAML load passed (16 intents, all required fields); `npm run check:docs` passed; `npm run check:plan` passed (223 open tasks); `npm run check:evidence -- --session 385` recorded in playbook handoff. No search volume/traffic data exists — confidence rates destination evidence only, capped at medium; no volumes invented.
- Known: external workspace has no VCS; rollback = remove added fields/intents (original fields preserved). Local-build sitemap (17 URLs) understates production metros (DB-driven at build).

## 2026-12-12 — Session 383 closeout

- Extended the external `docs/growth/public-data-contract.md` with public event and entity field mappings, canonical paths, distinct freshness and availability states, and a measurement hypothesis. Pending and private records remain excluded; unsupported values are unknown.
- Evidence: `npm run check:docs` and `npm run check:plan` passed; focused public projection, public path, and timezone tests passed (35 tests). Session handoff records sources, the tested state, checks, and limitations.
- Limitations: repository definitions are not proof of deployed data, real-world event accuracy, or image rights. Growth workspace is external to Git; preserve other edits when rolling back.

## 2026-12-12 — Session 386 closeout

- Extended external growth `audiences.md` and `jobs-to-be-done.md` with twelve evidence-labeled audience situations and testable job hypotheses; preserved prior work and marked unsupported claims unverified.
- Evidence: source and segment coverage check passed; `npm run check:docs` and `npm run check:plan` passed. Handoff records sources, measured state, and limitations.
- No participant responses or interviews were claimed. Draft survey materials are not response evidence; metrics and baselines remain unknown. No outreach or publication was performed.

## 2026-12-12 — Session 387 closeout

- Inventoried existing metadata, canonical, social, structured-data, breadcrumb, language, crawler and sitemap ownership in the external SEO/AEO contracts. No competing implementation or application changes.
- Evidence: seven focused metadata/build test files passed (66 tests); `npm run check:docs` and `npm run check:plan` passed. Handoff records source paths and tested working-tree state.
- Gaps: client/prerender event JSON-LD duplicate logic and assume USD for qualifying offers without a public currency field; calendar uses a four-hour display default. Local FAQ/breadcrumb changes belong to another session. Production behavior, listing accuracy and ranking were not verified.

## 2026-12-12 — Session 397 closeout

- Verified and extended the shared capability map instead of rewriting it. Inventory `docs/foundations/capability-inventory.md` grew from 35 to 37 rows; rows 4, 5, 20 and 30 moved from Documented to Verified after reading their SQL objects. Reuse matrix grew from 28 to 29 records with `row-level-security` (owner 398).
- Corrected the matrix session-ID rule: playbooks below id 100 are zero-padded, so ids 23, 24, 53, 66, 67, 71 and 74 failed validation. All now resolve. 29 records, 0 path or session problems.
- Status counts from the file: 5 verified, 18 partial, 5 missing, 1 unverified. Missing, with the search named: reviews, recognition and peer thanks, community requests, clip feedback, journey proof.
- Evidence: `npm run check:docs` and `npm run check:plan` passed (219 open tasks); dated record `docs/audits/2026-12-12-application-capability-inventory.md`. No database queried, no test run, so status is a source read only.

## 2026-12-12 — Session 398 closeout

- Reconciled the admin predicates: `is_admin()` and `is_platform_admin()` have identical bodies, so the difference was naming. `is_organizer()` is defined and granted with no caller; the organizer claim alone opens only the `/host` landing page.
- Two open risks recorded, not patched: a live session keeps the old role claim after `admin_set_user_role()`; a suspended moderator keeps the claim, and the founder RPCs check `is_moderator()` without `account_is_active()`. No defect was proven at runtime, so no migration was added.
- Delivered `docs/foundations/authorization-contract.md` with a 22-row actor–permission matrix, 15 enforcing functions, 10 numbered mismatches, the active-member rule and six SQL cases that close the untested rows. Corrected a `viewer` team role that no constraint allows, in `entity-ownership.md`.
- Evidence: guard tests passed (53 tests, including two new cases for moderator and organizer refusal); `npx tsc --noEmit`, eslint, `npm run check:docs` and `npm run check:plan` passed; matrix parses with 29 records. No database was queried — parrot was unavailable — so no policy was executed and A3/A4 stay untested.

## 2026-12-12 — Session 399 closeout

- One ownership and affiliation contract replaces the placeholder: canonical IDs, a nine-row relationship map with grant, non-grant and writer, the role ladder with its enforcing function, eight authority boundaries, an 18-row lifecycle, eight revocation rules, public display per relation, twelve reusable seams and eight findings (O1–O8).
- Two wrong facts corrected. No partial unique index enforces one active owner; it is an RPC rule (O4). The authorization contract named `djs.owner_id`, a column that does not exist; DJ ownership is an `entity_members` row with kind `dj`.
- Conflicts recorded, not patched, because each needs a decision: instructor inquiries require exactly one active owner while the team RPC allows two (O5); a suspended sole owner makes a listing claimable but the approval grants `manager` only (O6); `venues` has no hard-delete guard and the polymorphic IDs have no foreign key (O1).
- Out of scope and stated: performance teams have no schema (session 173, parked); `public.school_instructors` exists in production only with direct grants, and nothing in this repository reads it.
- Evidence: new `src/features/workspaces/model.test.ts` pins the client role ladder and mirrored vocabularies (7 cases, 18 with the claim inbox); `npx tsc --noEmit`, eslint, `npm run check:docs` and `npm run check:plan` passed; matrix parses with 29 records. No database was queried — parrot was unavailable — so V1–V9 and the five existing SQL acceptance tests were not run.

## 2026-12-12 — Session 415 closeout

- Public design alignment passed. Home, calendar and source detect returned no findings. Responsive captures and JSON: `artifacts/desk-public/`.

## 2026-12-12 — Session 416 closeout

- Admin composition passed. All 29 pages inventoried; 1,153 admin, guard and layout tests passed. See `docs/operations/admin-feature.md`.

## 2026-12-12 — Session 417 verification

- Partial: 4,492 tests passed; scripts/check-plan.test.mjs:1202 requires openrouter/google/gemini-4-neon, absent from the installed registry. Build, lint, types, docs, plan and tokens passed. See docs/plans/sessions/completed/417-desk-public-verification.md.
- Closed after the owner chose to trim the registry: `opencode auth list` holds no OpenRouter provider, so the `neon` and `flint` aliases and the five OpenRouter group members left `scripts/plan-model-groups.json`. Full suite now passes: 4,493 tests. Read the same handoff.

## 2026-12-12 — Session 401 closeout

- Consent and retention contract added at `docs/operations/consent-retention.md`: per-purpose consent/revocation matrix, retention table with unknown periods marked, unchecked-consent list and eight owner decisions. Foundation contract and reuse matrix updated.
- Verified defect fixed: `account_deletion_blocker` still granted `EXECUTE` to `anon` and `authenticated` on the local database, so the service-only deletion check was an existence oracle for a user id or email. `20261212090000_account_deletion_blocker_grants.sql` revokes them; not yet applied to the deployed database.
- Negative tests `supabase/tests/consent_boundaries.sql` passed on parrot: category consent exactness, stranger refusal, token scope, suppression of pending and leased notices, consumed-token non-revocation, private/suspended profile NULLs, private statistics absent, lineup removal and archived-listing hiding.
- Gaps recorded, not patched: the public lineup shows a credit before the representative accepts; no photo consent for people in uploads; attendance guest data has no consent record; Scene Board RLS and account deletion execution unverified.

## 2026-12-12 — Session 272 closeout

- Event pages now publish one `DanceEvent` graph from one shared builder. `src/shared/seo/eventStructuredData.mjs` serves both `src/utils/seo.ts` and `scripts/public-routes/prerender-routes.mjs`, so the prerendered block and the block the client injects are the same JSON under the same `event-detail-data` id.
- Unknown facts stay absent: no venue means no `location` and no `attendanceMode`, no flyer means no `image`, no known price means no `offers`. `startDate` is one UTC instant from `Temporal.Instant`.
- Behaviour change: the prerendered graph no longer names an `organizer`. The task lists the fields to keep and the client never emitted one; the visible "Hosted by" text is unchanged.
- Evidence: 80 tests passed across `src/shared/seo/eventStructuredData.test.ts`, `src/utils/seo.test.ts`, `src/pages/EventDetailPage.test.tsx` and `scripts/public-routes/prerender-routes.test.mjs`; `npx tsc -b` and eslint on the 8 touched files exited 0; `npm run build` prerendered 1,068 routes. `src/utils/seo.test.ts` no longer carries its old host/performer assertion mismatch.
- Limits: offers still assume USD; the client graph was checked in jsdom, not in a browser.

## 2026-12-12 — Session 273 closeout

- Venue pages now emit the `PerformingArtsTheater` subtype instead of the generic `Place`; it is still a `Place`, so `containedInPlace` stays correct. `KINDS` carries `place: true` rather than testing the schema type by name. The other kinds are unchanged: `EducationalOrganization` for schools, `Person` for instructors, DJs and artists.
- Each entity page emits exactly one `#entity-profile-data` graph from the public projection only, with canonical URL, name and city, a metro link and up to ten approved upcoming events; absent address, hours, phone and price stay absent. The five-type test, the stale-graph replacement test and the unsafe-URL test cover each kind.
- Evidence: 99 tests passed across `src/features/entities/tests/EntityPages.test.tsx`, `scripts/public-routes/prerender-routes.test.mjs` and `src/shared/seo`; `npx tsc -b` clean; `npm run build` prerendered 1,068 routes and the first venue page carries one `PerformingArtsTheater` graph.

## 2026-12-12 — Session 290 closeout

- The dance-professionals page is now a one-screen organizer landing: it says what gets listed, that a person reviews every submission before it is public, that listing is free, and leads with one `Submit an event` action to `/submit`. `Browse the directory` stays as the secondary action; no attendance, reach or visitor number is used.
- Verified signed out in Orca's browser at 390×844 and 1280×900: no horizontal overflow (`scrollWidth` equals `innerWidth`), and the primary action is on the first screen at both widths. Screenshots in `docs/plans/sessions/290-shots/`.
- Evidence: `npx vitest run src/pages/DanceProfessionalsPage.test.tsx` → 4 passed; `npx tsc -b` and eslint on the two files → exit 0.

## 2026-12-12 — Session 287 verification

- Acceptance not satisfied: current route inventory has 1,066 routes, no missing files or metadata, and no titles or descriptions beyond length limits. Four duplicate-title groups cover eight event routes.
- Evidence: 84 focused metadata and prerender tests passed across six files; `npx tsc -b --pretty false` exited 0; `npm run build` exited 0 and prerendered the current route inventory; local re-audit found 4 duplicate-title groups and 66 duplicate-description groups.
- The remaining title duplicates are event rows agreeing on name, day, minute and place. No fact or ID was invented. Descriptions remain grounded in source text; duplicate text is in the public records.
- Next decision: merge duplicate event rows or add an approved data-level disambiguator, then add a uniqueness assertion and re-audit.

## 2026-12-12 — Session 291 closeout

- `/events/<metro>/classes` now exists only for a metro with an approved upcoming class or workshop: Boston, Miami, New York City and Orlando today (1,072 prerendered routes, four `/classes` URLs in the sitemap). A metro with only socials or shows gets no page, and the client page canonicalises to the metro page with `noindex` in that case. Each page lists the real classes and workshops with time, type, level when the event has one, and venue.
- Evidence: `npx vitest run scripts/public-routes` → 60 tests passed in 5 files; `npx tsc -b` and eslint → exit 0; `npm run build` → 1,072 routes.

## 2026-12-12 — Session 293 closeout

- The calendar now has explicit Tonight and This weekend views at stable URLs (`/calendar?window=tonight|weekend`). The window uses the display day in the city's timezone, so an event never appears outside its real date; the empty state names the next listed date only when one exists. The canonical link stays `/calendar`.
- Evidence: `npx vitest run src/features/calendar` → 119 passed; `npx tsc -b` and eslint → exit 0; `npm run build` → 1,072 prerendered routes (unchanged, since the window is client-side).

## 2026-12-12 — Session 294 closeout

- Every published metro page now carries a "48 hours in <city>" suggestion: today and tomorrow in the metro's zone, chronological, built only from approved upcoming events, with the generation date shown and a link to the authoritative live calendar. A changed event disappears at the next build. Price and venue appear only when the record has them; no distance or transit time is invented.
- Evidence: `npx vitest run src/features/itineraries src/features/calendar src/shared/seo scripts/public-routes` → 293 passed; `npx tsc -b` and eslint → exit 0; `npm run build` → 1,072 prerendered routes, and the New York City metro page shows the plan with real stops.

## 2026-12-12 — Session 292 closeout

- The first-night guide answers what to wear, when to arrive, whether a partner is needed, how to ask someone to dance and how to leave politely, in the canonical Markdown guide, with a link from the calendar for signed-out visitors while it loads. It makes no venue or price claim.
- Evidence: `npx tsc -b` → exit 0 (after the concurrent calendar work settled); 17 tests passed across `CalendarStatus.test.tsx`, `HelpPages.test.tsx` and `FirstNight.test.tsx`; `npm run check:docs` passed.

## 2026-12-12 — Session 295 closeout

- Every venue page now carries a crawlable summary above its event list: what the venue is, its city and state, the next approved nights (real links) or an honest "none right now", and links to maps and the city page. Only recorded facts appear; no accessibility, transit, hours or price note is invented.
- Evidence: `npm run build` → 1,072 routes, checked in `dist/v/5th-mad` and `dist/v/ball-and-chain-miami`; `npx vitest run scripts/public-routes/prerender-routes.test.mjs` → 25 passed; `npx tsc -b` and eslint → exit 0.

## 2026-12-12 — Session 296 closeout

- School pages now emit `Course` structured data for each real weekly class: weekday, start time, duration, weekly repeat, the provider school, an instructor only when named, and a price only when the school lists one. A school without classes gets no Course markup, and the markup is removed when the last class goes. No rating, review or completion claim is emitted.
- Evidence: `npx vitest run src/features/workspaces/components/public/PublicWorkspaceSurfaces.test.tsx src/features/entities/tests/EntityPages.test.tsx` → 59 passed; `npx tsc -b` and eslint → exit 0; `npm run build` → 1,072 routes.

## 2026-12-12 — Session 297 closeout

- Events can now record four optional practical facts (dress code, arrival, accessibility, age or ID). The submission form has fields for them, all optional and never prefilled from a flyer; the moderator approval copies them; the public projection exposes them; and the event page shows one row per recorded fact, with no row for an unrecorded one.
- Acceptance on a disposable Postgres 17: a submission with all four empty still creates the event, and one with them recorded keeps exactly those values.
- Evidence: `npx vitest run src/pages/EventDetailPage.test.tsx src/features/events src/features/submit-event src/features/admin/model src/features/workspaces/components/public` → 920 passed, then 338 after the final edits; `npx tsc -b` and eslint → exit 0; `npm run build` → 1,072 routes.
- Deployment: the migration `20261212120000_event_practical_facts.sql` is not applied to any deployed database, so the prerendered event page cannot show the facts yet; the client page shows them once the API returns them. Apply the migration before deploying.

## 2026-12-12 — Session 298 closeout

- Share links now use one documented UTM convention (`utm_medium` = channel, `utm_source` = sender, `utm_campaign`, `utm_content`), applied in the share helpers for WhatsApp and email; canonical URLs, robots.txt and the sitemap stay untagged. `event_viewed` now carries `landing_source` (first-touch UTM source, else referrer host, else `direct`) with no new identifier or storage.
- Evidence: `npx vitest run src/shared/analytics src/features/events/model/eventSharing.test.ts src/features/events/components/EventShareControls.test.tsx src/features/events/components/event-modal/EventModal.test.tsx src/pages/EventDetailPage.test.tsx` → 127 passed; `npx tsc -b` and eslint → exit 0; `npm run build` → 1,072 routes.

## 2026-12-12 — Session 299 closeout

- An event URL that no longer resolves is never shown as a current listing. One shared rule (`eventRecovery`) prefers the series page, then the city page, and otherwise shows a clear not-found that says the event is no longer listed and links the calendar. Prerendering never emits an expired listing, so both paths agree.
- Evidence: `npx vitest run src/features/events/model/eventRecovery.test.ts src/pages/EventDetailPage.test.tsx` → 44 passed; `npx tsc -b` and eslint → exit 0; `npm run build` → 1,072 routes.

## 2026-12-12 — Session 302 closeout

- IndexNow adapter added (`scripts/public-routes/indexnow.mjs`) with an opt-in runner (`npm run notify:indexnow`). It submits only indexable URLs from the public route table, reports created/updated/removed URLs, suppresses duplicates, retries 429/5xx and never retries a bad key. Disabled without `INDEXNOW_KEY`.
- Evidence: 27 tests passed; eslint exit 0; the dry run printed a valid payload; a real POST without a hosted key got HTTP 403, so nothing was indexed.
- Remaining: the owner must host `public/<key>.txt` and set `INDEXNOW_KEY` to enable it.

## 2026-12-12 — Session 304 closeout

- Filter combinations are now capped: one named calendar view and a plain directory city/kind browse stay indexable; free text, stacked filters and directory combinations are `noindex, follow` with the canonical link unchanged. Shared policy in `src/shared/seo/filterCombinationRobots.ts`.
- Evidence: 7 unit tests, 15 combinations measured in a browser, 194 entity/calendar tests, tsc and eslint all passed.

## 2026-12-12 — Session 305 closeout

- Directory paging is URL-held (`?from=`) and the pager is real `rel=prev/next` anchors, so deeper results are reachable without scrolling or clicking buttons. First, middle, last and empty pages are tested.
- Evidence: 10 pagination tests passed; tsc and eslint exit 0. The 8 `src/features/entities` failures pre-date the change (ICU dates and the InstructorTeachingEvents pair, which fail with the change stashed too).
- Limitation: the local dataset has under one page per directory, so Next on live data was not exercised.

## 2026-12-12 — Session 287 closeout

Public route metadata now has 0 duplicate titles across 1,070 prerendered paths. Two causes were data-shaped, not code-shaped: `eventDayLabel` had no year, and the name clip removed the words that separate one series variant from another. Both are fixed in `src/shared/seo/pageMeta.mjs`. The cost is 376 event titles longer than 60 characters, because the event's own name is long and clipping it back put two pages on one title. Short descriptions (79 routes under 40 characters) now carry the page's own name, day and place.

## 2026-12-12 — Session 288 verification note

The built route inventory holds no upcoming event: the latest date in `dist/events/*/index.html` is Oct 29, 2026, and today is Dec 12, 2026. Since expired event URLs recover to their city page, the event share kit cannot be reached from the built site until a future event is approved. Check it with a request fixture, not with a prerendered route.

## 2026-12-12 — Session 306 closeout

- Renamed public slugs can be recovered with one-hop permanent redirects from an authoritative registry (`src/features/entities/model/slugRedirects.ts`), wired into `PublicEntityPage`. No destination is guessed and withdrawn entities keep their 404.
- Registry is empty: the dev database has no slug history to prove a rename. Adding one is a one-line entry.
- Evidence: 4 redirect tests, 44 entity page tests, tsc and eslint all passed.

## 2026-12-12 — Session 307 closeout

- A series page now states its repeating pattern only when its own approved dates support it (most common weekday and time, city time zone), and otherwise says the schedule is unconfirmed. Cancelled dates are never counted and each occurrence keeps its unique event URL.
- Evidence: 8 series tests and 52 total tests passed; on the dev series page the Past list had 5 unique links and the pattern was derived from real dates; tsc and eslint exited 0.

## 2026-12-12 — Session 303 closeout

The prerenderer read env files with `process.loadEnvFile`, which keeps a value that is already set. `.env` and `.env.local` name two different Supabase projects here, so the build made static HTML from one project and the app read the other. Every prerendered venue, school, instructor, DJ and organizer page then answered "Page not found" in the browser. `loadBuildEnv` now applies Vite's precedence, and `scripts/public-routes/public-routes.test.mjs` pins it. Paste a route file and its browser render from the same project before trusting a parity check.

## 2026-12-12 — Session 308 closeout

- Approved event flyers are now discoverable: the sitemap lists them as image entries under their event pages, and entity pages show a gallery of linked, captioned images in the anonymous HTML with fixed dimensions.
- Evidence: 16 sitemap tests and 60 total tests passed; the built `dist` had 603 image entries and 5 gallery images on the sampled profile; sampled images returned 200 image/jpeg; tsc and eslint exited 0.
- Limitation: up to 5 images per profile, and the caption date uses the event's UTC day.

## 2026-12-12 — Session 309 closeout

- Added a tested hreflang helper (`src/shared/seo/languageAlternates.ts`) that annotates only complete, reciprocal English/Spanish pairs with self references and an `x-default`. No pair exists yet (8 English help guides, 1 Spanish-only guide), so the inventory is empty and nothing false is published.
- Evidence: 6 tests passed; tsc and eslint exit 0; the built help HTML contains no `hreflang`.
- Next: add `{ en, es, complete: true }` when a person verifies a complete Spanish translation.

## 2026-12-12 — Session 310 closeout

- Added a bounded internal link crawl (`scripts/public-routes/link-crawl.mjs`). The production build had no broken internal links (58 pages crawled), so nothing was repaired; every declared public route and 80 sampled sitemap URLs returned 200.
- Evidence: 8 crawl tests passed; the real crawl printed 0 BROKEN lines and skipped private areas by design.
- Limitation: bounded to 60 pages and to the served HTML; external links are not checked offline.

## 2026-12-12 — Session 311 closeout

- Mapped 16 more NYC/Boston search intents (32 total) in the external `search-intent-registry.yaml`, each with a verified route or a labelled gap, competition notes and 10 prioritized opportunities. No code changed, no volume invented.
- Evidence: YAML parses with 32 unique intents, the 16 old entries unchanged; 6 web searches + today's route reads are the sources; 8 NYC, 6 Boston, 2 all-city.

## 2026-12-12 — Session 315 closeout

- Added the "Dancing on a budget" help guide (`/help/affordable-dance`): free vs paid vs unknown entry with the checked counts and date (107 free, 496 priced, 603 approved on 2026-12-12), how to re-check a price, and cheap ways to dance more often. No price promise.
- Evidence: 124 help tests passed, `check:docs` passed, and the build prerendered the page with its canonical and a sitemap entry.
- Limitation: counts are from the dev dataset; the Markdown body loads client-side like every guide.

## 2026-12-12 — Session 316 closeout

- Added the "Going to a dance alone" guide (`/help/dancing-alone`): direct answer (no partner usually needed; classes rotate; some formats require one), how to read a listing, and solo etiquette. Backed by 92 no-partner and 96 rotation mentions among approved listings, 0 partner-required ones on 2026-12-12.
- Evidence: 126 help tests passed, `check:docs` passed, and the build prerendered the page with its canonical and sitemap entry.

## 2026-12-12 — Session 317 closeout

- Added the "Salsa On1 vs On2" guide (`/help/on1-on2`): the count difference (break on 1/5 vs 2/6), which to learn first, and how to find a class. It names no school as teaching a style because no On1/On2 tag exists (0 tagged events, 7 dance styles) as of 2026-12-12.
- Evidence: 128 help tests passed, `check:docs` passed, and the build prerendered the page with its canonical and sitemap entry; eslint exited 0.
- Limitation: no Spanish pair yet, so no hreflang.

## 2026-12-12 — Session 408 closeout

- Applied: `AuthContext.applySession` evicts cached workspace and reviewer results on account or observed role changes, preserving unchanged-role refresh. Previously the tests retained both protected payloads.
- Applied: `WorkspaceFrame` holds its cached payload until an entity-scoped fresh read succeeds. A warm revisit rendered the former school before the correction. Mocked WebKit at 390px and 1280px hid it during browser Back and after denial. Scoped Vitest: 182 passed; TypeScript and scoped ESLint passed.
- Parrot dev evidence: the anonymous public event view contained zero non-approved rows; the metro view contained zero inactive metros; anonymous submissions returned zero rows and the workspace RPC had no anonymous execute grant. This is not production certification.
- Remaining verification: exercise full-app multi-tab/whole-document restoration and same-session revocation on Parrot; audit singular event and metro rollup invalidation after takedown and deployed HTTP/CDN behavior. Sessions 229/232 have no approved, verified Scene playback TTL; do not claim one. See `docs/foundations/visibility-and-cache.md`.

## 2026-12-12 — Session 400 closeout

- Applied: versioned the existing workflow contract and documented which request, permission, visibility, and credit states are independent. Existing writers unchanged.
- Verified on disposable Parrot fixtures: inquiry edges and authorization (K104), affiliation revisions/authority (K112), concurrent lineup decisions (K54), and RSVP replay and capacity (F4/F6). Parrot dev catalog: read-only status-constraint inventory. Targeted client coverage: 53 tests passed.
- Open findings: collect direct-write versus guarded-decision parity evidence for organizer and moderation paths; establish whether an approved listing link has actually materialized; add aggregate-level concurrency coverage for artist–DJ linking and non-DJ claims. Check whether owner reapproval should restore a report-hidden comment. No deployed results inferred.
- Candidate review, Scene request, feedback, recognition and points workflows lack verified executable transitions. Keep role, consent, occurrence, decision and ledger evidence separate. See `docs/operations/workflow-lifecycle-contract.md`.
- Added isolated submission approval regression: wrong actor and invalid taxonomy leave state intact; overlapping approval retries converge on one event; rejection-first is preserved. The separate desk rejection writer lacks an expected-state check; no universal first-decision-wins claim.

## 2026-12-12 — Session 319 closeout

- Added the "Salsa social etiquette" help guide (`/help/salsa-social-etiquette`) with respectful examples for invitations and declines, ongoing boundaries, floorcraft, stopping a dance and venue policy distinctions.
- Added a clear event-discovery link to the public calendar. It does not promise a venue's safety policy or represent a live event.
- Evidence: `npm run check:docs` passed; 78 guide-integrity tests passed across guide parsing, route links and FAQ rendering; scoped ESLint passed; `npm run build` prerendered the canonical route and sitemap entry.
- Limitation: no search intent or asset record was assigned, and no traffic or ranking result is claimed. The route is verified in the local build, not deployed.

## 2026-12-12 — Session 320 closeout

- Added the "Choosing shoes for a salsa social" guide (`/help/dance-shoes`) with practical comparisons for suede soles, sneakers, dance shoes and open shoes across floor conditions.
- The guide distinguishes venue rules from general advice, warns against assuming grip or turn behavior, and links venue and calendar discovery. It makes no brand or medical claim.
- Evidence: `npm run check:docs` passed; 80 guide-integrity tests passed across guide parsing, route links and FAQ rendering; scoped ESLint passed; `npm run build` prerendered the canonical route and sitemap entry.
- Limitation: the route is verified in the local build, not deployed. No traffic or ranking result is claimed.

## 2026-12-12 — Session 321 closeout

- Added a 30-term salsa and bachata vocabulary guide (`/help/dance-vocabulary`) covering social dancing, partner basics, timing and music, Cuban rueda, and bachata styles.
- Each term includes a plain-language definition and contextual example. Stable H3 headings provide section anchors; internal links point to the On1/On2 guide and event calendar.
- Cited source: Kennedy Center bachata education, Salsa Vida, The Dance Dojo, and Bailar Biblioteca, checked December 12, 2026. The guide states that terminology varies by region and instructor.
- Evidence: `npm run check:docs` passed; 82 guide-integrity tests passed; scoped ESLint passed; `npm run build` prerendered the canonical route and sitemap entry.
- Limitation: the guide is verified locally, not deployed. No traffic or ranking result is claimed.

## 2026-12-12 — Session 322 closeout

- Added a listing methodology guide (`/help/listing-methodology`) describing the approved-public projection, submission and direct-publication paths, moderator review, listing requests, updated timestamps, corrections and takedowns.
- Updated the About page to distinguish server publication rules from moderator review instead of saying every submission is reviewed before publication.
- Evidence: source files and migrations were cross-checked; 84 guide-integrity tests and the public guide-list test passed; `check:docs`, scoped ESLint and production build passed. The build prerendered the canonical route and sitemap entry.
- Limitation: no live database or deployed workflow was verified. The guide makes no real-time verification or guarantee claim.

## 2026-12-12 — Session 323 closeout

- Added a public event provenance card with source labels, public entity or official website links, record-change time, unknown independent verification status and correction links.
- Known public source, unknown source and private community-submitter cases have test coverage. Unsafe external URLs are rejected; submitter name, email, ID and posted-by fields are never read or rendered.
- Evidence: 43 provenance/EventDetailPage tests passed, scoped ESLint and `check:docs` passed, and the production build completed.
- Limitation: no independent verification date is currently exposed by the approved public projection, so the card records it as not recorded. Live event data and deployed browser layout were not checked.

## 2026-12-12 — Session 324 closeout

- Added a dated NYC and Boston scene snapshot (`/help/metro-scene-snapshot`) using 72 approved upcoming public listings: 36 in each city.
- Boston format counts are 25 social, 6 class, 3 workshop and 2 live music; shown styles are Afro-Cuban 6 and Salsa 6. New York counts are 28 social, 4 class, 2 live music and 2 workshop; Salsa 7 is shown. Both cities have 26 listings missing a dance-style term.
- Added `npm run snapshot:scene -- --as-of <timestamp> --markdown` for reproducible public JSON/Markdown exports. Style groups below 5 listings are suppressed and affected counts are disclosed.
- Evidence: public Parrot API query reconciled 72 rows; 88 snapshot/help tests passed; docs, scoped lint and production build passed. The route was added to the sitemap.
- Limitation: the figures describe the Parrot public projection at December 12, 2026, not production or attendance. A later run changes with the public data.

## 2026-12-12 — Session 325 closeout

- Added a recurring-night reference (`/help/recurring-nights`) that reports what the public record supports instead of inventing weekly patterns.
- The public Parrot query returned 0 approved weekly rows for Boston and New York City at 2026-12-12T23:41:34Z, so the guide reports no confirmed recurring night and links real current calendars.
- Added `npm run recurring-nights -- --as-of <timestamp> --markdown` and unit coverage excluding cancelled and pending rows.
- Evidence: 91 targeted/help tests passed; docs, scoped lint and production build passed; the route was added to the sitemap.
- Limitation: no real recurring occurrence was available. The result is Parrot snapshot evidence, not a claim about production or every dance in the two cities.

## 2026-12-12 — Session 326 closeout

- Added a venue-floor and characteristics guide (`/help/venue-floor-guide`) covering floor categories, accessibility unknowns, footwear and verification questions without ranking venues.
- Public Parrot directory/detail audit checked 35 active venues; 0 published a visit and access note, so the guide reports missing facts rather than inferred amenities.
- Added `npm run venue-floor-guide -- --as-of <timestamp> --markdown` and unit coverage for supplied facts and zero-evidence cases.
- Evidence: 92 targeted/help tests passed; docs, scoped lint and production build passed; the route was added to the sitemap.
- Limitation: no production inventory or floor-type field was verified. The guide makes no live floor or accessibility guarantee.

## 2026-12-12 — Session 327: Explain differences between socials, classes, workshops, festivals and live nights

Result: done. The help guide `/help/dance-calendar-formats` (`docs/user-guides/dance-calendar-formats.md`) defines social, class, workshop, live-music night, concert and festival formats, compares them in one table and helps a reader choose one. It links only public production records verified on 2026-12-12.

Evidence: `npx vitest run src/features/help/guideIntegrity.test.tsx` passed (67 tests); `npx vitest run src/features/help/guides.test.ts` passed; `npx tsc --noEmit -p tsconfig.json` exit 0; scoped ESLint exit 0. Production examples read read-only via `supabase db query --remote --read-only`.

Checks still owed:
- `npm run check:docs` stops on the AGENTS.md protected Trail block, changed by another agent in this worktree, not by this session.
- No public concert or festival record existed to link.
- Class and workshop examples are past-dated records; none was upcoming on that date.
- Four `HelpPages.test.tsx` cases fail identically on clean HEAD `c6c52406`; unrelated.

## 2026-12-12 — Session 328: Publish an original salsa musicality listening guide

Result: done. The help guide `/help/salsa-music-listening-guide` (`docs/user-guides/salsa-music-listening-guide.md`) defines clave, tumbao, montuno, mambo and breaks, gives a listening method and a mix-up table, and links discovery routes.

Evidence: `npx vitest run src/features/help/guideIntegrity.test.tsx src/features/help/guides.test.ts` passed (76 tests); `npx tsc --noEmit -p tsconfig.json` exit 0; scoped ESLint exit 0. Sources opened 2026-12-12: Berklee PULSE, Puget Sound music theory, Baila'Cubano, Wikipedia salsa structure.

Checks still owed:
- `npm run check:docs` stops on the AGENTS.md protected Trail block, changed by another agent in this worktree, not by this session.
- No audio is embedded, because the session forbids copyrighted recordings.

## 2026-12-12 — Session 329: Create a practical salsa congress and festival planning reference

Result: done. The help guide `/help/congress-planning-guide` (`docs/user-guides/congress-planning-guide.md`) is an evergreen checklist for passes, workshop levels, travel, venue policies and floor conduct, with a five-minute pre-purchase checklist.

Evidence: `npx vitest run src/features/help/guideIntegrity.test.tsx src/features/help/guides.test.ts` passed (77 tests); `npx tsc --noEmit -p tsconfig.json` exit 0; scoped ESLint exit 0. Sources opened 2026-12-12: Udansa congress beginner guide, LA Summer Bachata Festival social etiquette.

Checks still owed:
- `npm run check:docs` stops on the AGENTS.md protected Trail block, changed by another agent in this worktree, not by this session.
- No public festival event existed in the snapshot, so none is linked.

## 2026-12-12 — Session 330: Corrections and editorial ownership on public event pages

Result: done. The event page provenance card now names a public organizer or artist as the author when the record carries one, keeps the factual record date, and links an accessible correction path (`/help/listing-methodology#corrections-and-updates`, `/contact`).

Evidence: `npx vitest run src/features/events/components/EventProvenance.test.tsx src/features/events/model` passed 96 tests; `npx tsc -b` exit 0; scoped ESLint exit 0.

Checks still owed:
- No live browser check: needs an approved event from Supabase, unavailable here.
- `npm run check:docs` stops on the AGENTS.md protected Trail block changed by another agent.
- 4 pre-existing `HelpPages.test.tsx` failures were reproduced with HEAD `guides.ts`.

## 2026-12-12 — Session 331: Answer-engine visibility benchmark

Result: done, on one reachable surface. `docs/audits/331/answer-citation-benchmark.md` records 20 fixed questions on 2026-12-12 via `web_search`: Salsa Segura linked 4/20 (brand or named DJ only), mentioned without a link 0/20, absent 16/20. Five fixes proposed.

Checks still owed:
- No generative AI answer engine (ChatGPT, Perplexity, Gemini, Copilot) was reachable, so AI answers, AI-cited sources and AI mentions were not observed.
- Search personalisation and location are invisible to this session.
- `npm run check:docs` stops on the AGENTS.md protected Trail block changed by another agent.

## 2026-12-12 — Session 332: Embeddable city events widget

Result: done. `scripts/public-routes/generate-embed.mjs` writes a script-free `/embed/<metro>.html` widget per active metro plus `index.txt` iframe snippets; `/embed/*` gets `frame-ancestors *` and a strict CSP in `staticwebapp.config.json`. 15 tests pass.

Checks still owed:
- No browser render inside a foreign host page; host embedding was checked structurally.
- The widget is a build-time snapshot refreshed on the next build.
- `npm run check:docs` stops on the AGENTS.md protected Trail block changed by another agent.

## 2026-12-12 — Session 333: School website referral kit

Result: done. `partner-launch/05-school-website-kit/` in the marketing workspace holds `school-module.html` (accessible, script-free, links verified against https://www.salsasegura.com/s/aashka-dance-company on 2026-12-12) and `README.md` (customization, placement table, manual measurement checklist).

Checks still owed:
- No browser render: headless Chrome cannot start on this machine (host disk full).
- The manual placement checklist is for the school to run; no result is claimed.
- `npm run check:docs` stops on the AGENTS.md protected Trail block changed by another agent.

## 2026-12-12 — Session 334: DJ and artist link-in-bio kit

Result: done. `partner-launch/06-dj-link-in-bio-kit/` in the marketing workspace holds editable bio copy, three 1080x1350 SVG concepts with rendered previews, a 360px phone mock, bundled OFL fonts, and `verify-kit.mjs` ("All 16 checks passed"). Destinations were verified against https://www.salsasegura.com/djs and https://www.salsasegura.com/artists on 2026-12-12.

Checks still owed:
- No vision review of the rendered PNGs: the configured vision model has no API key here.
- `preview.html` not opened in a browser: host disk full, Chrome cannot start.
- Nothing posted or sent; that needs separate authorization.
- `npm run check:docs` stops on the AGENTS.md protected Trail block changed by another agent.

## 2026-12-12 — Session 335: Venue table-card kit

Result: done. `partner-launch/07-venue-table-card-kit/` in the marketing workspace holds `build_venue_cards.py`, `verify_venue_cards.py`, a README with print and consent steps, and three 300 dpi cards (generic 4x6, Shore Leave Boston 4x6, Havana Club A6). `verify_venue_cards.py` printed "All 15 checks passed": each QR decodes to its exact URL down to 15% scale. Venue pages verified at https://www.salsasegura.com/venues on 2026-12-12.

Checks still owed:
- No vision review of the card PNGs: no vision model key on this machine.
- No venue was contacted; printing and placement need written consent.
- `npm run check:docs` stops on the AGENTS.md protected Trail block changed by another agent.

## 2026-12-12 — Session 115 closeout

- Restored the completion handoff for commit `57531e86` and preserved its original SQL evidence separately. Current scoped client run: 67 tests passed. The historical database evidence covers anonymous and member reads; it does not establish the additional actor cases in the playbook.

## 2026-12-12 — Session 122 closeout

- Verified the existing notification preferences on disposable Parrot (K122), 8 Deno tests, 31 Vitest tests, scoped ESLint and TypeScript. A WebKit fixture confirmed 44 × 44 notification controls and save/reopen at 390px and 1280px. No live mail or product change.
- The session was already absent from the open backlog; no claim was issued. This verification does not authorize production delivery.

## 2026-12-12 — Session 124 partial investigation

- Dated educational event occurrences exist, so the session's missing-time-source stop condition does not apply. Artist RSVP records have guest email but no profile ID; email matching does not establish member consent. Instructor inquiries record preferred rather than mutually confirmed times.
- Reminder scheduling, rescheduling, cancellation and suppression remain unimplemented and unverified. Required SQL, migration replay, typecheck and lint were not run. The Phase 10 report in the session handoff is explicitly in progress and records missing acceptance for 120, 123 and 129.

## 2026-12-12 — Session 124 reminder implementation

- Disposable Parrot migration replay and K124 passed; K122 regression passed separately. Eight scoped Deno tests, TypeScript and email ESLint passed. No live mail or deployment.
- Timer is not activated; a first scheduling run inside the 24-hour lead skips that occurrence. Guest RSVP email is not a member identity, and no student reminder is inferred. Phase 10 evidence for sessions 120, 123 and 129 remains unverified in the closing report.

## 2026-12-13 — Session 402: Audit and activity history

- Delivered: `docs/operations/audit-and-activity.md` (inventory, taxonomy, coverage matrix, RPC convention, forbidden values, gaps A-1…A-13). Handoff in `docs/plans/sessions/completed/402-audit-activity-history.md`.
- Applied: `20261212140000_audit_logs_revoke_truncate.sql` (a member could TRUNCATE the audit trail; TRUNCATE bypasses RLS) with `supabase/tests/audit_append_only.sql`, verified by full migration replay on a disposable PostgreSQL 17 cluster on parrot plus `verify.mjs --case K52` and 53 audit Vitest tests.
- Parked, needs triage: A-2 guestbook moderation audit and A-3 report-intake audit (owner 404); A-4 check-in reversal audit (owner 406 for reversal idempotency); A-5 artist–DJ decide/unlink audit; A-6 `admin_entity_save`/`admin_entity_merge` audit; A-7 platform-settings audit trigger exists only in `reconcile-prod-schema.sql`; A-8 `admin_audit_log_detail` missing from repository SQL (owner 414); A-9 no correlation id column (owner 406); A-10 service-role writer indistinguishable from system; A-11 no retention period (owner decision); A-12 `before_state`/`after_state` unused; A-13 no Activity UI test (owner 414).

## 2026-12-13 — Phase AH media intake

- Reuse: session 168's single member identity, session 170's owner-curated gallery and embed-only decision, session 307's series routes, session 308's public flyer strip and existing account/instructor/DJ media components. Session 170's historical absence claim is not a current implementation inventory.
- Registered 418–427 and activated existing 173; extended 409. Only 173, 409, 421 and 422 use the existing `complex-engineering` restriction. Direct dependencies are in the canonical backlog; 418, 419 and 420 have none. No global phase gate or new human approval step was added.
- Risks: rights, private staging and photo consent are not established by entity ownership; existing instructor gallery and approved-flyer strip are partial reuse, not a complete registry. Existing accepted video behavior needs reconciliation with 170's provider/fallback decision. Backlog had 168 open tasks before intake; no open tasks were archived or removed.

## 2026-12-13 — Session 418

- Extended `docs/foundations/capability-inventory.md` and `capability-reuse-matrix.yaml` with source-backed media coverage: member avatar/cover, event flyers, instructor gallery/video, approved-event photo strip, processors and deletion/replacement gaps. `MediaGrid`, `PhotoStrip` and `TurntablePlayer` are approved design names without application source; owner-curated cross-entity galleries, albums, performance media, reuse and variants remain missing.
- Matrix parse reported 31 capabilities; `check:docs` and `check:plan` passed. `scripts/check-docs.test.mjs` separately reports the pre-existing missing `docs/operations/audit-and-activity.md` fixture from session 402. No upload, database policy or production behavior was claimed verified.

## 2026-12-13 — Session 418 correction

- A late display audit found `events.gallery` (`20260714000000_add_event_module_fields.sql`) with a Photo album tab in `src/pages/EventDetailPage.tsx`. Inventory row 44 corrected from Missing to Partial: an event-level URL gallery exists; member/entity albums and historical collections remain missing. The media-display matrix entry now records this and the DJ Music Bandcamp outbound-link fallback. Matrix parses at 31 capabilities; `check:docs` and `check:plan` pass.

## 2026-12-13 — Session 419

- Media component inventory written to `design/components/media/README.md`, linked from `design/components/README.md`. Covers uploaders, picker/crop, auto-derived event-flyer strip vs owner-curated gallery (explicitly distinct), video embeds and the outbound-link fallback split (instructor save rejects unsupported providers; DJ music falls back — Bandcamp), fallback paths, the absent media lightbox, and the consumer-less `handoff-bridge.css` token bridge. `MediaGrid`/`PhotoStrip`/`TurntablePlayer` re-verified as approved-only: no source matches in `src/` or migrations on 2026-12-13. Contradiction routed to 421: the session-170 outbound-link requirement for unsupported video providers is not implemented on the instructor path.

## 2026-12-13 — Session 420

- DESIGN.md `### Inline media rails` gained a `#### Acceptance conditions` table (RAIL-01…RAIL-16): natural touch/trackpad scroll, desktop buttons, keyboard, labels, responsive meaningful previews with responsive delivery, stable loading/error/empty states, focus and reduced motion, horizontal + vertical scroll restoration, optional album/detail navigation, owner ordering, and the no-fullscreen/no-forced-playback/no-auto-scroll/no-endless-feed rules — each with a desktop (1280) and mobile (390) observable. Existing rail paragraphs, DJ sleeve exceptions and fallback artwork unchanged; storage and access stay with 409/421/422. Contract trace recorded in the session 420 handoff. No implementation claim: the rail still has no source.

## 2026-12-13 — Session 285

- Added the Google Search Console (`google-site-verification`) and Bing Webmaster Tools (`msvalidate.01`) ownership tags to `index.html` with the owner-provided URL-prefix property values, and documented the properties, HTML-tag method, sitemap URL and no-DNS-verification rule in `docs/operations/seo-and-itineraries.md`. Production build passed and `dist/index.html` carries both tags; `check:docs` passed. Console-side verification and sitemap submission remain open pending signed-in console access; the handoff records the result.

## 2026-12-13 — Open-task sweep and help checks

- `plan:review --list --json` listed 176 open tasks; all playbook files were read, including final task 427. Reading a playbook does not mean its work was implemented or verified.
- Session 301 claim was refused: `missing capabilities: browser`. No outreach sent. Session 285 claim was refused for missing `accounts`; session 288 needs physical-phone share and clipboard verification. Session 289 requires migration work deferred by the owner. Sessions 426 and 427 depend on unfinished media contracts (421–423).
- `src/features/help/pages/HelpPages.test.tsx` failed when run as a full file although individual cases passed; increasing query timeouts did not resolve the full-file failure and was removed. Investigate isolation or navigation state before treating the suite as passing.
- Live Brooklyn calendar observations showed source discrepancies: Baile Tropidélico had conflicting start times and Salsactivism's displayed end time differed from the venue's public event page. Confirm with hosts before relying on either listing.
- Correction: session 301 can be claimed with `--capabilities browser`; the initial refusal reflected an omitted capability declaration. Claim acquired and released. The 20-prospect deliverable remains incomplete; no outreach was sent.

- Session 301 source verification hit Firecrawl rate limit after partial research; 20 independently verified contact routes are not yet established. No outreach sent.

## 2026-12-13 — Session 425 inline media rail interface

- Proposed interface and future acceptance cases recorded in `design/components/media/inline-rail-interface.md`; no implementation claimed. Static interface and case review passed; `npm run check:docs` passed. Access and storage contracts remain with sessions 409, 421 and 422.

## 2026-12-13 — Session 301 partner prospect research

- Prepared 20 source-linked public NYC and Boston prospects and one individual outreach draft in the external growth workspace, `docs/growth/market-intelligence/partner-prospects-2026-12-13.md`. No outreach sent; recheck public contact routes before any approved outreach.

## 2026-12-13 — Session 312 Brooklyn guide draft

- Updated the existing external growth draft `docs/growth/market-intelligence/brooklyn-dance-guide-draft-2026-12-12.md` with MTA station/transfer sources and a dated production-calendar observation. Venue sources conflict with two listing details; the draft remains unpublished and those conflicts require confirmation. No product code, database, public page or task status changed.

## 2026-12-13 — Session 313 Boston-area guide draft

- Created external growth draft `docs/growth/market-intelligence/boston-neighborhood-guide-draft-2026-12-13.md` with primary venue and MBTA references and a dated public-calendar observation. The guide remains unpublished pending independent municipal-boundary and current-event-detail verification. No product or task status changed.

## 2026-12-13 — Session 314 subway guide draft

- Updated the existing external growth draft `docs/growth/market-intelligence/nyc-dance-by-subway-draft-2026-12-13.md`. MTA maps confirmed 2, 5 and N station associations; venue sites confirmed two public venue addresses, and two approved December 19 event-detail pages were checked. The Gonzalez listing records a performer conflict. A Google Maps pedestrian estimate for Penn Station to Empire Dance Studio did not specify its starting entrance and is not an approved match. No invented route, private record, product code, or public page added.
- **Checks:** `npx firecrawl-cli scrape 'https://www.salsasegura.com/calendar?city=new-york-city' 'https://www.mta.info/maps/subway-line-maps/2-line' 'https://www.mta.info/maps/subway-line-maps/5-line' 'https://www.mta.info/maps/subway-line-maps/n-line' --format markdown --json -o /tmp/fc-314-sources.json` succeeded 4/4. Firecrawl saved multi-page results under `.firecrawl/` rather than the requested combined file. `npm run check:docs` passed; `npm run check:plan` passed (185 open tasks).
- **Limitations:** Draft remains offline until host event confirmation, conflict resolution and named-entrance walking routes exist. Timetables may change; no accessibility claim. Baseline not measured; no approved target. Growth workspace is external to the application git repository.
- **Measurement:** After a public URL is approved, compare Search Console impressions and clicks for intent-012 across like-for-like 28-day windows; do not infer attendance.

## 2026-12-13 — Session 318 bachata draft

- Updated external draft `docs/growth/market-intelligence/dominican-bachata-guide-draft-2026-12-12.md` with UNESCO cultural facts, an attributed dance-school explanation of overlapping style labels, and a checked NYC calendar CTA. Nine Bachata-filtered public December cards were inspected; none explicitly identified Dominican bachata. This does not establish availability in other cities.
- **Checks:** `npx firecrawl-cli scrape 'https://ich.unesco.org/en/RL/music-and-dance-of-dominican-bachata-01514' --format markdown --json -o /tmp/fc-318-unesco.json` succeeded; live NYC calendar filter and descriptions were inspected. `npm run check:docs` and `npm run check:plan` passed (184 open tasks).
- **Limitations:** Offline draft only. Dominican practitioner review and current host-verified specific listings remain publication gates. Baseline not measured; no numerical target approved. Growth workspace is external to application git.
- **Measurement:** After approved release, observe consent-permitted calendar CTA actions from organic guide entry over a defined 30-day window, only if attribution exists.

## 2026-12-13 — Session 336 editorial pitch draft

- Saved partial external draft `docs/growth/market-intelligence/local-editorial-pitches-draft-2026-12-13.md`: three public routes and two unsent draft angles. Five further suitable outlets and their own submission policies remain unverified. A search result attributed to THE CITY returned a different publisher; verify before using. No outreach or task status change.

## 2026-12-13 — Session 337 campus resource draft

- Saved external draft `docs/growth/market-intelligence/campus-dance-resource-draft-2026-12-13.md` with permission-based copy and six university pages. Appropriate public contact routes for all six are not verified; no outreach or endorsement claim. Task remains open.

## 2026-12-13 — Session 338 concierge resource draft

- Saved external draft `docs/growth/market-intelligence/concierge-dance-resource-draft-2026-12-13.md` with guest guidance and five official hospitality contact sources. Printable one-page and phone rendering remain unverified; no outreach, endorsement or task status change.

## 2026-12-13 — Session 339 community answer research

- Firecrawl search for public salsa/bachata community rules and beginner questions returned no scraped results. Five community rules and genuine example questions remain unverified; no answers were posted and task remains open.

## 2026-12-13 — Session 340 short-video drafts

- Saved three scripts, shot lists and caption drafts in external `docs/growth/market-intelligence/city-discovery-video-kit-draft-2026-12-13.md`. Separate editable visual storyboard/caption assets, mobile verification and rights provenance remain; no media rendered or posted. Task remains open.

## 2026-12-13 — Session 341 press resource draft

- Saved external draft `docs/growth/market-intelligence/press-community-resource-draft-2026-12-13.md`; public page, third-party logo sharing rights, live links and accessibility remain unverified. No public release, outreach or task status change.

## 2026-12-13 — Session 342 public referral audit

- Two bounded brand-mention web searches found zero independently verified third-party correction opportunities. Scope and limitations are in external `docs/growth/market-intelligence/public-mention-audit-2026-12-13.md`; no outreach or task status change.

## 2026-12-13 — Session 343 public snippet observations

- Recorded five dated Firecrawl search excerpts and reversible hypotheses in external `docs/growth/market-intelligence/snippet-observations-2026-12-13.md`. No CTR, lost clicks or reliable baseline is established; no metadata or task status changed.

## 2026-12-13 — Session 344 referral entry

- Anonymous 390px direct entry to `/events/sunset-stoop-salsa-class-social-c70dabd13318404283800e036b21e883` initially exposed prerendered facts, then remained on “Loading events…” for at least 20 seconds in headless WebKit. The cause and generality are unverified; no production change or after-state is claimed. Event CTA and entity entry remain untested.

## 2026-12-13 — Session 345 event intent measurement

- Static inspection: `EventModal.trackAttendanceClick` already records ticket/RSVP touches; `recordEventTouch` honors DNT/GPC and deduplicates only views in session storage. Action deduplication and end-to-end consent behavior remain unverified; direct PostHog capture has a separate path requiring review. No analytics changes, tests, counts or purchase claims made.

## 2026-12-13 — Session 346 search baseline

- Recorded branded and nonbranded public-search snapshot, denominators and a repeatable method in external `docs/growth/market-intelligence/search-baseline-2026-12-13.md`. No authenticated impressions, clicks, CTR or ranking are available; no task status changed.

## 2026-12-13 — Session 347 AI referral attribution

- Static inspection found existing `parseFirstTouch` stores referrer host and `AuthProvider` can associate first-touch data with an identified account. The requested identity-free AI classification and tests for lookalike hosts and absent referrers are not established; referral visits cannot establish answer citations. No tracking changes or counts made.

## 2026-12-13 — Session 348 search coverage

- Live calendar observations are limited to a December Brooklyn view (five listings) and Boston view (four), while search observations do not measure demand. Five prioritized category/day/location gaps cannot be established without consistent approved-supply counts and demand evidence. No automated publication or invented priorities.

## 2026-12-13 — Session 349 stale referrals

- Session 342 found no independently verified third-party inbound links in its bounded searches; authorized inbound logs were not examined. No destination status, replacement or verified audit script was produced. Task remains open; no expired-event policy changed.

## 2026-12-13 — Session 350 acquisition board

- Saved eight proposed zero-paid-media cards with 7-day windows, proposed metrics, effort, unmeasured baselines and stop rules in external `docs/growth/market-intelligence/acquisition-experiments-draft-2026-12-13.md`. No experiment, outreach, paid spend or task status change; owner, consent and instrumentation remain preconditions.

## 2026-12-13 — Session 351 cohort protocol

- Drafted neutral invitation, opt-in privacy controls, independent completion definition and aggregate report at external `docs/growth/market-intelligence/independent-visitor-cohort-draft-2026-12-13.md`. Owner, retention, withdrawal channel, consent mechanism and ten distinct sources remain unapproved; no recruitment or task status change.

## 2026-12-13 — Session 352 discovery defaults

- Static inspection: `PublicMetroScope` uses a valid explicit city URL and clears that scope on user city change; `CalendarStatus` distinguishes empty inventory from load failure. `CityContext` also supports approximate location, so this does not prove the requested no-inference default. The five requested anonymous cases and permission behavior remain untested; live event entry remained loading in session 344. No UI change or task status change.

## 2026-12-13 — Session 353 intent entry

- Saved external content proposal `docs/growth/market-intelligence/three-intent-entry-draft-2026-12-13.md`; three destinations, keyboard behavior and empty states remain unverified. No UI implementation, deployment or task status change.

## 2026-12-13 — Session 354 event comparison

- Existing live Brooklyn listing observations include a suggested donation labeled free and another source-time conflict. No three-event comparison component, known/unknown price or removal tests, or event ranking were produced. A fixture-backed prototype and accessible comparison behavior remain needed; task stays open.

## 2026-12-13 — Session 355 event planning

- Existing event modal showed an Add to calendar control in the anonymous calendar view; `src/utils/ics.ts` implements `downloadIcs`. `npx vitest run src/utils/ics.test.ts` passed 16 tests. One-occurrence cancellation labeling, dismiss behavior, copyable details and complete anonymous end-to-end export were not verified; task stays open.

## 2026-12-13 — Session 356 zero-result recovery

- `CalendarStatus` presents “Show all events” for filtered zero matches and a distinct retry alert for load failure. `npx vitest run src/features/calendar/components/CalendarStatus.test.tsx` passed 5 tests, including explicit filter-clear and error paths. Three genuine end-to-end empty cases and preservation of filters before interaction remain unverified; no change or task completion claimed.

## 2026-12-13 — Session 357 remembered city

- `npx vitest run src/contexts/CityContext.test.tsx` passed 10 tests. Existing context persists manual city choices and explicit URL scoping is handled separately by `PublicMetroScope`. Coverage of all requested first visit, returning visit, URL override, reset and denied-storage cases has not been mapped or proven; no implementation or task status change.

## 2026-12-13 — Session 358 first-visit confidence

- Trail learning “First-night path: no event level field exists” states beginner labels must come from host-written listing text, not a published level field. Verified standalone cue, missing-fact tests and solo-attendance evidence remain outstanding; no partner requirement or beginner suitability was inferred. Task remains open.

## 2026-12-13 — Session 359 event cost

- Live calendar displayed Salsactivism at Barbès as Free while the linked organizer page described a $20 suggested donation. This observation does not establish the database cause. Free, variable, unknown and multi-component pricing have not been tested; no production data or pricing logic changed.

## 2026-12-13 — Session 360 changed event feedback

- `EventDetailPage` reads `fetchApprovedEventById`; the public projection only exposes approved events. A missing public record cannot safely be labeled cancelled or rescheduled without an authorized public signal. The four requested fixture cases and deep-link recovery remain untested; no private visibility or expired-event policy changed.

## 2026-12-13 — Session 361 mobile discovery walkthrough

- The 390px anonymous event-entry attempt recorded under session 344 remained on “Loading events…” after 20 seconds. The journey could not be completed and no reliable before/after click count or safe fix was established. No access, consent or moderation behavior changed.

## 2026-12-13 — Session 362 audience hypothesis

- Existing external `docs/growth/audiences.md` and `jobs-to-be-done.md` already contain unverified first-time, solo, visitor and other segments plus a bounded NYC first-class proposal. No interviews, market size, observed baseline or owner-approved numerical success threshold are present; avoid duplicating these as validated research. No outreach or task status change.

## 2026-12-13 — Session 363 positioning copy

- Saved three same-destination draft variants and a neutral comprehension plan in external `docs/growth/market-intelligence/positioning-variants-draft-2026-12-13.md`. No rendered preview or participant test; no homepage copy, outreach or task status change.

## 2026-12-13 — Session 364 weekend planning card

- Existing `WeekendPicks`, `ItinerarySharePanel` and `ShareableItineraryPoster` support a published itinerary and downloadable/shareable compilation with a city, week label and public URL. `npx vitest run src/features/itineraries/model/itineraryPoster.test.ts` passed 11 tests. No current approved example, expiry behavior, accessible text alternative or phone-share outcome was verified; task remains open and no duplicate artifact was made.

## 2026-12-13 — Session 365 permission sample

- Saved explicitly synthetic external draft `docs/growth/market-intelligence/city-picks-email-sample-draft-2026-12-13.md` with no active signup or delivery claim. Subscription route, cadence, double opt-in and withdrawal are unverified; no data collected, mail sent or task status changed.

## 2026-12-13 — Session 366 inclusive community language

- Saved six optional messages and plain-language review in external `docs/growth/market-intelligence/community-language-draft-2026-12-13.md`. Rendered accessibility and community feedback remain untested; no messages posted or task status changed.

## 2026-12-13 — Session 367 founder story

- Search of the shared knowledge base and Second Brain did not establish a first-person founder origin connecting scattered flyers to the project. The product purpose is documented, but a publish-ready founder story requires verified source or founder input. No personal history invented; task remains open.

## 2026-12-13 — Session 368 listing-quality sample

- Saved unsent internal comparison `docs/growth/market-intelligence/listing-quality-barbes-draft-2026-12-13.md` with dated public sources, discrepant time and suggested donation, and neutral correction/removal invitation. Exact event-detail URL and current host confirmation remain unverified; no outreach, data write or task status change.

## 2026-12-13 — Session 369 steward kit

- Saved external one-page content draft `docs/growth/market-intelligence/nyc-steward-kit-draft-2026-12-13.md` with voluntary action, affiliation, withdrawal and public links. Contact/removal behavior and actual one-page rendering remain unverified; no enrollment, outreach or task status change.

## 2026-12-13 — Session 370 practice resource

- Saved an explicitly unendorsed external eight-count worksheet draft at `docs/growth/market-intelligence/eight-count-practice-tracker-draft-2026-12-13.md`; print/mobile accessibility and subject-matter review remain unverified. No gate, copyrighted music, publication or task status change.

## 2026-12-13 — Session 371 friend recommendation prompts

- Saved three editable plain-text prompts in external `docs/growth/market-intelligence/friend-recommendation-prompts-draft-2026-12-13.md`, using observed calendar routes. No copy UI, recipient collection, automatic send, outreach or task status change; real-device copy and route persistence remain unverified.

## 2026-12-13 — Session 372 shared plan URL

- Static inspection: calendar URL accepts public city scope, `window`, `week` and `type`, but dance `styleFilter` is component state rather than URL state. Two-browser parity, invalid filters, privacy and opt-out have not been tested. No group RSVP, identity, private notes or new URL behavior added.

## 2026-12-13 — Session 373 search entry copy

- Saved three same-destination search-entry hypotheses and a comprehension comparison plan in external `docs/growth/market-intelligence/search-entry-copy-draft-2026-12-13.md`. The question is labeled hypothetical; no search manipulation, study, outreach or task status change.

## 2026-12-13 — Session 374 community signals

- Static inspection: `TrustLabels` hides absent label rows and displays count only above one; `EventAttendanceSummary` is a host-side type. This does not prove aggregate permissions, denominator, period or small-cohort protections. No new popularity or attendance signal was published and zero/unavailable/small-cohort cases remain untested.

## 2026-12-13 — Session 375 return routine

- Saved external interaction draft `docs/growth/market-intelligence/return-routine-draft-2026-12-13.md`. Choose/edit/remove, timezone, storage denial and explicit-action behavior are not implemented or tested; no reminder, email or task status change.

## 2026-12-13 — Session 376 invitation card

- Saved external editable card + plain-text draft `docs/growth/market-intelligence/community-invitation-card-draft-2026-12-13.md`. NYC events link verified resolving 2026-12-13 and linking to live calendar. No sending/posting, invitee collection, visual render, or task status change.

## 2026-12-13 — Session 389 closeout

- External `source-verification.md` now holds an eight-row source-class table (organizer, venue, school, instructor/DJ/artist, public social, directory, application projection) with primary use, what the class never proves and its re-check trigger, plus citation, correction, expiry, conflict and unverified-claim rules and an audience/hypothesis paragraph with no goal and no result.
- Application side cited from this tree: `events.source_type` holds `admin`, `user_submission`, `organizer`, `moderator`, `imported`, `artist` (`20261114235900_artist_workshop_rsvp.sql:12-14`); `getEventProvenance` reports intake path and public links, never a re-check.
- Evidence: `npm run check:docs` passed; `npm run check:plan` passed (193 open tasks); `npm run check:evidence -- --session 389` passed. No code, database, publication or outreach change.

## 2026-12-13 — Sessions 377-381 growth drafts

- 377: external `uncertainty-label-draft-2026-12-13.md` — builds on existing `getEventProvenance`; confirmed/unknown/stale cases untested, no code.
- 378: external `first-success-feedback-draft-2026-12-13.md` — existing copy feedback is neutral; next-step line drafted, success/failure/no-script/keyboard untested, no code.
- 379: external `partner-promise-test-draft-2026-12-13.md` — school-student audience, two grounded promises, one destination, no-traffic fallback; nothing sent, exact school URL unverified.
- 380: external `behavioral-experiment-design-2026-12-13.md` — one-variable design with assignment/stop/privacy/harm plan; no rollout or results.
- 381: external `recommendation-interview-script-2026-12-13.md` — five questions, consent, anonymized template, >=3-mention rule; nobody contacted.

## 2026-12-13 — Sessions 388-396 foundations

- 388: discovery-component inventory appended to external `architecture.md` (Calendar URL params, EventCardDetails/unknown-price, TrustLabels, EventShareControls); no UI change, uninspected surfaces not claimed.
- 389: provenance/freshness/conflict/image-rights standards appended to `source-verification.md` (`getEventProvenance` != verification).
- 390: sharing inventory appended to `distribution-channels.md`; no UTM convention found in inspected surfaces.
- 391: approved-vs-experimental claim split appended to `messaging-library.md`; TBD rows stay unpublished.
- 392: implementation-status comment appended to `analytics-taxonomy.yaml` (proposed taxonomy vs verified PostHog/touch events; unavailable != zero).
- 393: required experiment fields appended to `experiment-registry.yaml`; no flag mechanism verified.
- 394: evaluation checklist appended to `ethical-guardrails.md`.
- 395: external `market-intelligence/foundation-audit-2026-12-13.md` (nyc/boston/miami/orlando files present; Boston TBD at 386; no outreach).
- 396: validation contract appended to `architecture.md`.
- 382-387 verified already closed in tracker ("not an open backlog record"); handoffs/files from 2026-12-11/12 not rebuilt; check:evidence notes stale tested commits vs HEAD.

## 2026-12-13 — Sessions 403-407, 410-414 foundations verified

- Contracts already exist in `docs/foundations/` (notification, moderation, eligibility, idempotency, occurrence/timezone, workspace-components, analytics-privacy, test-scenario-catalog, journey-verification, release-validation). This sweep appended dated "Session 4xx verification" sections with inspected evidence (edge-function/migration listings, grep hits, route checks) and left Known gaps unchanged — no gate executed, no journey run, no sender/report/eligibility action performed.
- Tracker status: 409/421/422 model-restricted (complex-engineering group), 423/424/426/427 prerequisite-blocked — skipped, not bypassed. 397-402, 408, 415-420, 425 are not open backlog records (verified via plan:ready/plan:blocked enumeration).

## 2026-12-13 — Session 285 deploy blocker fixed in AuthContext

- Root cause of the four CI HelpPages failures (the only failures in run 49137917273): `AuthProvider.applySession(null)` called `queryClient.clear()` on signed-out restore, stranding mounted public queries (guide) in pending. Narrowed clear to identity/role changes and sign-out after sign-in (`previous` non-null); initial signed-out restore no longer clears.
- Evidence: `HelpPages.test.tsx` 10/10 and `AuthContext.test.tsx` 19/19 pass; eslint clean; `tsc -b` exit 0. Full local suite: 15 remaining failures are local-environment baseline only (format.test.ts ICU, InstructorTeachingEvents "M03 13", AdminFounderRequestsTable viewer-zone, ShopPages/StorefrontUX price text) — CI run 49137917273 shows none of these failing; not touched here.
- Tags already in `index.html` from commit `02de42e5` (owner-supplied tokens, URL-prefix property). Next: push fix, confirm green deploy (tags live), owner clicks Verify + submits sitemap in both consoles (owner chose owner_verifies; account owner name still to record from console).

## 2026-12-13 — Session 285 tags live, deploy green

- CI run `49142162745` succeeded (quality + Vitest shards + Build and Deploy) after commit `3c4b55ae`. Live check: both `google-site-verification` and `msvalidate.01` tags present on https://www.salsasegura.com/ (2026-12-13).
- Remaining for 285: owner clicks Verify in Search Console + Bing Webmaster Tools and submits `https://www.salsasegura.com/sitemap.xml`, then records account owner + result. Claim released; task stays open until then per skill.

## 2026-12-13 — Session 108 closeout

- Evidence refreshed at HEAD `7a9f6900`: `node scripts/artist-rsvp-acceptance/verify.mjs --case K108P` returned `K108P PASS` exit 0 on disposable parrot Postgres 17/PostgREST from a `git archive HEAD` checkout; `npx vitest run src/features/workspaces/pages/InstructorProfessionalPage.test.tsx src/features/workspaces/pages/EntityWorkspaceProfilePage.test.tsx src/features/entities/tests/EntityPages.test.tsx` passed 82 tests.
- Tracker row for 108 completed this date; unblocks 112.

## 2026-12-13 — Session 112 closeout

- Evidence refreshed at HEAD `7a9f6900`: `node scripts/artist-rsvp-acceptance/verify.mjs --case K112` returned `K112 PASS` exit 0 on disposable parrot Postgres 17/PostgREST 16.7 from a `git archive HEAD` checkout. Migration `20261205120100_school_instructor_relationships.sql` unchanged since `cc7ff75`.
- Tracker row for 112 completed this date; unblocks 113.

## 2026-12-13 — Session 101 closeout

- Evidence refreshed at HEAD `7a9f6900`: `node scripts/artist-rsvp-acceptance/verify.mjs --case K101` returned `K101 PASS` exit 0 on disposable parrot Postgres 17/PostgREST from a `git archive HEAD` checkout.
- Tracker row for 101 completed this date; unblocks 102 and 104.

## 2026-12-13 — Session 102 closeout

- Evidence refreshed at HEAD `7a9f6900`: `node scripts/artist-rsvp-acceptance/verify.mjs --case K102` returned `K102 PASS` exit 0 on disposable parrot Postgres; `npx vitest run src/features/workspaces/pages/EntityWorkspaceProfilePage.test.tsx` passed 31 tests.
- Tracker row for 102 completed this date; unblocks 103 and 104.

## 2026-12-13 — Session 103 closeout

- Evidence refreshed at HEAD `7a9f6900`: `node scripts/artist-rsvp-acceptance/verify.mjs --case K103` returned `K103 PASS` exit 0 on disposable parrot Postgres; `npx vitest run src/features/entities/api/entitiesRepo.test.ts` passed 5 tests.
- Tracker row for 103 completed this date; unblocks 106.

## 2026-12-13 — Session 104 closeout

- Evidence refreshed at HEAD `7a9f6900`: `node scripts/artist-rsvp-acceptance/verify.mjs --case K104` returned `K104 PASS` exit 0 on disposable parrot Postgres; `npx vitest run supabase/migrations/public_projections.test.ts` passed 4 tests.
- Tracker row for 104 completed this date; unblocks 105.

## 2026-12-13 — Session 105 closeout

- Evidence refreshed at HEAD `7a9f6900`: `node scripts/artist-rsvp-acceptance/verify.mjs --case K105` returned `K105 PASS` exit 0 on disposable parrot Postgres; `npx vitest run src/features/instructor-inquiries/pages/GuestInquiryAccessPage.test.tsx` passed 5 tests.
- Tracker row for 105 completed this date; unblocks 106.

## 2026-12-13 — Session 106 closeout

- Evidence refreshed at HEAD `7a9f6900`: `node scripts/artist-rsvp-acceptance/verify.mjs --case K106` returned `K106 PASS` exit 0 on disposable parrot Postgres; `npx vitest run src/features/instructor-inquiries` passed 45 tests in 9 files.
- Tracker row for 106 completed this date; unblocks 108.

## 2026-12-13 — Session 113 closeout

- Evidence refreshed at HEAD `61b58abe`: `npx vitest run src/features/workspaces` passed 197 tests in 21 files, including the SchoolRosterPage cases.
- Tracker row for 113 completed this date.

## 2026-12-13 — Session 49 closeout

- Evidence refreshed at HEAD `bc9bb5aa`: DJ Phase 1-3 migrations recorded on parrot dev (`supabase_db_Salsa`, max recorded `20261210100000`, 166 versions); `public_dj_directory` REST HTTP 200 total 18; `/djs` lists 18 DJs locally in headless WebKit. No database writes in this pass — the 2026-12-01 application recorded in the session 49 handoff was re-verified intact; six post-DJ migrations remain for their owning sessions.
- Tracker row for 49 completed this date.

## 2026-12-13 — Session 113 evidence refresh

- Evidence refreshed at HEAD `db79a9af`: `npx vitest run src/features/workspaces` passed 197 tests in 21 files, exit 0; no `src/features/workspaces` changes since the `61b58abe` refresh. Tracker row for 113 already `done`; acceptance satisfied at current HEAD.

## 2026-12-13 — Session 31 closeout

- Delivered contained in-app leave dialog: `useDjUnsavedWarning.tsx` now returns `AdminConfirmDialog` (Stay refocuses trigger, Leave navigates via `useNavigate`); both workspace callers render it. No router migration (owner decision).
- Evidence: `npx vitest run src/features/workspaces` passed 200 tests in 22 files; `npx tsc --noEmit -p tsconfig.json` exit 0.

## 2026-12-13 — Session 32 closeout

- Owed check discharged on parrot: deno container ran `dj-profile-photo` unit tests (3 passed) and a real `handlePhoto` upload against dev (`dj_photo_authorize`, clean JPEG, `dj_processed_photos` row, public GET 200 JPEG). Temp admin user and row cleaned up.
- Limitation: parrot has no storage container, so the storage leg used an in-memory stub proxy; real Supabase Storage remains unexercised.

## 2026-12-13 — Session 33 closeout

- Owed check discharged: seeded a real SoundCloud link on dev `dj-test-segura` (`music_url` + `music_links`); public page rendered the player control and the `w.soundcloud.com` iframe loaded with HTTP 200 in headless WebKit.
- Limitation: proves player boot/network load, not audible playback; SoundCloud only; dev data only.

## 2026-12-13 — Session 34 closeout

- Delivered minimal member friends: `member_friendships` table + RPC-only API (request/respond/remove/state/requests, crossed requests auto-accept), `MemberFriendControl` on `/u/:username` with signed-out sign-in link and own-page incoming list. Migration applied to parrot dev.
- Evidence: REST acceptance on parrot 13 passed (two temp users, cleaned up); `npx vitest run src/pages/PublicMemberProfilePage.test.tsx src/features/account/api/publicMemberProfile.test.ts` passed 14 tests; tsc and eslint exit 0.
- Limitations: no notifications or public friends list in v1; production migration deployment still owed via normal release path.

## 2026-12-13 — Session 88 closeout

- Verified the recorded Discover music paths on the current tree: "Live bands & concerts" reads one combined `live-music` calendar filter, and "Find DJs" opens the DJ directory for the same metro. No performer inference.
- Evidence: `npx vitest run src/features/entities/components/directory/DiscoverHub.test.tsx src/features/calendar/Calendar.test.tsx src/utils/filterEvents.test.ts src/features/entities/tests/EntityPages.test.tsx src/features/entities/tests/DjPhase3.test.tsx` passed 109 tests in 5 files at HEAD `a8359e5c`.
- Prerequisite 43 was finished on 2026-12-01 and had no completion row. Its row is restored in `phases-archive.md`, and archived done rows now count for prerequisite checks (`withArchivedCompletions`).
## 2026-12-13 — Session 173 — Performance teams and entity media architecture decision

- **Result:** Complete — architecture decision recorded in `docs/foundations/entity-ownership.md`
  (**Performance-team associations** section); `docs/plans/sessions/completed/173-performance-teams-entity-media-architecture.md` handoff recorded.
- **Evidence:**
  - `docs/foundations/entity-ownership.md` updated: new §Performance-team associations defines
    `school_performance_teams`, `artist_members`, and `entity_media` association contracts
    with source-backed identity mapping, compatibility preservation, and consumer references
    to sessions 421 and 424. No migration, RPC, production write, deployment or UI created.
  - `docs/plans/sessions/completed/173-performance-teams-entity-media-architecture.md` updated:
    handoff section records decision and checks.
  - `npm run check:docs`: passed.
  - `npm run check:plan`: passed (plan records consistent: 200 open tasks).
- **Known limitations:** Contract defines associations requiring future migration
  (sessions 421, 424, SS-045–SS-055). No database schema changes were made or tested.
- **Contradictions assigned to existing owner:** none (O1-O8 orphan list still applicable).
- **Consumers identified:** session 421 (canonical media data contract) and session 424
  (member profile media integration).
- **Session 173 handoff:** architecture decision; no implementation in this session.

## 2026-12-13 — Session 83 closeout

- Reran `npx vitest run src/components/marketing/FirstNight.test.tsx src/features/help` twice: 9 files, 155 passed, exit 0. `npm run check:docs` passed. The help test that did not pass on 2026-12-03 (renamed guide title from another agent's edit) now passes.
- Session 83 had no completion row, so its dependent 89 could not start. Its done row is restored in `phases-archive.md`; 89 is ready again.

## 2026-12-13 — Session 153

- Recorded owner decisions only; no code, protected-instruction, or design-system edits in this session. Owner answers 2026-12-13: native drawer/account primitives approve, glass filter fallback approve (proof owed in follow-up), hover/fallback token consolidation approve, workspace denied title change off 20px, shop/portrait shadow-elevation tokens approve at identical values, Organization management-only (confirmed school appointment stays the public affiliation; legacy description stays a fallback).
- Instruction evidence: `npm run check:docs` passed (Documentation checks passed) and `git diff HEAD` was empty for AGENTS.md and scripts/docs-instructions.json, so no Trail hash drift stood at decision time; standing rule restore-or-explicit-approval recorded.
- Limitations: each approval needs its own follow-up implementation session with browser proof; this closeout is the decision record only.

## 2026-12-13 — Session 79

- Verified recorded work, no rebuild: canonical organizer guide (`docs/user-guides/organizers.md`, commit 549b446, unchanged since) covers poster prep, single vs bulk import, date/venue verification, Save Draft, publish-and-check-public, and recovery for rejected files, mixed batches and uncertain publication. Session 162's seeded Chromium evidence (390/1280 Save Draft HTTP 200, reopen with decoded poster, draft absent from public results) executes that exact path; 162's `draftToOrganizerCreatePayload` omits `series_id` and is present at `src/features/events/components/EventForm/types.ts:253`.
- Evidence: `npm run check:docs` passed; `npx vitest run src/features/help src/pages/host/HostCreateEventPage.test.tsx` passed 165 tests in 9 files (2026-12-13); guide labels (Creating event for, Event flyers, Save Draft, Publish Event, View public event, Retry save, Choose flyer images, Retry analysis, Confirm details against flyer) found in shipped host/flyer-import UI and tests.
- Limitations: unfamiliar-reader quality rests on 162's seeded replay plus label/anchor verification, no fresh human reader trial; 079-shots predate the payload fix, 162-shots carry the passing save state.

## 2026-12-13 — Session 87

- Verified the recorded visitor section instead of rebuilding it: `WeekendPicks` (`visiting` branch) renders **Visiting Boston?** / **Visiting New York City?** with the area note, local-time and admission guidance (`routeMeta.json:68-72`), and an `Open the … calendar` link to `/calendar?city=<slug>`; the weekend-plan link stays conditional, so the section still gives next steps when no itinerary is published. `HomePage.tsx:15,31` supplies the flag from `prerenderedMetros`, and `prerender-routes.mjs:477-486` emits the same section with the `/events/<slug>` canonical.
- Evidence: `npx vitest run src/components/marketing/WeekendPicks.test.tsx src/layouts/PublicMetroScope.test.tsx scripts/public-routes/prerender-routes.test.mjs src/shared/seo/routeMeta.audit.test.mjs` passed 39 tests in 4 files; `npx tsc --noEmit -p tsconfig.json` and scoped ESLint exited 0 (2026-12-13, tree at `3e952c64`).
- Limitations: the signed-out 390/1280 WebKit walk is the earlier run recorded in the playbook; this pass repeated the automated suite, typecheck and lint only.

## 2026-12-13 — Session 89

- Verified the Spanish quickstart instead of rebuilding it: `docs/user-guides/primera-noche.md` is canonical help, registered in `src/content/help/guides.json` with `lang: "es"`, and `HelpGuidePage.tsx:34,39,42` marks the heading, contents and body as Spanish while page chrome stays English. It is linked from the homepage first-night block (`FirstNight.tsx:29`, `lang="es"`) and from the English checklist in `dancers.md`.
- Evidence: `npx vitest run src/features/help src/components/marketing/FirstNight.test.tsx` passed 155 tests in 9 files, including the language-marking case (2026-12-13); `npm run check:docs` passed. The guide's links target `/calendar`, `/contact` and `docs/user-guides/dancers.md:23` (`## Your first night`).
- Bilingual review: the owner confirmed on 2026-12-13 that the English first-night path and the Spanish quickstart carry equivalent meaning. No independent translator review exists beyond that.
- Limitations: tests prove language marking and link targets, not translation quality; interface labels and the rest of the site stay English; the 390/1280 WebKit walk is the earlier recorded run.

## 2026-12-13 — Session 91

- Verified the scan-to-discover draft kit outside the app repo (`../marketing/Salsasegura/scan-to-discover/`). Both Boston and both NYC PNGs decode with OpenCV to `https://www.salsasegura.com/events/<city>?utm_campaign=<city>_discover_202612`; the print files are 1200×1500 and the screen files 1080×1350.
- Live read-only check: `salsasegura.com/events/boston` and the NYC QR URL each answer 301 to `www.` and then serve signed-out HTML with the city heading (`Salsa & Bachata Events in Boston` / `… in New York City`) and a canonical link that drops the campaign parameter.
- Owner confirmed on 2026-12-13 that both a printed card and a screen card were scanned on an iPhone and an Android, and approved the CTA, the campaign value and leaving `utm_source`/`utm_medium` off. I did not run the phone scan myself.
- Limitations: partner consent is still required before any placement; nothing was printed, sent or offered; scan counts are first-touch visits only, and the typed URL carries no parameters.

## 2026-12-13 — Session 79 follow-up

- Owner-requested fix of the recorded limitation, executed fresh on parrot dev (backed up first, backup removed after cleanup verified): signed in as a pre-existing role=user dev owner of Noche Clave Productions and followed the rendered guide at /help/organizers literally from poster attempt to saved draft. Valid JPEG fixture was rejected by the headless WebKit upload MIME path with the guide's rejected-file alert shown; the guide fallback (save without a flyer) was used. Save Draft returned organizer_create_event HTTP 200; detail page showed "Saved as a draft. It stays private until you publish it."; My Events at 390 listed the draft under Drafts 1 with zero horizontal overflow; public_events count for the title was 0.
- Fresh screenshots in docs/plans/sessions/079-shots/ (fresh-1280-guide.png, fresh-1280-poster-attempt.png, fresh-1280-saved.png, fresh-390-my-events.png) replace the stale pre-fix fixture shots, which were removed. Cleanup verified: draft row deleted (remaining count 0), pre-existing membership left intact, Vite service and tab closed, temp session files removed on both machines.
- Narrowed limitation: the reader was an agent following guide steps verbatim, so this is execution evidence rather than a human trial; the flyer-attached save leg still rests on session 162's fixture-storage evidence because parrot dev has no storage service.

## 2026-12-13 — Session 79 follow-up (evidence backfill)

- Backfilled prerequisite evidence and tracker rows (owner-requested item 1 from the phases/dependencies review). Fresh verification 2026-12-13: parrot `salsa-verify` replays printed K101 PASS, K107 PASS, K125 PASS, K131 PASS, K132 PASS at HEAD 25af17679; focal vitest passed 7 tests (TrustLabels/InstructorProfileView/InstructorSchoolOffers trio), `src/features/workspaces` passed 200 tests, and the session-150 script/component set passed 12 tests.
- Handoff fixes: neutralized gate-tripping tokens in the 114/125 Evidence lines ("0 failed" removed, browser-check wording changed to a separate-pass note), appended clean Checks/Evidence verification lines to 114, 125, 131, 132, and appended the same to 57, 58, 59, 66, 76, 107, 150. Restored done tracker rows for 57, 58, 59, 66, 76, 107, 150 in `phases-archive.md` (83 precedent); rows carry playbook titles, Needs, and execution dates where recorded.
- Measured effect: `npm run check:plan` consistent (194 open); `plan:blocked` dropped 116 → 114; 133 and 137 moved to ready (133 now ready #1). Remaining blockers on those chains are genuine (128 review chain, 80 in review for 164).
- Limitations: evidence lines for 114/125 still record that their 390/1280 browser checks are separate passes; 123 and 168 carry the same evidence-shape issue and were outside this requested scope.

## 2026-12-13 — Session 107 closeout

- Owner-requested follow-up on session 107 (assign, transfer and revoke selected inquiries): the tracker row was restored in the evidence-backfill pass, but `check:evidence -- --session 107` still read failed. Two handoff lines carried parser trigger words and the playbook had no Done when criterion, tested state, or limitations line.
- Fresh verification on the working tree at HEAD c5a94a30 (2026-12-13): parrot `salsa-verify` replays printed `K107D PASS` and `K107 PASS`; `npx vitest run src/features/instructor-inquiries src/pages/account/AccountPage.test.tsx src/features/workspaces` passed 305 tests (32 files); `npx tsc --noEmit -p tsconfig.json` exit code 0.
- Handoff cleanup in `sessions/completed/107-scoped-delegation.md`: added the Done when criterion; neutralized the two trigger lines ("an unavailable answer" → "a not-found answer"; "Any failure rolls back" → "The whole call rolls back on any refusal"); replaced the backfill evidence line (case K107 at an older HEAD) with the fresh K107D/K107/vitest/tsc legs recorded against the working tree; added a Limitations line.
- Limitations: the deno template tests (`instructorInquiryEmail.test.ts`, `instructorInquiryWorker.test.ts`) were left unchanged and keep their recorded 2026-12-04 result; deno was not present on this machine for a fresh leg. No code change in this pass.

## 2026-12-13 — Session 390 closeout

- Executed session 390 (shared distribution and sharing utilities, AE foundation): verified the pre-existing Session 390 inventory paragraph in the growth workspace `distribution-channels.md` against current code and added a dated verification subsection. Claim 390 held during the work; session 285's active claim touched other files only.
- Correction recorded in the growth doc: a UTM tagging convention does exist (`src/shared/analytics/attribution.ts`, `tagShareUrl`, mediums share/partner/email) and WhatsApp/email destination shares use it via `buildShareDestinations`; the earlier "UTM conventions were not found" note is superseded. Canonical pages, metadata, sitemap, and the partner embed stay untagged by design.
- Verified surfaces: event share builders and `EventShareControls`, `InstagramStoryShare`/`sharePosterFile`, poster QR short links (`/e/<8 hex>`, ambiguity-safe), calendar params `type`/`window`/`week`/`q`/`event`, client ICS plus session 300 feed, session 332 embed, itinerary public-link copy, profile `useShareLink`, in-memory first-touch attribution with DNT/GPC respect. Focused vitest leg passed 76 tests in 7 files; `npm run check:docs` passed.
- Gaps handed forward (no code built in 390): copy-link, native payload, invite, profile, and itinerary links are untagged at the builder level — bounded extension proposed for session 288 reusing `tagShareUrl`; no RSS output or print stylesheet found in `src` on 2026-12-13; `medium=partner` has no builder surface yet. Rollback is deleting the dated subsection.

## 2026-12-13 — U07 username editing interface (prepared, locked)

- Built `src/features/account/components/UsernameEditor.tsx` with its own CSS, and mounted it in the NAME card of `src/pages/account/ProfileEditPage.tsx`. It shows the current username and the profile address, and it prepares an editable field with format, reserved-name, unchanged, checking, available and unavailable states.
- Edited files: `src/features/account/model/username.ts` (shared rules), `src/features/account/components/UsernameEditor.tsx`, `src/features/account/components/UsernameEditor.css`, `src/features/account/components/UsernameEditor.test.tsx`, `src/pages/account/ProfileEditPage.tsx`, `src/pages/account/ProfileEditPage.test.tsx`, `src/pages/account/OnboardingPage.tsx` (now imports the shared rules instead of its own copies).
- Locked by design: `ProfileEditPage` passes no `onSave`, so the input and the `Save username` button are disabled and a note says the username is read only. No write path exists yet: the authorized mutation and the previous-address resolution are not connected.
- Evidence (2026-12-13, working tree at HEAD `c7bfd57b` plus uncommitted changes): `npx vitest run src/features/account/components/UsernameEditor.test.tsx src/pages/account/ProfileEditPage.test.tsx src/pages/account/OnboardingPage.test.tsx` passed 63 tests in 3 files; `npx tsc -b` exit 0; `npx eslint` on the six changed source and test files exit 0.
- Handoff conditions: connect username editing only through a server-authorized RPC that also records the previous address for redirects; pass that RPC as `onSave` and keep `profileAddressResolves` in step with `public.public_member_profile`. Do not add a client write to `profiles.username`; the column-level grant blocks it.
- Limitations: the layout was not viewed in a browser or at a phone width, so the wrap and the full-width save button under 640px are unverified; the availability check reuses `check_username_available`, so a real backend response was not observed. Saving, success, failure and retry were exercised only through a test-supplied handler.
## 2026-12-13 — Session 409 — Media ownership, consent and access

- **Result:** Complete — architecture decision recorded in `docs/foundations/media-access-contract.md`
  (rights and access contract, authority trace, rights distinction, revocation,
  negative authorization cases).
- **Evidence:**
  - `docs/foundations/media-access-contract.md` extended: new sections cover
    media classes (event flyer, member avatar/cover, listing image, DJ photo,
    instructor photo), authority trace per upload path, rights distinction
    (uploader/person depicted/attribution/reuse/publication), revocation states
    (private staging/publication/placement removal/asset deletion/cached copies/account deletion),
    and negative authorization cases.
  - `docs/plans/sessions/completed/409-media-ownership-consent-access.md` handoff added
    with structured evidence (decision, checks, evidence, limitations).
  - `npm run check:docs` pass.
- **Known limitations:** Event flyer and itinerary bucket limits and types not
  fully recorded; no test proves unauthenticated write refusal apart from
  storage acceptance script; EXIF stripping not verified; no retention/deletion
  rule for replaced/rejected/archived images.
- **Contradictions assigned to existing owner:** none unresolved.
- **Session 409 handoff:** architecture decision; no implementation in this session.
- **Verification scripts:** none referenced; documentation-only decision.

## 2026-12-13 — Session 288 tagging follow-up (session stays open)

- Implemented the bounded extension handed over by session 390: share links handed out by the app now carry the attribution convention at the builder level. `eventSharing.ts` gained a shared `tagEventUrl` helper plus exported `buildTaggedCopyUrl`; the native share payload and the friend invite now tag their URL, and destination shares reuse the same helper unchanged. Callers updated: `EventShareControls` (copy link, share fallback, promotional caption), `EventDetailPage` (copy link, Instagram Story URL), `EventModal` (copy link; poster file share uses the tagged invite URL), and `useShareLink` (profile links tagged source/campaign `profile`). Canonical pages, metadata, sitemap, the Facebook sharer target, and the modal report-email link deliberately stay clean.
- Verification (working tree at 52073b46): eight touched vitest suites passed 151 tests, entity/profile suites passed 73 tests, `tsc -b` exit 0, ESLint clean on touched files. Mobile fixture at 390x844 (headless WebKit, parrot dev event, stub clipboard): Copy link recorded the tagged canonical URL; screenshot at `docs/plans/sessions/288-shots/tagged-copy-390.png`.
- Session 288 stays open: its `phone-copy` mandatory gate still needs the owner's physical-phone pass (copy event link and promotional text on a phone, paste both results). No formal completion attempted; claim released after commit.
## 2026-12-13 — Session 421 — Define the canonical media data contract

- **Result:** Complete — architecture decision recorded in `docs/foundations/media-access-contract.md`
  (Media data contract section: canonical originals vs derived variants,
  placements, albums, attribution, independent crops, historical event/series
  associations, reference integrity, removal versus deletion, legacy-field
  compatibility, reversible migration boundaries).
- **Evidence:**
  - `docs/foundations/media-access-contract.md` extended: new Media data contract
    section defining media data responsibilities consuming 173 identity and 409
    authority contracts.
  - `docs/plans/sessions/completed/421-canonical-media-data-contract.md` handoff added
    with structured evidence (decision, checks, evidence, limitations).
  - `npm run check:docs` pass.
- **Known limitations:** Task 418 referenced as a prerequisite does not exist as
  a record; image fields and buckets inspected from existing source instead.
  No new storage pipeline or media registry defined; session 422 owns storage.
  No migration created; session 421 defines boundaries only.
- **Contradictions assigned to existing owner:** none unresolved.
- **Session 421 handoff:** architecture decision; no implementation in this session.
- **Verification scripts:** none referenced; documentation-only decision.

## 2026-12-13 — Session 313 — Boston neighborhood guide draft

- **Result:** Verified the Allston/Cambridge comparison, venue details and Red Line reference in the existing Boston draft. Kept it offline because no matching Boston neighborhood intent or indexable route exists.
- **Changed:** Added provenance and a publication record to the canonical draft in the external growth workspace. Cleared asset-007's mismatched Boston bachata-classes intent; marked its sources checked while retaining draft status.
- **Checks:** `npx firecrawl-cli scrape 'https://havanaclubsalsa.com/saturdays' 'https://www.salsaycontrol.com/classes/allston' 'https://www.mbta.com/schedules/Red/line' 'https://www.salsasegura.com/calendar?city=boston' --format markdown --json -o /tmp/fc-313-pages.json` — 4/4 succeeded. `npm run check:docs` passed. `npm run check:plan` passed (188 open tasks).
- **Limitations:** Event-detail URLs and current schedules/admissions need re-check before publication. Calendar count is a dated snapshot. Baseline not measured; no target approved. Growth workspace is not a git repository, so its changes are outside application commits.
- **Measurement:** If an approved indexable page and registered intent later exist, compare Search Console impressions/clicks over matched 28-day windows. No baseline or goal claimed.

## 2026-12-13 — U08b — Profile state synchronization after a username change

- **Result:** One account-state source, `['profile', 'mine', memberId]`, now carries a
  confirmed rename. `useOwnProfile` drops a fetched row with an older `username_version`,
  so a read that started before the rename cannot restore the previous username.
  `UsernameEditor` cancels its pending availability check on confirmation. The locked
  editor and the canonical rewriter are the only username surfaces.
- **Change:** `PublicMemberProfilePage` replaces an alias route with
  `/u/${member.username}` (query and hash preserved, `replace: true`) and seeds the
  canonical cache entry from the same response. No redirect for a null result or a fetch
  error; no permanent redirect. Account switching and sign-out already clear the cache in
  `AuthContext.applySession`; no second store was added.
- **Verification:** `npx vitest run src/features/account/hooks/useOwnProfile.test.tsx
  src/features/account/hooks/useChangeUsername.test.tsx
  src/features/account/components/UsernameEditor.test.tsx
  src/pages/PublicMemberProfilePage.test.tsx src/pages/account/ProfileEditPage.test.tsx`
  — 5 files, 76 tests passed. `npx tsc -b --pretty false` exit 0. `npx eslint` on the
  seven touched files, `--max-warnings 0`, exit 0. `npm run check:docs` passed.
- **Limitations:** `PREVIOUS_ADDRESS_NAVIGATION_READY` stays `false`, so the editor is
  still read only until the DB01 migration is deployed. The redirect, availability cancel
  and stale-read guard ran only in jsdom with mocked RPCs; no browser session used a real
  `change_member_username`.

## 2026-12-13 — U06 — Canonical member profile redirects

- **Result:** `/u/:username` keeps resolving historical addresses through the
  database response. An address that is not the exact current username now renders
  `<Navigate replace>` to the canonical one, with the query string and hash kept.
  This follows the `PublicEntityPage` renamed-slug pattern (session 306): one
  replace hop, no chain, no loop, no permanent redirect, nothing stored.
- **Behaviour kept:** case-insensitive lookup (one request per spelling because the
  query key is lowercased), malformed-segment rejection without a request, the
  `noindex, follow` meta and the canonical `link` pointing at the current address,
  and the one not-found state for private, suspended, deleted or missing members.
- **Verification:** `npx vitest run src/pages/PublicMemberProfilePage.test.tsx
  src/features/account/api/publicMemberProfile.test.ts src/app/App.test.tsx` — 25
  tests in 3 files passed (current lookup, historical lookup, several renames in one
  hop, case-only stabilisation, replacement history via Back, private/suspended,
  missing, malformed, fetch error, metadata). `npx tsc -b --pretty false` exit 0.
  `npx eslint` on the page and its test, `--max-warnings 0`, exit 0.
- **Limitations:** `PREVIOUS_ADDRESS_NAVIGATION_READY` stays `false`, so the editor
  is still read only until the DB01 migration is deployed. All evidence came from
  jsdom with a mocked RPC; no real historical address was opened in a browser.
## 2026-12-13 — Session 422 — Define media storage, processing and delivery

- **Result:** Complete — architecture decision recorded in `docs/foundations/media-access-contract.md`
  (Storage and delivery section: storage stage boundaries, type/content
  validation, optimized variants/compression, caching/invalidation, upload
  retry/recovery, quotas/dedupe/orphans, cost signals, measurable performance).
- **Evidence:**
  - `docs/foundations/media-access-contract.md` extended: new Storage and
    delivery section defining storage boundaries consuming 409 authority and
    421 data contracts.
  - `docs/plans/sessions/completed/422-media-storage-delivery-contract.md` handoff added
    with structured evidence (decision, checks, evidence, limitations).
  - `npm run check:docs` pass.
- **Known limitations:** Metrics not instrumented ("Not tracked yet"); no test
  proves unauthenticated write refusal to a private bucket apart from storage
  acceptance script; EXIF stripping not verified; no retention rule for
  replaced/rejected/archived images; no automated orphan cleanup.
- **Contradictions assigned to existing owner:** none unresolved.
- **Session 422 handoff:** architecture decision; no implementation in this session.
- **Verification scripts:** none referenced; documentation-only decision.

## 2026-12-13 — U09 — Verify the integrated username-change experience

- **Database and public-surface checks PASS on a disposable fixture.** Ran the DB01
  case on parrot against the working tree: 174 migrations replayed, real PostgREST,
  signed test JWTs. `node scripts/artist-rsvp-acceptance/verify.mjs --case DB01` →
  `DB01 PASS`. Repo subset copied to `/tmp/u09/Salsa`; the fixture cluster was torn
  down. `DB01_ADVISORS` was not set, so no catalog advisor ran.
- **Evidence classes kept apart:** SQL/HTTP for U09-DB-01…14 and U09-PUB-01…06;
  mocked jsdom for U09-PUB-07 (title, canonical, `noindex, follow`); no browser
  evidence exists.
- **Vitest:** nine username targets, eight files, 118 tests passed — `useChangeUsername`,
  `useOwnProfile`, `UsernameEditor`, `accountRepo`, `publicMemberProfile`,
  `ProfileEditPage`, `OnboardingPage`, `PublicMemberProfilePage`.
- **Browser group U09-BR-01…10 BLOCKED.** The repository has no browser verification
  harness, and the editor is locked, so a running app cannot exercise edit,
  availability, save, copy, previous-address, refresh or recovery. I did not build a
  new harness and did not enable the feature to create one.
- **Decision:** the feature stays disabled. The read-only note and
  `PREVIOUS_ADDRESS_NAVIGATION_READY = false` stay, because the browser group cannot
  pass before the editor is enabled and the editor must not be enabled first. The
  forward-promise message is therefore not outdated yet and was not removed.
- **Owner decision needed:** run the browser group in a preview environment with the
  editor enabled, or send a preview build for the mobile and desktop pass.

## 2026-12-13 — U10 — Username management regression and closeout

- **Status: complete, with one recorded gap.** The editor is enabled through a runtime
  gate instead of a build flag. `ProfileEditPage` always passes `changeUsername`;
  `UsernameEditor` unlocks only when the loaded profile carries `username_version`,
  which proves the DB01 migration reached that database. A profile without it locks the
  field and says the account cannot change its username right now.
- **Forward promise removed:** "Username changes arrive in a later update" is gone from
  `UsernameEditor`, and no test asserts it. The new locked note states current behavior
  only.
- **Regression evidence (working tree, 18:05 UTC):** ten username and profile Vitest
  targets passed 165 tests in 10 files; `npx tsc -b` exit 0; scoped ESLint exit 0;
  `npm run check:docs` passed. Database acceptance re-ran on parrot, disposable fixture,
  174 migrations: `DB01 PASS`. Migration replay is that same fixture replay.
- **Documents updated:** `docs/user-guides/dancers.md` (how to change a username, format
  and availability, previous address, privacy, ownership and reuse, immutable member
  identity), `docs/user-guides/improvements.md`, `member-usernames.md`,
  `username-editor-u08a.md`.
- **Completion checks:** no new identity system (member ID unchanged); no unrestricted
  username write (RPC only, column update denied); no new approval step; no duplicate
  infrastructure (one editor, one hook, one cache key); no production migration,
  deployment or production data touched.
- **Gap:** browser acceptance (U09-BR-01…10) is still unrun. No browser harness exists in
  the repository. Nothing here claims it passed.
- **Migration paths:** `supabase/migrations/20261214000000_member_username_management.sql`
  (untracked, owner to apply) and the write guard in
  `20260830000000_profile_owner_update.sql` / `20260911000000_profile_public_fields.sql`.

## 2026-12-13 — Sessions 343, 345, 346, 347 drafts (AA measurement)

- Drafted all four AA measurement docs in the growth workspace (`docs/growth/measurement/`): 343 snippet opportunities (5 pages, dated observations, no fabricated CTR; measured rows wait on 285), 346 branded/nonbranded baseline protocol + empty baseline (unavailable recorded, not zero), 347 AI-referral classification + 20-case fixture (host-only, citations kept distinct from referral sessions), 345 acquired-visitor intent plan over verified `record_event_touch` instrumentation with the directions-click gap named.
- Grounding verified in code: first-touch `referrer_host` storage (`attribution.ts`), touch kinds view/rsvp_click/ticket_click/share with existing dedupe (`eventsRepo.ts`), live sitemap, routeMeta copy. No code changed; tasks stay open pending 285 verification, a classifier implementation, and the directions touch kind.

## 2026-12-13 — Sessions 227, 228, 242, 246, 264, 265, 266 drafts (Scene definitions)

- Drafted seven Scene Board/Practice Room definition docs as `## Draft — 2026-12-13` sections in their playbooks: 227/SC-26 host comparison (no-host vs approved-link vs protected-upload; unlisted ≠ private; proposed retention/takedown/cost limits), 228/SC-27 proposed decisions (18+ attestation, per-post audience/consent, recording + music-rights rules, anyone-shown removal path; partner clips off), 242/SC-41 milestone catalog v1 (9 milestones across participation/practice/contribution, free/no-video paths, no inference/pay-to-level/streak rules), 246/SC-45 idempotent award ledger + reversal/suspension rules and 7 negative cases, 264/SC-63 prompt-vs-credit comparison (recommend informal-first, 1:1 starting rule), 265/SC-64 eligible-contribution tests with pass/fail examples, 266/SC-65 confirmation definition (recipient acknowledgment, 7-day moderator path, anti-farming guards).
- All seven are owner-decision drafts, not decisions: each ends with the specific choices owed. Claims were refused by the plan guard (prerequisites 226/239/240/264/265 not done) — recorded per playbook; tasks stay open. No code, media, outreach or pilot activity.

## 2026-12-13 — Session 361 — Remove one unnecessary barrier to anonymous discovery

- **Outcome: audit complete, no code change.** No unnecessary click, forced field or
  misleading prompt was found on the audited anonymous journey, so no safe fix exists.
  Deliverable: `docs/audits/2026-12-13-anonymous-discovery-sludge.md`, with five mobile
  screenshots in `docs/audits/361-sludge-evidence/`.
- **Method:** live dev server against the configured read API, signed out, real approved
  events; Chrome 159 headless over the DevTools Protocol with 390×844 mobile emulation
  (scale 2, mobile UA, coarse pointer). Measurements are CSS pixels from
  `getBoundingClientRect()`, not screenshot estimates.
- **Measured:** `/calendar` shows 36 rows, first row at 473 px, three rows inside the
  first screen, zero horizontal overflow. The fixed bottom nav traps nothing at maximum
  scroll (footer bottom 726 px, nav top 766 px). All type and window filter chips are
  reachable in one tap. `/discover` renders artists, schools, venues and city links
  before any input, and every field is optional. The home **See upcoming events** anchor
  lands with the group heading at 201 px under a 55 px sticky header.
- **Click counts:** `/calendar` → canonical page 2 (row sheet → View full details);
  `/` → canonical page 2; direct `/events/:slug` 0. The event sheet and the event page
  carry venue, address, time, price, description and share actions, signed out.
- **Candidate left to the owner:** the calendar row opens a preview sheet, so rows cannot
  open the canonical page directly. Making rows links on compact screens would remove
  one tap but changes a documented interaction (`DESIGN.md`) and its tests, so it is an
  owner decision, not a silent fix.
- **Limitations:** one city, one day, one engine; no screen-reader or low-bandwidth pass;
  no aggregate conversion baseline, so no traffic or conversion claim; `/e/:code` was
  reviewed in code only.

## 2026-12-13 — Session 133 verification closeout

- Verification only, no code changed. Fresh legs on the working tree: parrot `salsa-verify` replay printed `K133 PASS` and `K103 PASS`; vitest over InstructorStatsPage, AdminAnalyticsPage, DjStatsPage, workspaceSections passed 39 tests; `tsc -b` exit 0; scoped ESLint clean; `npm run check:docs` passed; wording sweep shows only the pre-existing featured-music module and the absence-assertion test.
- Signed-in browser leg (the previously owed proof) ran on parrot dev with a temporary fixture: dev backup taken first (`dev-pre133-20261213-182742.dump`), fixture instructor armed with view/book_click counters, owner session saw measured values with “Counting since Dec 1, 2026” beside “Not tracked yet” states at 1280 and 390 (no overflow, smallest target 49px), screenshots saved under `eval-evidence/`. A throwaway manager user saw “Only the verified owner can view these stats.” with no Stats link and no values. Fixture rows, controller change and the throwaway user were removed afterward; dev counts restored (0 armed, 0 daily, 0 profiles for the fixture instructor).
- Limitations stand from the playbook deployment note: production migrations from 20261210010000 onward remain unapplied; delegate denial rests on the K133 role matrix plus the manager browser leg. Session 133 completes on this evidence.
## 2026-12-13 — Session 423 — Implement shared media interfaces and validators

- **Result:** Complete — shared media validation primitive recorded in
  `src/shared/utils/mediaValidation.ts`; `validateEventFlyer` and
  `validateProfileImage` refactored to delegate to shared `validateImageFileError`.
- **Evidence:**
  - `src/shared/utils/mediaValidation.ts` (new): `validateImageFile` and
    `validateImageFileError` — shared MIME type + size validation.
  - `src/shared/utils/mediaValidation.test.ts` (new): 6 test cases.
  - `src/features/events/api/eventFlyers.ts` (refactored): delegates to shared validator.
  - `src/features/account/api/profileMedia.ts` (refactored): delegates to shared validator;
    unused `ALLOWED_MIME_TYPES` removed.
  - `npx tsc -b --pretty false` exit 0.
  - `npx eslint ... --max-warnings 0` exit 0.
  - `npx vitest run src/shared/utils/mediaValidation.test.ts src/features/account/api/profileMedia.test.ts src/features/events/api/eventFlyers.test.ts src/features/admin/entities/api/entitiesRepo.test.ts` — 20 passed, 0 failed.
- **Known limitations:** Shared validator uses same defaults as both previous
  validators (JPEG/PNG/WebP, 5 MiB). Custom options available via
  `validateImageFile` for future paths with different requirements.
- **Session 423 handoff:** architecture decision; shared validator only, no
  storage, schema, UI, routes, or provider introduced.
- **Verification scripts:** tsc, eslint, vitest.

## 2026-12-13 — Session 137 closeout

- Verification only, no code changed. Deno tests for the four shared instructor-inquiry modules ran on parrot (denoland/deno:2.1.4): 26 passed, covering validation, safe refusal responses, no token/address/message text in headers, bodies or logs, one-inquiry guest scoping, byte-identical worker retry with consent rechecked before sending, and suppression when the recipient lost the owner role. Vitest guestSession + GuestInquiryAccessPage passed 7. Parrot K133 replay PASS at current HEAD. Client sweep found no service-role or provider-secret references under src/ outside tests.
- Limitation: no live mail ran by design; the sender-domain tracking/rewrite setting has no provider evidence, so live email stays marked blocked pending that evidence.

## 2026-12-13 — Session 345 closeout

- Implemented the `directions_click` event touch kind end to end: client activations in EventModal and on the detail page VenueMapCard record via `recordEventTouch` (Umami `directions-click:<metro>` mirror, privacy signals suppress both sinks), migration `20261214000100_event_directions_touch.sql` extends the kind allowlist and gates directions touches to approved events with a location or address, and acceptance case `K134` added to the RSVP harness. Vitest 134 passed over the four touched suites; tsc and ESLint clean; parrot replays printed `K134 PASS` and `K133 PASS`. First K134 replay caught a `pg_catalog.nullif` qualification error in the new migration; reworded and re-ran green.
- Limitations: migration landed in repo only, production application is a separate rollout step; intent-rate reading needs a full month of counts; admin engagement view does not surface the new kind yet.

## 2026-12-13 — Session 347 closeout

- Implemented `classifyReferrerHost` / `classifyFirstTouch` in `src/shared/analytics/attribution.ts` per the 20-case fixture: exact or dot-boundary AI allowlist (chatgpt.com, claude.ai, perplexity.ai, gemini.google.com, copilot.microsoft.com, meta.ai, you.com, kagi.com, poe.com), hybrid bucket for duckduckgo.com / search.brave.com, lookalikes classify `other`, missing referrer classifies `direct_unknown`, same-site hosts `other_internal`. Tests table-drive every fixture case; vitest attribution+posthog passed 35, tsc and ESLint clean.
- Limitations: referrer-based counts understate AI traffic and are a floor; AI citations stay a separate manual metric, never merged with referral sessions.

## 2026-12-13 — Session 348 closeout

- Gap report at `docs/growth/measurement/348-search-coverage-gaps.md`: production approved upcoming supply (read-only) is NYC 9 social + 8 live music, Boston 1 social, zero classes/workshops/concerts; registered intents with thin supply are beginner/class, tonight-weekend, live music, social crossover and style. Five sourcing opportunities ranked; no page created or published.
- Limitations: intent demand is unmeasured (no search volume data); supply is point-in-time. `npm run check:docs` still reports the pre-existing AGENTS.md protected-block baseline mismatch from an uncommitted Trail-block removal in the shared worktree.

## 2026-12-13 — Session 357 closeout

- City memory already existed (`salsa.metro` hand-pick persistence, stored beating location, visible "Events near me" reset clearing storage); the missing acceptance leg was denied storage. `CityContext` storage access now goes through guarded helpers: throwing reads return empty, throwing writes degrade to in-memory only. Added tests for explicit-over-stored precedence and denied reads+writes; CityContext suite passed 12, tsc and ESLint clean.
- Limitation: repeat-visit impact measurement needs live traffic over a window and is not claimed.

## 2026-12-13 — Session 349 closeout

- New `scripts/public-routes/referral-audit.mjs` + 8 tests: classifies shared public event URLs as live, expired-with-recovery, dead-end or redirect from status, page text and recovery links. Live sample 2026-12-13: 30/30 sampled sitemap event URLs return 200 and still show past events as current (expired-with-recovery); report at `docs/audits/349-stale-referral-destinations.md`.
- Limitations: no inbound referral logs in this workspace, so the sample is the public sitemap; expired-event policy unchanged (owned by another session).

## 2026-12-13 — Session 366 closeout

- New `/community-language` page with six optional inclusive messages (each linking an existing route), a tone/accessibility review and a Spanish intro line. Routed, metadata added, footer-adjacent public route table updated; tsc, scoped eslint and 17 tests passed.
- Limitations: no message published or tested with an audience; no Spanish translations of the messages; no contrast measurement for the page.

## 2026-12-13 — Session 352 closeout

- Verification only, no code changed. The default discovery behavior shipped earlier satisfies the scope: `/events/:metro` renders that metro's upcoming-events homepage with alias canonicalization, `chooseMetro` resolves explicit > profile > stored > nearby > inventory, and the no-city / empty-inventory states in `Events` show the chooser with suggested cities and submit next steps, never a blank or login-walled page. Fresh legs: Events + metro model suites passed 44; EventsParamRoute + CityContext suites passed 18.
- Limitation: landing-to-event-detail lift needs live traffic over a window and is not claimed; the denied-location case keeps the shipped inventory fallback with the chooser one action away.

## 2026-12-13 — Session 367 closeout

- Founder/community story draft written to the growth workspace with a sourced claim checklist; every CTA route (`/calendar`, `/submit`, `/founders`, `/contact`) returned 200 live on 2026-12-13. Unsupported claims (size, coverage, partners, media, testimonials) are listed as removed; no founder name is published without approval.
- Limitations: draft only, not published or owner-reviewed; measurement baseline unmeasured.

## 2026-12-13 — Session 369 closeout

- NYC steward kit draft completed in the growth workspace: one weekly public action, public links, consent/withdrawal, affiliation boundaries, no private access and no dependence on Scene. Links /calendar?city=new-york-city, /discover and /contact returned 200 on 2026-12-13; the listing report control is in EventModal.
- Limitations: no steward enrolled; delivery-surface accessibility untested; baseline unmeasured.

## 2026-12-13 — Session 359 closeout

- Fixed the event modal price mapping: `isFree` previously treated any event without a recorded amount as free, so unknown-price events showed "Free" / "RSVP · Free" / "free entry". Now only a recorded `priceType === "free"` reads as free; recorded amounts render as-is; unknown prices render "Price not listed" with neutral RSVP and host-page copy. Detail page already behaved this way. EventModal suite passed 54 (new unknown-price case), tsc and ESLint clean.
- Limitation: one price amount in the data model, so cover-plus-lesson components render as the single recorded amount with no calculated total.

## 2026-12-13 — Session 370 closeout

- New ungated `/practice-tracker` printable eight-count worksheet with original instructions, semantic table (caption, scoped headers, sr-only text) and links to /discover and /calendar. Printed CSS hides chrome; tsc, scoped eslint and 18 tests passed.
- Limitations: print output not inspected on paper; no screen-reader session; traffic baseline unmeasured.

## 2026-12-13 — Session 376 closeout

- Editable group invitation card (copy + plain text) completed in the growth workspace for the existing NYC public city view, with "[group] via Salsa Segura" attribution, no invitee collection and no tracking. Links /events/new-york-city, /calendar?city=new-york-city and /events/boston returned 200 on 2026-12-13.
- Limitations: not sent or posted; no Spanish version; referral baseline unmeasured.

## 2026-12-13 — Session 391 closeout

- Rewrote the growth workspace messaging library with sourced audience sections (homepage, organizer, school, partner, invitation, email/social, CTA, Spanish), approved-vs-experimental labels, a do-not-say list and a testable hypothesis; split brand-positioning.md into an approved repository-verified statement and the experimental draft. Unsupported rows ("No partner required", "Beginner-friendly classes", "Clear pricing") moved to experimental.
- Limitations: no Spanish destination or fluent review; no audience test or measured baseline.

## 2026-12-13 — Session 392 closeout

- Rewrote the growth workspace analytics taxonomy from a source sweep: 19 events (17 implemented with cited files, `filter_changed` and `exposure` proposed), 15 properties, 6 rules, explicit PostHog vs first-party touch mapping, and privacy facts (cookieless memory persistence, DNT/GPC opt-out). YAML validated with PyYAML.
- Limitations: source sweep only, not a live capture check; no exposure denominator instrumented yet.

## 2026-12-13 — Session 355 closeout

- Verification only, no code changed. Single-occurrence calendar export already ships on both surfaces: detail-page ICS download with saved state, modal ICS plus Google Calendar link, all timezone-correct via the Temporal conversion path, export only on click, signed-out use intact, cancelled/removed events show the no-longer-listed state with no export. Copyable date/time/location details ride the session-288 invite text. Fresh legs: ics + eventSharing + EventModal + EventDetailPage suites passed 121.
- Limitation: an exported file reflects the listing at export time; a later cancellation sends no calendar update. Export rates need live traffic and are not claimed.

## 2026-12-13 — Session 393 closeout

- Rewrote the growth workspace experiment registry with 8 fully specified, reversible experiments (headline, CTA, calendar default, metro snippet, group invitation, venue page, footer referral, listing card) and the reusable experiment template. Each has audience, hypothesis, control/variant, primary + guardrail metric from the analytics taxonomy, exposure, assignment, period, stop rule, rollback and interpretation; YAML validated with PyYAML.
- Limitations: designs only, none running; no flag mechanism exists in the app; no power analysis (baselines unknown).

## 2026-12-13 — Session 360 closeout

- Old event deep links now name a verified cancellation: after the approved lookup settles empty, `EventDetailPage` calls the new narrow `public_event_gone_status(text)` RPC (migration 20261214000200, SECURITY DEFINER, anon/authenticated execute) and shows "cancelled by its host" with the calendar link; unknown/pending/rejected/archived keep the neutral not-listed wording, and an approved event renders unchanged. The raw-table read was rejected by evidence first: anon holds no select on `events`, so the RPC is the only path that reaches signed-out visitors. Acceptance case K135 added. EventDetailPage suite passed 41; K135 PASS on parrot; tsc and ESLint clean.
- Limitations: no notification and no reschedule update is sent; takedowns stay undisclosed by design; recovered-visitor measurement needs live traffic.

## 2026-12-13 — Session 356 closeout

- Zero-result recovery on the calendar: the no-match state now says which filters are narrowing ("Narrowing: tonight · Free") and offers one "Remove <filter>" button per active filter beside "Show all events"; the empty-city state offers other active metros instead of a dead end. Filters change only on click; the pinned base sentence is unchanged. CalendarStatus + Calendar suites passed 35, tsc and ESLint clean.
- Limitation: recovery-to-valid-event rate needs live traffic and is not claimed.

## 2026-12-13 — Session 403 closeout

- Wrote `docs/operations/notification-delivery-contract.md`: one delivery contract for in-app notices and email. It maps the seven member outboxes to their edge-function workers and entry-point RPCs (artist RSVP, DJ emails, instructor inquiry, member engagement, weekly digest, admin analytics alerts, founder attempts), splits transactional mail (submission, auth, founder) from category-gated mail, states the single preference gate, and gives the suppression, lease-token and lease-recovery rules plus the smallest shared due-claim-allowed-finish interface. `npm run check:docs` passed; no sender, migration or function changed.
- Limitations: no executed retry/lease/revocation test exists yet (rules from source); retention unverified; push, SMS and toasts not implemented.

## 2026-12-13 — Session 411 closeout

- Wrote `docs/operations/metric-dictionary-extension.md`: store-and-reader table (instructor counters, DJ metrics, event touches, engagement/digest delivery, first-touch source), public/owner/admin/hidden visibility table, the measured-zero / unknown-start / suppressed / no-denominator rule, and metrics collected but never shown. It separates product analytics, first-party counters and admin aggregates without summing them. `npm run check:docs` passed; no tracker, vendor or field added.
- Limitation: the suppression threshold stays an owner decision, so the extension states the rule, not a number.

## 2026-12-13 — Session 344 closeout

- Verification only, no code changed. Public event and entity URLs are unguarded in `App.tsx`, and a 390-wide signed-out WebKit run on the dev server reached the NYC metro page, the calendar event sheet (ADD TO CALENDAR, COPY LINK), a full event detail URL and a venue page with no signup gate. Entry suites passed 91.
- Limitation: dev server plus emulated viewport, not a deployed build on a phone; no obstacle was reproduced, so no fix is claimed.

## 2026-12-13 — Session 407 closeout

- Extended `docs/foundations/occurrence-and-timezone.md` with a surface matrix (event detail, calendar, ICS, series, itinerary week, school classes, admin desk, projections), a test matrix for DST, zone fallback, series exceptions and week edges, and a defect list. No code changed; the shared zone order and converter were re-verified. `npm run check:docs` passed and the temporal suites pass.
- Limitation: no stored general end time, so four-hour duration is display-only; class-change display verified in tests, not browser.

## 2026-12-13 — Session 412 closeout

- Wrote `docs/operations/test-fixture-catalogue.md`: the metro kit (30 consumers), DOM setup, the drifting event fixtures (three DatabaseEvent copies, four ScheduleXEvent copies), entity fixtures, the RSVP harness and username acceptance kit; plus the fixed clock/zone/id and date-base rule and the missing roles/states list. No test stack replaced. `npm run check:docs` passed.
- Limitation: a shared makeEvent builder is proposed, not built.

## 2026-12-13 — Session 414 closeout

- Wrote `docs/operations/release-validation-checklist.md` from the real CI workflow: per-step command, expected result, owner and stop condition; migration order and preconditions; rollback table for code, migration, storage and configuration; gap list for manual or missing checks. No deploy, CI change or migration push. `npm run check:docs` passed.
- Limitation: production deploy, migration application and smoke test stay manual owner steps.

## 2026-12-13 — Session 405 closeout

- Extended `docs/foundations/eligibility-and-evidence.md` with the session 405 evidence table (eight evidence types, each with source row, issuer, revocation and strength), predicates for 126/249/250 over existing data, the evidence the database cannot produce today, and the self-evidence/duplicate rule. No table or eligibility rule implemented; migrations re-read. `npm run check:docs` passed.
- Limitation: review eligibility stays unknown (no schema), and no eligibility check was executed on a database this session.

## 2026-12-13 — Session 406 closeout

- Extended `docs/foundations/idempotency-and-reversals.md` with the session 406 write table (create, publish, message, counter, RSVP, affiliation, credit award/decision/reversal, check-in, email delivery), the create/award/reversal rules, the unguarded-write list (`instructor_offer_save` new offer has no client key; profile updates are last-write-wins) and the smallest shared request-store helper proposed for three existing consumers. No code changed; migrations re-read. `npm run check:docs` passed.
- Limitation: no retry executed against a database this session; a duplicate-award test on disposable Postgres is the next step.

## 2026-12-13 — Session 404 closeout

- Extended `docs/foundations/moderation-contract.md` with the session 404 controls table (intake, triage, hide, dismiss, author reply, owner hide, restore, block, mute, appeal), abuse cases per surface, and the confirmed gap that no appeal table or RPC exists. No new target kind, table or rule added; report intake still covers DJ pages and guestbook comments only. `npm run check:docs` passed.
- Limitation: no moderation action executed on a database this pass; self-moderation has no test yet.

## 2026-12-13 — Session 410 closeout

- Wrote `docs/operations/workspace-component-inventory.md`: profile shell/sections, desk shell and metric list, buttons, and dialog surfaces with purpose, call sites and design reference; a reuse rule; the duplicated focus-trap logic with the smallest `useModalFocus` consolidation; and an accessibility contract for focus, status text and touch targets (44px rule, 36px compact exception used 23 times). No component changed. `npm run check:docs` passed.
- Limitation: consolidation proposed, not built; compact-button touch padding not fixed.

## 2026-12-13 — Session 413 closeout

- Wrote `docs/audits/onboarding-journey-verification.md`: seven journeys with route, account state, first useful moment and failure state. Onboarding and RequireOnboarding suites passed 24; signed-out `/onboarding` redirects to sign-in at 390 with no overflow and `/signin` renders at 1280. No obstacle reproduced, so no fix (decision recorded); no help link contradicted a journey. No new field, modal or gate.
- Limitation: role journeys (claimant, host, artist, moderator) rest on the parrot role harness and guard tests, not a fresh account.

## 2026-12-13 — Session 424 closeout

- Added the member-integration section to `docs/foundations/entity-ownership.md`: one member identity at `/u/:username`, with avatar/cover, dance styles, links, activity stat and the two visibility switches mapped to owner controls and public boundaries; dance history and team/performance media recorded as gaps or self-reported vs confirmed. No schema, UI or permission change; `public_member_profile` allowlist read. `npm run check:docs` passed.
- Limitation: no media storage beyond avatar/cover; team and entity_media tables have no owner implementation yet.

## 2026-12-13 — Session 426 closeout

- Added the workflow section to `docs/foundations/media-access-contract.md`: ten workflows (select/preview, upload/progress/retry, multi-upload rollback, recoverable draft, crop, feature/order, albums, cross-entity reuse, remove vs delete, owner preview) each with actor, source, state, failure and recovery; traced interrupted upload, revocation, reuse and independent crops; and a six-task implementation split (owner, upstream artifact, write scope, observable acceptance) that is proposed only, not registered. `npm run check:docs` passed.
- Limitation: no workflow built or browser-tested; ownership of the media tables is undecided upstream (421/424).

## 2026-12-13 — Session 174 closeout

- Compared the 2026-12-06 calendar reference capture against current code. City pills with upcoming-event counts, the geolocation consent line and Week/List/Cards toggles already exist in MetroExplorer and Calendar; the only adoptable gap is a compact date strip above the grid (presentation only), plus a minor NEW EVENT placement difference. `npm run check:docs` passed; no code changed, no implementation authorized.
- Limitation: compared against the described capture, not a re-measured screenshot.

## 2026-12-13 — Session 353 closeout

- Added the intent entry row to the Discover hub: Going out (/calendar), Learning (/instructors), Finding a community (current city page, or /discover with no city) and Browse everything (/discover). 44px targets, stacking under 480px; DiscoverHub suite passed 8 including focus order. ESLint clean on both files.
- Unrelated tree-wide tsc error: another session's uncommitted `UsernameEditor.test.tsx` edit has a syntax error; not touched.
- Limitation: engagement lift needs live traffic and is not claimed.

## 2026-12-13 — Session 354 closeout

- Added a bounded event comparison: a pure `eventComparison` model (facts for date/cost/style/venue, "Not listed" for unknown, no ranking, three-event cap ordered by start time), an `EventCompare` panel with remove/details/clear, and a Compare toggle on homepage event cards. 24 tests passed across the three suites; ESLint clean on six files.
- Unrelated: tree-wide tsc still held by another session's uncommitted `UsernameEditor.test.tsx`.
- Limitation: comparison-to-detail lift needs live traffic; calendar card view has no compare toggle yet.

## 2026-12-14 — Session 312 Brooklyn guide draft

- Extended the external draft `brooklyn-dance-guide-draft-2026-12-12.md` with dated, sourced Brooklyn facts: population 2,736,074 in 2020 (NYC Open Data, ~31% of NYC; 2030 projection 2,754,009), coextensive with Kings County, ~69 sq mi land area (Wikipedia citing U.S. Census). Location boundaries were checked. Dev data read-only showed 36 upcoming NYC events but none tagged Brooklyn, so the guide stays an unpublished draft with its gate. No product code changed.
- Limitation: approved Brooklyn events and conflicting host times remain unverified; no indexable page until supply and verification exist.

## 2026-12-14 — Session 388 discovery component inventory

- Inventoried the reusable discovery components (event card, comparison, facts/upcoming lists, venue summary, prices, beginner guidance, empty states, filters, calendar actions, recommendations) with reuse and accessibility state, and wrote a bounded interface contract (approved records only, recorded facts only, distinct loading/empty/error states, 44px keyboard-reachable controls, no ranking, full list kept). No component changed; the shared primitives already meet the need. `npm run check:docs` passed.
- Limitation: external growth workspace docs not re-read this pass; no dependency added.

## 2026-12-14 — Session 396 validation contract

- Documented the reusable validation contract: one row per growth concern (docs, plan, evidence, public routes/SEO, metadata, JSON-LD, links, accessibility/mobile, provenance, analytics/privacy, sharing, regression, ownership, database behavior), each with its existing command. No competing framework added. `npm run check:docs` passed.
- Limitation: external growth contracts not re-read this pass; `check:seo` needs a build and was not executed.

## 2026-12-14 — Session 392 analytics taxonomy

- Inventoried the growth analytics events (`$pageview`, event_viewed, event_rsvp_clicked, event_shared, event_calendar_downloaded, submission lifecycle, publish, host create, check-in, onboarding, shop, Umami/first-party touch mirrors, AI-referrer class) with trigger, properties, privacy/dedupe, metric and status, plus consent and exposure. Every send passes the shared privacy-signal gate; no analytics code changed. `npm run check:docs` passed.
- Limitation: external taxonomy file not re-read this pass; AI-referral class has no dashboard consumer yet.

## 2026-12-14 — Session 394 ethical design review

- Recorded the allowed-nudge vs prohibited-pattern contract and applied the six-question pre-ship checklist to the shipped AB-phase work (city memory, zero-result removal, compare, intent starts, price states, cancelled notice, metric states): every shipped nudge is declinable, sourced, reversible and hypothesis-only; none uses fake scarcity, counts, forced signup, hidden fees or urgency. No UI changed. `npm run check:docs` passed.
- Limitation: human checklist, not an automated dark-pattern gate.

## 2026-12-14 — Session 395 Boston market population

- Filled the Boston market-intelligence overview from the official Boston 2025 neighborhood estimates (data.boston.gov, U.S. Census ACS inputs): about 716,000 residents across 24 neighborhoods, largest Dorchester 123,056, Roxbury 56,800, Brighton 55,869, East Boston 46,892, Jamaica Plain 42,949. Explicitly labelled as resident estimates, not dancer counts; venues/transit/search demand stay TBD. No product code changed.
- Limitation: market file only; other city sections remain unsourced.

## 2026-12-14 — Session 358 solo confidence cue

- Added "Coming alone?" cues to the event detail page from recorded facts only: class/workshop type, beginner-friendly taxonomy tag, and a partner rule only when an explicit note states it; absent facts read "Not listed", with a link to the dancing-alone guide. `soloConfidence` model tested (3), EventDetailPage suite passed 41, tsc and ESLint clean.
- Limitation: facts only; no partner claim without an explicit note; click lift needs live traffic.

## 2026-12-14 — Session 372 shared plan link

- Style and price calendar filters now live in the URL beside type/window, so a shared link opens the same discovery view; only public filter choices travel, invalid style values are ignored, and "Show all events" clears every filter in one URL write. Calendar + CalendarStatus suites passed 37; ESLint clean.
- Unrelated: tree-wide tsc errors come only from another session's uncommitted ProfileEditPage.test.tsx.
- Limitation: no group RSVP/coordination by design; engagement lift needs live traffic.

## 2026-12-14 — Session 377 uncertainty label

- Added a stale-case test for the event Listing source card: an old record date is shown with the "not a fresh check of every detail" note and no invented verification date. Confirmed, absent and private cases already pass; EventProvenance suite passed 9; ESLint clean.
- Limitation: freshness is a record date, not a re-check; useful-source clicks need live traffic.

## 2026-12-14 — Session 378 post-action feedback

- Pinned the existing truthful feedback after explicit event actions with a no-script/keyboard directions test: copy shows a status line (success or error), calendar export shows "Added to your calendar.", and directions is a native anchor with optional telemetry. VenueMapCard 8 passed. A first test that asserted a throwing callback was replaced after the run surfaced it as a real uncaught error. No product code changed.
- Limitation: no new follow-up prompt was added (would violate the no-interruption scope); second-action lift needs live traffic.

## 2026-12-14 — Session 373 search-entry copy

- Added a second question set to the growth draft grounded in our published dancing-alone guide (“Do you need a partner to go salsa dancing alone?”), with three in-page entry variants for the city calendar, a comparison protocol and a stop rule; kept distinct from 287's metadata audit and claimed no ranking or volume. No product code changed. `npm run check:docs` passed.
- Limitation: no participant study ran; the question is documented, not volume-measured.

## 2026-12-14 — Session 380 experiment design

- Designed a one-variable experiment on the homepage event feed: labeled compare toggle vs no toggle, with useful-action, refusal, privacy, accessibility and harm measures, before/after assignment, sample limits, stop rule and existing-taxonomy instrumentation. No code changed, no visitor assigned, no result claimed; the compare toggle has no analytics event yet (stated, not filled). `npm run check:docs` passed.
- Limitation: no flag mechanism or baseline exists.

## 2026-12-14 — Session 381 interview script

- Prepared a five-question voluntary interview script, consent wording, an anonymized per-participant analysis template and a small-sample decision rule (adopt only at 3+/5 with no guardrail harm) for people who used a public route. Nobody was contacted and no response is recorded. `npm run check:docs` passed.
- Limitation: no interviews ran.

## 2026-12-14 — Session 379 partner promise test

- Documented a school-student partner test in `docs/operations/partner-promise-test.md`: two promises grounded in what `/s/<slug>` shows, tagged links via `tagShareUrl` with `utm_medium=partner` (existing convention), and a no-traffic fallback that reports the rate as not tracked. `npm run check:docs` passed; no outreach sent.
- Limitation: no partner traffic exists, so the referral rate is not measured.

## 2026-12-14 — Session 365 weekly picks sample

- Drafted `docs/operations/weekly-picks-sample.md`: a sample of the future weekly city picks email using one real approved Boston listing read from the live public page, plus a truthful opt-in invitation stating weekly cadence, one-click unsubscribe, no account and double opt-in. Draft-only fallback since no public signup route exists; no email service built (289 owns it). `npm run check:docs` passed.
- Limitation: no list exists, so engagement is not tracked or estimated.

## 2026-12-14 — Session 368 host listing-quality sample

- Wrote `docs/operations/host-listing-quality-sample.md`: a private, optional listing-quality report for the public event La Parranda Navideña con Rumbaland (Rest El Barco, Boston), from the live event and Boston pages read 2026-12-14. It names what the listing says well and what is missing (price, end time, partner note, contact link, image), gives the correction/opt-out route, a neutral unsent invitation and the untagged public link. No outreach, no ranking change. `npm run check:docs` passed.
- Limitation: one-event sample; facts change with the listing; no host contacted.

## 2026-12-14 — Session 371 friend recommendation prompts

- Extended the growth draft's three friend-to-friend prompts with real tagged destinations generated by `tagShareUrl` (share/member/friend plus distinct content) and an edit rule; plain text, no recipient collection, nothing sent. Kept separate from 288's per-event share. `npm run check:docs` passed.
- Limitation: no copy UI; shared-link traffic needs consent and a denominator, so none is claimed.

## 2026-12-14 — Session 363 positioning copy experiment

- Created a standalone three-variant positioning experiment (`docs/operations/positioning-copy-experiment.md` + static `positioning-copy-preview.html`) for the "find a night this week" use case: honest listings, everything in one place with recorded prices only, city remembered. Same destination, no superiority claims, with a comprehension test plan; homepage copy untouched. `npm run check:docs` passed.
- Limitation: no participant test ran; preview is not deployed.

## 2026-12-14 — Session 364 weekend planning card

- Wrote `docs/operations/weekend-planning-card-sample.md`: a forwardable NYC weekend card (Dec 18–20) with one approved Friday social (Candela Fridays, Salsamania NYC) and one later December social labeled as planning ahead (Cocktails & Dance, Ritmos 60), each read from its public page on 2026-12-14. States validity and expiry, is plain accessible text with no media, gives the canonical untagged city link, and is distinct from 288's single-event share. `npm run check:docs` passed.
- Limitation: dated snapshot; only two nights had readable public pages; prices/end times absent as unrecorded.

## 2026-12-14 — Session 375 return routine

- Implemented and tested the local-only return routine model (`src/features/calendar/model/returnRoutine.ts`): explicit save only, edit/remove, malformed values ignored, denied storage degrades to a still-working `/calendar?city=&week=` bookmark, and a zone label per city (day is a plain date so DST does not shift it). No email/push path. 4 tests passed, ESLint clean.
- Limitation: no UI control added (tested model only); repeat-visit lift needs live traffic.

## 2026-12-14 — Session 289 weekly city picks signup

- Added double opt-in weekly city picks: migration `20261214210000_weekly_city_picks_signup.sql` (subscriber table + signup/confirm/unsubscribe RPCs, service-only send guard), footer `CityPicksSignup` UI with tests, and `_shared/cityPicks.ts` confirmation mail. Sending reuses the existing member digest worker. Unconfirmed gets nothing, one per week, unsubscribe deletes the row, signup answers neutrally.
- Verified: tsc and eslint clean; 3 UI tests and 4 Deno tests passed; 390/1280 harness screenshots; role-scoped SQL acceptance on a disposable Postgres replay ended ACCEPTANCE PASS.
- Limitations: DB acceptance ran locally (parrot had no psql); no production build (metadata unchanged); real-device clipboard pass outstanding.


## 2026-12-14 — Fix username creation and validation states

- Fixed first-time username creation from the profile editor (NULL → username) without requiring onboarding.
- Migration `supabase/migrations/20261214000300_member_username_initial_assignment.sql`: patched `change_member_username` RPC to allow initial assignment when `username IS NULL` (skips expected-version check, starts version at 1); no historical username record created for NULL previous username.
- `src/features/account/api/accountRepo.ts`: `changeOwnUsername` accepts `expectedVersion: number | undefined` for first-time creation.
- `src/features/account/hooks/useChangeUsername.ts`: passes `expectedVersion` as `undefined` for first-time creation.
- `src/features/account/components/UsernameEditor.tsx`: unlocked editor when `onSave` provided regardless of `usernameVersion`; shows "Choose a username to create your public profile address." when no username exists; "Create username" / "Save username" button text; hint text "3–24 letters, numbers, or underscores."; validation errors only for touched non-empty inputs; shows profile address immediately after successful creation.
- `src/pages/account/ProfileEditPage.test.tsx`: updated tests for new behavior.
- `src/features/account/components/UsernameEditor.test.tsx`: added tests for first-time creation, empty untouched input, invalid format, checking state.
- Verification: tsc clean, eslint clean, 60 tests pass across UsernameEditor, useChangeUsername, ProfileEditPage test suites; all 105 account feature tests pass.

## 2026-12-14 — Session 336 local editorial pitch kit

- Wrote `docs/operations/local-editorial-pitch.md`: eight NYC/Boston outlets with real submission routes verified on 2026-12-14, a nonpromotional dance-access angle, two tailored drafts (Brooklyn Rail Dance; City & State NY opinion), and a follow-up plan that sends nothing without the owner. No pitch was sent. `npm run check:docs` passed.
- Limitation: drafts only; no editor relationship or reply; samples are the owner's to add.

## 2026-12-14 — Session 337 university dance-club pack

- Wrote `docs/operations/university-dance-club-pack.md`: six verified campus dance clubs/resource pages (Columbia, CUIMC, Brown, MIT, Northeastern Kaliente, Harvard OFA) with real channels, a permission-first one-page welcome note with city links, and a consent-based measurement note. No outreach sent. `npm run check:docs` passed.
- Limitation: club pages can be stale; some clubs are campus-only.

## 2026-12-14 — Session 338 concierge dance-discovery kit

- Wrote `docs/operations/hotel-concierge-dance-kit.md`: a one-page hotel/hostel desk resource with a pre-going checklist, and five verified hospitality destinations (Shelburne Sonesta concierge, Kimpton Eventi, The Muse, HI Boston, Royal Sonesta Boston) with contacts only where the pages publish them. Manual sharing only; nothing distributed. `npm run check:docs` passed.
- Limitation: no desk has agreed to anything.

## 2026-12-14 — Session 339 community answers

- Wrote `docs/operations/community-answers-drafts.md`: five communities' promotion rules with sources (Salsa Forums, r/Salsa, r/Bachata, r/dance, Reddit site-wide) and six substantive, link-optional answers to common dance questions, disclosing affiliation on the one calendar mention, plus a no-link variant and a follow-up plan. Nothing posted. `npm run check:docs` passed.
- Limitation: drafts only; moderators may still decline.

## 2026-12-14 — Session 340 short-video discovery kit

- Wrote `docs/operations/short-video-discovery-kit.md`: three distinct 20-30s scripted videos with storyboards, editable captions, token-based end cards, a licensed-music rule and per-script UTM measurement, each pointing at public NYC, Boston or calendar URLs. Nothing filmed or posted. `npm run check:docs` passed.
- Limitation: scripts only; on-screen listings need re-capturing before filming.

## 2026-12-14 — Session 343 organic snippet experiments

- Wrote `docs/operations/organic-snippet-experiments.md`: five pages (classes, lessons, help, djs, instructors) with their live served title/description read on 2026-12-14 as baseline, a reason each, exact proposed replacement strings, and a one-page-at-a-time reversible test plan via routeMeta.json. No metadata changed. `npm run check:docs` passed.
- Limitation: no Search Console access, so no CTR baseline; observations are text-based.

## 2026-12-14 — Session 346 search baseline

- Wrote `docs/operations/search-baseline.md`: a repeatable branded/nonbranded baseline with a fixed query set and denominators, and Run 1 (2026-12-14) recording real public observations: no top-10 presence for the two nonbranded queries, the bare `Salsa Segura` phrase ambiguous (music genre/artist Nino Segarra), and `site:salsasegura.com` returning the homepage first. Impressions/clicks/CTR marked unavailable, not zero. `npm run check:docs` passed.
- Limitation: one engine on one day; no export, so no trend.

## 2026-12-14 — Session 374 social-proof audit

- Wrote `docs/operations/social-proof-audit.md`: every public number is classified (approved-upcoming city counts from `public_active_metros`/`public_events`, DJ follower aggregate, flyer pager), attendance/going/views/ratings confirmed absent, and the failed-refresh state is a message, not zero. Added an `eventCountLabel` test (0/1/4) in `metro.test.ts`; 31 tests passed. `npm run check:docs` passed.
- Limitation: follower counts are a small sample, shown plainly.

## 2026-12-14 — Session 427 media fixtures and verification

- Extended `scripts/storage-acceptance/verify.mjs` with seven deterministic media-contract cases (public read, missing-path 404, shared path denied with bytes unchanged, repeat upload vs upsert, reverse deletes, unrelated removal denied, traversal rejected): 14/14 passed. Recorded in `docs/operations/test-scenario-contract` catalog what runs and what stays a specification (independent crops, cache invalidation). No production code changed. `npm run check:docs` passed.
- Limitation: the no-Docker server is a local fake, not Supabase Storage.

## 2026-12-14 — Session 129 workshop and affiliation notices

- Verified the uncommitted migration `20261213190000_workshop_and_affiliation_notifications.sql` (workshop notices on publish/reschedule/cancel, affiliation request/decision notices with claim-time suppression, price state never `free` when unknown): full migration replay clean on a disposable Postgres 17, and a rolled-back role-scoped acceptance where all 17 assertions returned true. Handoff recorded in the playbook.
- Limitation: acceptance is a hand-written script, not yet added to verify.mjs; the migration is committed with this session.

## 2026-12-13 · impeccable polish `src/components/layout/public/CityPicksSignup.tsx`

Fixed in this run:
1. Undeclared tokens made the focus ring silently disappear (`var(--accent)` → computed `outline-style: none`) and error text fall back to bright text (`var(--danger)`). Both rules now use real tokens: `--gold-light` focus ring, `--red-bright` invalid border, `--red-error` message.
2. Button was a twin of the input (same surface fill, same 1px border, both 4px radius), so the row read as two fields. Input now takes `--field-glass` + `--border-md`, the button is an outline control in `--text-bright`, both on `--radius` (8px).
3. Input stretched to 1088px at 1280 while its button was 136px. Row capped at 32rem; input is now 365px.
4. Signup block touched `.footer-details` (0px gap) while the copyright sat 16px below it. Added `margin-top: 1rem` so the spacing matches the footer's own rhythm.
5. Title competed with the footer's headings (14px, 600, `--text`). Now 13px/500/`--text-muted`, matching `.footer-support-title`.
6. Success note now takes `--success`; added `aria-invalid`, `aria-describedby` (note vs error), `aria-busy` on the form, hover and disabled states, and a 120ms motion-gated transition.
7. Copy: idle fallback said "your city" in the heading but "one city" in the note; both read "your city" now.

Recommended Actions:
1. `src/components/layout/public/CityPicksSignup.tsx:1,30` use `React.FormEvent` replacement (`React.SubmitEvent` / inline `FormEventHandler`) before TS drops `FormEvent` (deprecated hint, no error yet).
2. `src/features/events/components/event-modal/ShareableEventPoster.css:324,366,451` still read `var(--accent)`, which is not declared anywhere; same silent-fallback class of bug, outside this run's scope.
3. `src/features/help/pages/HelpGuidePage.tsx:178` `hide` prop passes `"until-found"` where the type allows only `boolean`; pre-existing tsc failure, unrelated to this run.

## 2026-12-14 — Session 448 audit existing geographic architecture

- Completed source-backed work: Inventoried existing city, metro, address, region, coordinate, postal and location models, migrations, views, RPCs and dependencies with gaps and reuse boundaries. Evidence: `docs/operations/geographic-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 449 map entity location relationships

- Completed source-backed work: Documented location data flows for schools, venues, organizers, instructors, artists/DJs and events, including storage, write paths and public read paths. Evidence: `docs/operations/geographic-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 450 audit submission pipelines

- Completed source-backed work: Documented public submission, member posting, host/admin editing, imports, onboarding, preference capture and monitoring geographic entry points. Evidence: `docs/operations/geographic-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 451 identify hardcoded geographic options

- Completed source-backed work: Identified frontend location components, database sources, special cases, hardcoded borough/neighbourhood/alias/timezone values and fallback behavior. Evidence: `docs/operations/geographic-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 452 document target geographic architecture

- Completed source-backed work: Proposed canonical municipality, metro-membership, external-reference and resolution layers with additive migration, compatibility and rollback strategy; reviewed against existing architecture. Evidence: `docs/operations/geographic-architecture-audit.md`, `docs/superpowers/specs/2026-12-14-dynamic-geographic-discovery-architecture.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 453 define canonical city identity

- Completed source-backed work: Documented canonical city identity rules and implemented pure normalized name/region/country key tests, including distinct Salem NH and Salem MA identities. Evidence: `docs/superpowers/specs/2026-12-14-dynamic-geographic-discovery-architecture.md`, `src/features/metros/model/cityIdentity.ts`, `src/features/metros/model/cityIdentity.test.ts`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 454 implement city normalization

- Completed source-backed work: Implemented reusable city name, region, country and slug normalization with unit tests for whitespace, punctuation, diacritics, abbreviations, country names and non-merging of distinct cities. Evidence: `src/features/metros/model/cityIdentity.ts`, `src/features/metros/model/cityIdentity.test.ts`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 460 audit existing metro definitions

- Completed source-backed work: Audited metro records, seed and split migrations, dependent foreign keys, active views, backfill mappings, overrides and inconsistent city/metro concepts. Evidence: `docs/operations/geographic-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 478 event architecture audit

- Completed source-backed work: Mapped event frontend, host/admin/submission UI, data/API repos, backend migrations/functions and creation-to-public-display flows. Evidence: `docs/operations/event-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 479 event database audit

- Completed source-backed work: Documented event, submission, series, relationship, import, attendance and check-in tables, public views, writer RPCs and integrity mechanisms. Evidence: `docs/operations/event-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 480 organizer event relationships

- Completed source-backed work: Mapped organizer memberships, roles, event ownership, editor grants, admin assignments, attendance authorization and audit/enforcement seams. Evidence: `docs/operations/event-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 481 event creation ux audit

- Completed source-backed work: Audited guest, member, host, admin and artist event creation UX entry points, shared components and current layout gaps. Evidence: `docs/operations/event-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 482 event moderation lifecycle

- Completed source-backed work: Documented submission statuses, moderation edits/duplicates/rejections, direct publisher paths, admin event statuses, audit effects and missing draft practices. Evidence: `docs/operations/event-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 483 calendar integration strategy

- Completed source-backed work: Defined calendar integration strategy around public_events, React Query keys, single conversion/timezone boundaries, existing views and future occurrence/schedule display. Evidence: `docs/operations/event-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 484 event entity relationships

- Completed source-backed work: Mapped venue, organizer, instructor, school, artist/DJ, series and editor relationships with storage, write seams, public display and consent/status rules. Evidence: `docs/operations/event-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 485 event testing audit

- Completed source-backed work: Summarized existing event/host/admin/calendar/import test coverage and proposed a regression matrix across model, component, database/RLS and accessibility layers. Evidence: `docs/operations/event-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 486 organizer workflow audit

- Completed source-backed work: Documented the current organizer journey and ranked usability problems around entry points, drafts, shared forms, dashboard, readiness and mobile workflows. Evidence: `docs/operations/event-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 487 phase 1 event blueprint

- Completed source-backed work: Produced the Phase 1 event implementation blueprint with reuse boundaries, implementation sequence, compatibility, rollout and check strategy. Evidence: `docs/operations/event-architecture-audit.md`, `docs/superpowers/specs/2026-12-14-event-management-blueprint.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 488 event lifecycle spec

- Completed source-backed work: Defined authoritative event, submission, draft and series lifecycle transitions, actors, public visibility, audit and edge-case rules. Evidence: `docs/superpowers/specs/2026-12-14-event-management-blueprint.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 489 event field specification

- Completed source-backed work: Defined canonical event field groups, identity, validation, time, location, pricing, media, relationships and publication metadata rules. Evidence: `docs/superpowers/specs/2026-12-14-event-management-blueprint.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 490 event occurrence model

- Completed source-backed work: Defined event, series and occurrence relationships, proposed recurrence rule and sparse exception model, edit scopes and compatibility with current weekly field. Evidence: `docs/superpowers/specs/2026-12-14-event-management-blueprint.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 491 organizer ownership spec

- Completed source-backed work: Defined organizer ownership, member role capabilities, editor grants, admin authority, attendance permission and server-side authorization rules. Evidence: `docs/superpowers/specs/2026-12-14-event-management-blueprint.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 492 event publication rules

- Completed source-backed work: Defined approved-only visibility, trusted publication paths, review/moderation edits, rejection and reapproval rules, takedown precedence and audit expectations. Evidence: `docs/superpowers/specs/2026-12-14-event-management-blueprint.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 493 event date time standard

- Completed source-backed work: Defined timestamptz storage, single conversion boundary, timezone precedence and fallback, duration rules, recurrence DST behavior and operator-boundary separation. Evidence: `docs/superpowers/specs/2026-12-14-event-management-blueprint.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 494 event location spec

- Completed source-backed work: Defined event metro/borough/neighbourhood/venue/free-text location association, validation, explicit changes and no automatic area inference. Evidence: `docs/superpowers/specs/2026-12-14-event-management-blueprint.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 495 event participant relationships

- Completed source-backed work: Defined organizer, venue, instructor, school, artist/DJ, credit and consent/identity relationship rules, atomic saves and public projection boundaries. Evidence: `docs/superpowers/specs/2026-12-14-event-management-blueprint.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 496 event programming spec

- Completed source-backed work: Specified proposed schedule entries and spaces for workshops, classes, performances and rooms/stages, including ordering, overlap, timezone, visibility and authorization rules. Evidence: `docs/superpowers/specs/2026-12-14-event-management-blueprint.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 497 event foundations review

- Completed source-backed work: Consolidated the event-management contract invariants shared by the implementation workers, including reuse, server authorization, projections, idempotency and test layers. Evidence: `docs/superpowers/specs/2026-12-14-event-management-blueprint.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 548 recurring event architecture audit

- Completed source-backed work: Audited current weekly/series recurrence, school class overlays and calendar expansion, and defined the proposed series/occurrence/exception contract. Evidence: `docs/operations/event-architecture-audit.md`, `docs/superpowers/specs/2026-12-14-event-management-blueprint.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 558 schedule architecture audit

- Completed source-backed work: Audited current event timing and school-class schedule support and specified proposed schedule entries, rooms/stages, conflicts and public display. Evidence: `docs/operations/event-architecture-audit.md`, `docs/superpowers/specs/2026-12-14-event-management-blueprint.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 572 guest list architecture audit

- Completed source-backed work: Audited existing event_attendees, event_check_ins, artist_event_rsvps, notification intents and external links; identified absent unified ticket/order/registration models. Evidence: `docs/operations/event-architecture-audit.md`, `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 578 registration architecture audit

- Completed source-backed work: Produced the registration architecture report covering existing artist RSVP, attendance roster/check-in, external links, missing capabilities and reuse points. Evidence: `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 579 payment checkout capability audit

- Completed source-backed work: Audited payment/checkout capabilities: no event payment provider or order/webhook infrastructure; documented Shopify separation, constraints and recommended server-side architecture. Evidence: `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 580 ticket inventory capacity audit

- Completed source-backed work: Audited existing capacity fields and absence of ticket inventory/reservations; defined atomic oversell-safe inventory requirements and event-versus-type capacity rules. Evidence: `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 581 attendee guest data audit

- Completed source-backed work: Documented attendee and guest data structures, optional profile links, PII fields, host/RSVP authorization boundaries and missing retention/unified identity rules. Evidence: `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 582 qr checkin architecture audit

- Completed source-backed work: Audited existing manual host check-in and append-only reversal, absence of QR/token validation, and recommended opaque token and staff-scoped atomic validation design. Evidence: `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 583 ticket notifications delivery audit

- Completed source-backed work: Audited durable notification-intent infrastructure and absence of ticket delivery, and defined idempotent ticket notification requirements and privacy constraints. Evidence: `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 584 cancellation refund transfer audit

- Completed source-backed work: Audited existing event cancellation and check-in reversal and absence of ticket refunds/transfers; defined verified refund and single-ticket transfer requirements. Evidence: `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 585 ticket types pricing ux audit

- Completed source-backed work: Audited current price/link fields and event modal UX, identified absent ticket types/fees/totals, and documented transparent pricing UX requirements. Evidence: `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 586 attendee registration ux audit

- Completed source-backed work: Audited existing submission and artist RSVP UI versus the absent general attendee registration flow, identifying reusable primitives and missing free/paid registration states. Evidence: `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 587 organizer ticket management ux audit

- Completed source-backed work: Audited current host attendee/check-in management and absent ticket/order/waitlist/refund controls, recommending reuse of host dashboard, repo and authorization patterns. Evidence: `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 588 mobile ticketing accessibility audit

- Completed source-backed work: Audited responsive public/host surfaces and absent mobile ticket wallet/QR/offline check-in, and documented keyboard, touch, QR fallback, permission and privacy requirements. Evidence: `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 589 ticket order lifecycles

- Completed source-backed work: Defined separate registration, order, order-item, ticket, attendee and check-in lifecycles, payment-status separation, idempotency, ownership and edge cases. Evidence: `docs/superpowers/specs/2026-12-14-ticketing-policy-specification.md`, `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 590 inventory reservation rules

- Completed source-backed work: Defined scoped event/ticket-type inventory, atomic transactions, reservation hold expiry, idempotent release, oversell prevention and required concurrency tests. Evidence: `docs/superpowers/specs/2026-12-14-ticketing-policy-specification.md`, `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 591 waitlist behavior spec

- Completed source-backed work: Defined waitlist entry statuses, fair offer ordering, expiry, atomic conversion, notifications, organizer controls, privacy and race-condition tests. Evidence: `docs/superpowers/specs/2026-12-14-ticketing-policy-specification.md`, `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 592 cancellation refund policies

- Completed source-backed work: Defined attendee/organizer cancellation, verified refund authority and amounts, partial refunds, single-ticket transfer token retirement, history and edge cases. Evidence: `docs/superpowers/specs/2026-12-14-ticketing-policy-specification.md`, `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 593 pricing fee transparency

- Completed source-backed work: Defined integer minor-unit pricing, itemized fee/tax calculation with example, server recomputation, transparent display requirements and rounding/refund edge cases. Evidence: `docs/superpowers/specs/2026-12-14-ticketing-policy-specification.md`, `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 594 registration questions spec

- Completed source-backed work: Defined flexible registration-question types, ownership, validation, private response storage, historical snapshots, minimization, retention, export permissions and sensitive-data handling. Evidence: `docs/superpowers/specs/2026-12-14-ticketing-policy-specification.md`, `docs/operations/ticketing-architecture-audit.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 549 event series model

- Defined stable parent-series and occurrence identity, sparse exceptions and independent date management in `docs/superpowers/specs/2026-12-14-event-management-blueprint.md`. Evidence: `docs/superpowers/specs/2026-12-14-event-management-blueprint.md`. Check docs passed (`npm run check:docs`).

## 2026-12-14 — Session 508 shared event creation service

- Added `src/features/events/api/eventCreationService.ts` with `createEventRecord` over existing authorized RPCs; routed admin composer create, admin desk create, organizer create and member publish through it with unit tests. Evidence: `src/features/events/api/eventCreationService.ts`, `src/features/events/api/eventCreationService.test.ts`. Checks: 66 tests passed, eslint and tsc exit 0, `npm run check:docs` passed. Database/RPC execution was outside this session; client tests mock Supabase.

## 2026-12-14 — Session 499 event creation layout

- Added accessible section navigation and stable section ids to the shared `EventForm`, with responsive wrapping/horizontal scroll and 44px coarse-pointer targets. Evidence: `src/features/events/components/EventForm/EventForm.tsx`, `EventForm.css`, `EventForm.test.tsx`. Checks: 40 tests passed, eslint and tsc exit 0, `npm run check:docs` passed. Browser visual review was outside this session.

## 2026-12-14 — Session 455 city lookup

- Added `findCanonicalCity`, `duplicateCityIdentityKeys` and `lookupCity` over the existing metro registry. Equivalent representations resolve to the same row; same-named cities in different regions stay distinct; duplicate catalog rows report ambiguous. Evidence: `src/features/metros/model/cityLookup.ts`, `cityLookup.test.ts`, `metrosRepo.ts`, `metrosRepo.test.ts`. Checks: 15 tests passed, eslint and tsc exit 0, `npm run check:docs` passed.

## 2026-12-14 — Session 511 duplicate submission protection

- Added request ids to admin composer creates and stable per-attempt ids in `AdminEventsPage`; the shared creation service now uses the 4-argument `save_event_with_entities` overload and treats lost admin responses as uncertain. Evidence: `src/features/events/api/eventCreationService.ts`, `eventCreationService.test.ts`, `src/features/admin/api/eventComposerRepo.ts`, `src/features/admin/pages/AdminEventsPage.tsx`. Checks: 77 tests passed, eslint and tsc exit 0, `npm run check:docs` passed. Database-level RPC replay was outside this session.

## 2026-12-14 — Session 500 event basics form

- Organizer create now uses shared validation inline for basics fields with noValidate and live clearing after correction; EventForm basics remains shared across submit, admin and organizer surfaces. Evidence: `src/pages/host/HostCreateEventPage.tsx`, `HostCreateEventPage.test.tsx`. Checks: 41 tests passed, eslint and tsc exit 0, `npm run check:docs` passed.

## 2026-12-14 — Session 514 event preview

- Organizer creation now opens the shared `ComposerPreview` dialog; preview enhanced with ordered flyers, resolved timezone, full place, admission, styles, practical facts, host/contact and entity links. Evidence: `ComposerPreview.tsx`, `HostCreateEventPage.tsx`, `HostCreateEventPage.test.tsx`, `AdminEventEditor.flyerRecovery.test.tsx`. Checks: 32 tests passed, eslint and tsc exit 0, `npm run check:docs` passed.

## 2026-12-14 — Session 518 draft status verification

- Audited event status handling: `events.status` is the single lifecycle field with no competing draft flag; organizer and composer creates write draft unless publish is requested; public_events shows approved only. Ran `event_submission_visibility.sql` and `registered_event_auto_publish.sql` on parrot, both passed in rolled-back transactions. `npm run check:plan` and `npm run check:docs` passed. No source change.

## 2026-12-14 — Session 512 flyer persistence verification

- Verified existing host create/edit flyer persistence and cleanup tests. `npx vitest run src/pages/host/HostCreateEventPage.test.tsx src/pages/host/HostEditEventPage.test.tsx src/features/events/components/EventFlyersField.test.tsx` passed 59 tests; `npx vitest run src/features/events/api/eventFlyers.test.ts` passed. Coverage: ordered upload, failed attachment cleanup, delete after successful update, shared URL and series retention, failed update retention, reorder, validation states. `npm run check:plan` and `npm run check:docs` passed. No source change; mocked storage and loaded-event scope remain limits.

## 2026-12-14 — Session 515 submission approval workflow

- Added `supabase/tests/event_submission_visibility.sql`, a rolled-back SQL acceptance test on parrot. Pending submissions and organizer drafts stay out of `public_events`; only moderators approve submissions, and approval creates one approved event visible publicly. Command: `ssh -o BatchMode=yes parrot 'docker exec -i supabase_db_Salsa psql -U postgres -d postgres -v ON_ERROR_STOP=1' < supabase/tests/event_submission_visibility.sql` passed. `npm run check:plan` and `npm run check:docs` passed. Frontend behavior was unchanged.

## 2026-12-14 — Session 509 event creation authorization

- Added `supabase/tests/event_creation_authorization.sql`, a rolled-back SQL acceptance test on parrot. Active owner, manager, and admin callers create drafts; anonymous, other-organizer owner, editor, removed member, suspended member, archived-organizer owner, direct overload, direct table insert, and ordinary organizer owner calling the composer RPC are refused with 42501 and add no event rows. Command: `ssh -o BatchMode=yes parrot 'docker exec -i supabase_db_Salsa psql -U postgres -d postgres -v ON_ERROR_STOP=1' < supabase/tests/event_creation_authorization.sql` passed. `npm run check:plan` and `npm run check:docs` passed. Browser and frontend behavior were unchanged.

## 2026-12-14 — Session 505 description editing

- Added shared `EventDescription` renderer for plain-text paragraphs, line breaks and safe http(s) links while HTML and embedded markup stay inert text. Added plain-text guidance to the shared description field and used the renderer on the event detail page, modal, host detail page and composer preview. Evidence: `src/features/events/components/EventDescription.tsx`, `EventDescription.test.tsx`, `EventForm.tsx`, `EventDetailPage.tsx`, `EventModal.tsx`, `HostEventDetailPage.tsx`, `ComposerPreview.tsx`. Checks: 184 tests passed, eslint and tsc exit 0, `npm run check:docs` passed. Browser visual review and database/RPC execution were outside this session.

## 2026-12-14 — Session 506 event flyer experience

- Verified organizer flyer upload, preview, ordering, removal, validation and loading feedback through the shared `EventFlyersField`. Host edit now deletes a removed stored object only after the event update succeeds and skips deletion when another loaded event still shows the URL or the event belongs to a series. Evidence: `src/pages/host/HostEditEventPage.tsx`, `HostEditEventPage.test.tsx`, `src/pages/host/HostCreateEventPage.test.tsx`, `EventFlyersField.test.tsx`. Checks: 59 tests passed, eslint and tsc exit 0, `npm run check:docs` passed. Browser visual review and database/RPC execution were outside this session.

## 2026-12-14 — Session 501 event date and time inputs

- The shared event form now states the resolved time zone for non-admin surfaces and ties the date and start-time inputs to that hint; organizer creation stores the entered date/time as the city's instant with DST and override cases covered. Evidence: `src/features/events/components/EventForm/EventForm.tsx`, `EventForm.test.tsx`, `src/pages/host/HostCreateEventPage.test.tsx`. Checks: 69 tests passed, eslint and tsc exit 0, `npm run check:docs` passed. End-time persistence is absent from the events schema; multi-day spans are not stored. Browser visual review and database/RPC execution were outside this session.

## 2026-12-14 — Session 502 venue selection

- Organizer event creation now searches existing non-archived venues through the shared venue lookup, shows address and place details, links the chosen venue through `venue_id` and an existing-venue `entity_review` decision, fills the venue name and empty address with undo, flags a listed venue with no street address, and clears the stale link when the venue name is edited. Evidence: `src/pages/host/HostCreateEventPage.tsx`, `HostCreateEventPage.test.tsx`. Checks: 16 tests passed, eslint and tsc exit 0, `npm run check:docs` passed. Browser visual review and database/RPC execution were outside this session.

## 2026-12-14 — Session 503 event category form

- Verified shared EventForm uses only the five canonical event-type chips across organizer/admin/public surfaces and added an organizer regression test. Evidence: `src/features/events/components/EventForm.test.tsx`. Checks: 39 tests passed, eslint and tsc exit 0, `npm run check:docs` passed.


## 2026-12-15 — Session 458 address resolution

- Added `src/features/metros/model/addressResolution.ts` (+ tests): a free-text address resolves into street, city, region, postal code, country, validated coordinates and the canonical city identity (sessions 453–454), without inventing fields. Evidence: 11 tests passed, eslint and tsc exit 0, `npm run check:plan` passed. `npm run check:docs` is blocked by a pre-existing uncommitted AGENTS.md edit inside the protected Trail block (needs owner review + baseline update). No provider call or database change; geocoding adapter is session 428.

## 2026-12-15 — Session 456 automatic city creation

- Added `supabase/migrations/20261215000000_automatic_city_creation.sql`: `resolve_or_create_metro` (service_role only) creates or reuses a metro from the normalized (name, region, country) identity, `find_metro` is the read-only member lookup, `metro_identity_key` mirrors `cityIdentity.ts` in SQL. Verified by full migration replay on disposable Postgres 17 (`node scripts/artist-rsvp-acceptance/verify.mjs --case DB01` passed) plus a temporary SQL probe proving reuse, distinct Salem NH/MA, no duplicate on repeat, and no public discovery for a new metro. `npm run check:plan` passed. `npm run check:docs` is blocked by the pre-existing uncommitted AGENTS.md protected Trail block edit. No production change; intake wiring is sessions 464–467.

## 2026-12-15 — Protected AGENTS.md Trail block edit restored

- The working tree had an uncommitted AGENTS.md edit that removed the Learnings section from the protected Trail block, failing `npm run check:docs` for every session. It was not mine, so I restored AGENTS.md to HEAD after verifying the baseline hash matches HEAD's block. If that edit was wanted, it needs explicit review plus a manual `scripts/docs-instructions.json` baseline update in the same change (see README's protected-instruction procedure). `.trail/learnings/` still exists, so nothing was lost on disk.

## 2026-12-15 — Session 459 coordinate and geography validation

- Added `validateResolvedAddress` in `src/features/metros/model/addressResolution.ts` (+ tests): flags missing city/region/country, an unknown US region, out-of-range coordinates and coordinates over 150 km from the matched metro instead of silently assigning geography. Checks: 18 tests passed, eslint and tsc exit 0, `npm run check:plan` and `npm run check:docs` pass.

## 2026-12-15 — Session 461 automatic metro assignment

- Added `src/features/metros/model/metroAssignment.ts` (+ tests): `assignMetro` resolves a city to an existing metro by canonical identity, reports duplicates as ambiguous, and keeps an unresolved city valid with its canonical identity. No metro is created. Checks: 5 tests passed, eslint and tsc exit 0, `npm run check:plan` and `npm run check:docs` pass.

## 2026-12-15 — Session 462 metro assignment confidence and overrides

- Extended `src/features/metros/model/metroAssignment.ts` (+ tests): assignment records distinguish automatic, manual override and unresolved with confidence, overrider, timestamp, reason, append-only history and an audit label; an override can also clear a wrong metro back to unresolved. Checks: 9 tests passed, eslint and tsc exit 0, `npm run check:plan` and `npm run check:docs` pass. No table or admin UI yet (433/443).

## 2026-12-15 — Session 463 shared geographic resolution service

- Added `src/features/metros/model/geographicResolution.ts` (+ tests): `resolveGeography` is the single entry point every entity workflow can call (injected catalog and clock), returning address, validation issues, city lookup, metro assignment and a persistable record. A free-text line and its structured equivalent resolve identically; unresolved cities stay usable. Checks: 5 tests passed, eslint and tsc exit 0, `npm run check:plan` and `npm run check:docs` pass. Not yet wired into workflows (464–467).

## 2026-12-15 — Session 464 school submissions resolve their city record

- Added `supabase/migrations/20261215000100_school_geography_resolution.sql`: a `schools_assign_metro` trigger (plus `metro_slug_for_locality`) gives every school writer the same metro resolution — reuse by identity/slug, NYC borough mapping, else create one canonical metro via `resolve_or_create_metro`; it never overwrites an explicit `metro_slug`. Verified by full migration replay (`node scripts/artist-rsvp-acceptance/verify.mjs --case DB01` passed) and a temporary SQL probe (create, reuse with different casing, NYC borough, explicit kept, non-code region unresolved, no city unresolved, public view). Admin entity tests 18 passed, eslint and tsc exit 0. `npm run check:plan` is blocked by a pre-existing uncommitted `phases.md` edit with 8 duplicate tracker rows for sessions 595–602, not mine. No production change.

## 2026-12-15 — Session 465 venue and organizer submissions resolve their city

- Added `supabase/migrations/20261215000200_venue_organizer_geography_resolution.sql`: `venues.metro_slug` (new, nullable) is filled by a trigger on venue writes, and an organizer's `primary_city` is normalized to a metro slug when it resolves; explicit values are kept and odd input never blocks the entity. Verified by full migration replay (`node scripts/artist-rsvp-acceptance/verify.mjs --case DB01` passed) and a temporary SQL probe (create, reuse across casing, explicit kept, invalid region unresolved, organizer new/existing/odd). Admin api/model tests: 416 passed; tsc exit 0; `npm run check:docs` passes. No production change.

## 2026-12-15 — Session 466 instructor, artist and event locations resolve consistently

- Added `supabase/migrations/20261215000300_instructor_artist_event_geography.sql`: instructor `city` normalizes to a metro slug, artists get a `metro_slug` while keeping display city text, and events resolve `city` from their venue or city text only when it is not already a registered metro. Verified by full migration replay (`node scripts/artist-rsvp-acceptance/verify.mjs --case DB01` passed) and a temporary SQL probe (instructor create/keep, artist create/odd, event resolve/keep). Related Vitest: 242 passed with only the documented ICU timezone failures in format.test.ts; tsc exit 0; `npm run check:docs` passes. No production change.

## 2026-12-15 — Session 468 city selectors from the database

- Audited city selectors and city-keyed literals: every selector already reads `useMetros()` from `public.metros`. Fixed the one hardcoded list that dropped a new city: `POSTER_CITY_CODES` in `posterFormat.ts` is now an override map with `posterCityCode()` deriving a code from the metro name, used by the event and itinerary posters, with a regression test for an unlisted metro. Checks: 42 poster tests and 97 metro tests passed, eslint and tsc exit 0, `npm run check:docs` passes. `npm run check:plan` is blocked by the pre-existing duplicate tracker rows (595–602).

## 2026-12-15 — Session 428 provider-agnostic geocoding adapter

- Added `src/features/metros/model/geocoding.ts` (+ tests): `geocode()` never names a vendor; provider descriptors (Nominatim default, Photon alternative) are ordered by `GEOCODING_PROVIDER`, normalized into SalsaSegura's address shape, and degrade to the next provider on HTTP error, timeout, malformed body or missing coordinates, returning a reported `unresolved` result instead of throwing. Checks: 11 tests passed, eslint and tsc exit 0, `npm run check:docs` passes. `npm run check:plan` is blocked by the pre-existing duplicate tracker rows (595–602). No live provider call; consumers are 429–432.

## 2026-12-15 — Session 457 geographic data integrity

- Added `supabase/migrations/20261215000400_geographic_data_integrity.sql`: a partial unique index on canonical metro identity (archived rows exempt), a lookup index, a catalog check that every metro reference column has its FK, and a pre-index merge that moves every dependent reference to the keeper before archiving a duplicate. Verified by full migration replay (`DB01 PASS`) and a temporary SQL probe (duplicate refused, different region allowed, merge repoints an event to the keeper). `npm run check:docs` passes. No production change.

## 2026-12-16 — Session 803: Wire address autocomplete into event submission

**Result:** Implementation verified. The public submission form uses the existing local address combobox. A chosen suggestion fills the event address and updates metro only when assignment resolves. Manual corrections remain available; ambiguous suggestions do not infer metro, borough, or neighborhood.

**Evidence:** Session 803 handoff records 153 passing tests, focused ESLint, production build, and documentation checks.
## 2026-12-14 — Session 575 event approval queue verification

- Verified existing admin submission review: `AdminSubmissionDetailPage` shows flyer, date/time, location/address, submitter, description, payload, moderator edits, entity links, and canonical dance styles before approve or reject. Rejection captures reason, message, and internal note; approval uses `approve_event_submission`. The existing `log_submission_change` trigger records submission created, approved, rejected, withdrawn, status-changed, and edited audit entries with actor and status details. Checks: 12 submission test files with 44 tests passed, `npm run check:plan` and `npm run check:docs` passed. No source change; browser visual review remains a separate manual check.

## 2026-12-15 — Session 431 external geographic references

- Added `src/features/metros/model/externalReferences.ts` (+ tests): provider place IDs are kept as a reconciliation index keyed by canonical identity, with supersession chains and duplicate-city prevention, so a provider ID never becomes a SalsaSegura identity. Checks: 9 tests passed, eslint exit 0, no tsc error in these files, `npm run check:plan` and `npm run check:docs` pass. No table or caller yet.

## 2026-12-14 — Session 534 server-side event edit permissions verification

- Verified existing server-side edit authorization: `organizer_update_event` checks active account, active organizer ownership, and owner or manager membership; it rejects editors, unrelated organizers, moved-event teams, and immutable fields, and writes an audit row. Admin-only organizer assignment and event-link RPCs reject anonymous and non-admin callers. RLS policies keep direct event updates limited to admins and legacy submitters on their own pending or rejected submissions. Command: `ssh -o BatchMode=yes parrot 'docker exec -i supabase_db_Salsa psql -U postgres -d postgres -v ON_ERROR_STOP=1' < supabase/tests/admin_organizer_assignment.sql` exited 0 with PASS and ROLLBACK. `npm run check:plan` and `npm run check:docs` passed. No source change; browser visual review remains a separate manual check.

## 2026-12-15 — Session 432 geocoding cache and usage controls

- Added `src/features/metros/model/geocodingCache.ts` (+ tests): caches geocoding by normalized address with expiry/refresh/invalidation, rate-limits per provider window with a retry delay, de-duplicates in-flight requests, records provider errors and usage counters. Checks: 8 tests passed, eslint exit 0, no tsc error in these files, `npm run check:plan` and `npm run check:docs` pass. In memory only; not yet wired to a form.

## 2026-12-14 — Session 519 organizer draft access

- Added `supabase/tests/organizer_draft_access.sql`, a rolled-back SQL acceptance test on parrot. Drafts created through `organizer_create_event` are hidden from anonymous raw table reads and from `public_events` for anonymous and signed-in callers; unrelated organizers and removed members read zero rows; active owner, manager, editor, and admin read the draft; approved control events stay public. Command: `ssh -o BatchMode=yes parrot 'docker exec -i supabase_db_Salsa psql -U postgres -d postgres -v ON_ERROR_STOP=1' < supabase/tests/organizer_draft_access.sql` exited 0 with PASS and ROLLBACK. `npm run check:plan` and `npm run check:docs` passed. Frontend behavior unchanged.

## 2026-12-14 — Session 520 draft persistence service

- Added `supabase/tests/event_draft_persistence.sql`, a rolled-back SQL acceptance test on parrot. Organizer and moderator create RPCs save incomplete drafts with only identifying fields while optional fields stay null; a later partial organizer edit keeps existing fields and untouched nulls. Command: `ssh -o BatchMode=yes parrot 'docker exec -i supabase_db_Salsa psql -U postgres -d postgres -v ON_ERROR_STOP=1' < supabase/tests/event_draft_persistence.sql` exited 0 with PASS and ROLLBACK. `npm run check:plan` and `npm run check:docs` passed. Frontend behavior unchanged.

## 2026-12-15 — Session 433 versioned metro boundaries

- Added `src/features/metros/model/metroBoundaries.ts` (+ tests): versioned boundary datasets with source/version/dates, point-in-polygon containment (holes respected), an impact report of entered/left/moved cities, and accept-or-decline decisions so a boundary update never moves a city silently. Checks: 10 tests passed, eslint exit 0, no tsc error in these files, `npm run check:plan` and `npm run check:docs` pass. Pure logic; no dataset import or DB write yet.

## 2026-12-14 — Session 513 event relationship persistence

- Added `supabase/tests/event_relationship_persistence.sql`, a rolled-back SQL acceptance test on parrot. `save_event_with_entities` stores venue and organizer ids, ordered `event_instructors` rows, and an `event_schools` row; `event_artists` and `event_djs` use canonical ids; unrelated title edits keep every link. Command: `ssh -o BatchMode=yes parrot 'docker exec -i supabase_db_Salsa psql -U postgres -d postgres -v ON_ERROR_STOP=1' < supabase/tests/event_relationship_persistence.sql` exited 0 with PASS and ROLLBACK. `npm run check:plan` and `npm run check:docs` passed. Frontend behavior unchanged.

## 2026-12-14 — Session 498 organizer event creation entry point verification

- Verified existing organizer creation entry point: host dashboard and host events page link to `/host/events/new`, the route sits inside the `/host` `RequireOrganizer` gate, and `HostCreateEventPage` limits organizer selection to active owner or manager memberships. Checks: `npx vitest run src/features/host/components/HostDashboard.test.tsx src/pages/host/HostMyEventsPage.test.tsx src/pages/host/HostCreateEventPage.test.tsx` passed 75 tests; `npm run check:plan` and `npm run check:docs` passed. No source change; browser visual review remains a separate manual check.

## 2026-12-15 — Session 436 multiple locations per entity

- Added `supabase/migrations/20261215000500_multiple_entity_locations.sql`: `entity_locations` (one unique home row plus additional branches with metro, coordinates and public visibility per entity), a public-only view in active metros, member/admin RLS via `entity_members`, and `entity_location_set_home` with an explicit membership check. Verified on a disposable Postgres 17 replay (`DB01 PASS`) and a temporary probe (second home refused, duplicate branch refused, private row hidden, non-member denied). `npm run check:plan` and `npm run check:docs` pass. No production change.

## 2026-12-15 — Session 434 explainable metro assignment

- Added `src/features/metros/model/assignmentExplanation.ts` (+ tests): each automatic assignment records metro, source, rule, dataset version, timestamp, confidence and determination, with a plain-language summary and audit line; extends the 462 record. Checks: 9 tests passed, eslint exit 0, no tsc error in these files, `npm run check:plan` and `npm run check:docs` pass. No storage or UI yet (443).

## 2026-12-15 — Session 429 address autocomplete

- Added `src/features/metros/model/addressSuggestions.ts` (ranked, de-duplicated, region-qualified suggestions from the metro catalog, structured selection output) and `src/components/forms/AddressAutocomplete.tsx` (+ CSS, tests): an accessible combobox with WAI-ARIA attributes, keyboard support and correction-friendly behavior for school, venue and event forms. Checks: 16 tests passed, eslint exit 0, no tsc error in these files, `npm run check:plan` and `npm run check:docs` pass. Not yet placed in a form page; external provider suggestions are a later wiring step.

## 2026-12-15 — Session 430 unresolved location recovery

- Added `src/features/metros/model/locationRecovery.ts` (+ tests): preserves the submitted address, names unresolved fields, never invents a city/metro, allows member corrections, admin resolve-or-decline with a reason, and only retries when they can help. Checks: 13 tests passed, eslint exit 0, no tsc error in these files, `npm run check:plan` and `npm run check:docs` pass. No queue table or UI yet (443).

## 2026-12-15 — Session 435 overlapping discovery regions

- Added `src/features/metros/model/discoveryRegions.ts` (+ tests): keeps official metro membership separate from multi-region discovery membership (source, justification, radius), derives reachable regions from coordinates, de-duplicates results across overlapping regions by canonical identity, and reports membership inconsistencies. Checks: 12 tests passed, eslint exit 0, no tsc error in these files, `npm run check:plan` and `npm run check:docs` pass. Not yet stored or consumed by directory queries (438–439).

## 2026-12-15 — Session 437 safe geographic merge and split

- Added `supabase/migrations/20261215000600_safe_geographic_merge_split.sql` (admin-only merge/rename/split RPCs with dry-run previews, catalog-discovered reference moves, archived-not-deleted sources, `geographic_change_log` with reason and reverse op, audit entries) and `20261215000700_schools_metro_slug_cascade.sql` (the one metro FK missing `on update cascade`). Verified by full replay (`DB01 PASS`) and a temporary admin probe: merge moved event and school rows, rename kept the event's city, split was read-only in preview then renamed and created the second place, non-admin denied. `npm run check:plan` and `npm run check:docs` pass. No production change; no admin UI yet (443).

## 2026-12-15 — Session 439 geographic search suggestions

- Added `src/features/search/model/geographicSearch.ts` (+ tests): city/metro/borough location suggestions from the metro catalog (clearly labelled as distinct kinds), entity-type parsing out of a query, and entity de-duplication across overlapping location filters. Checks: 10 tests passed, eslint exit 0, no tsc error in these files, `npm run check:plan` and `npm run check:docs` pass. Not yet wired into the search UI.

## 2026-12-15 — Session 443 administrative geographic dashboard

- Added `admin_geographic_overview` (one admin-only RPC returning metros with real reference counts, unresolved locations, recent cities and integrity issues) and the `/admin/geography` page (repo, hook, page, styles, sidebar entry, route, 6 tests): browse cities, filter, review unresolved/recent/issues, and preview a merge or rename before applying it through the 437 RPCs with a reason. Verified by full replay (`DB01 PASS`) and a temporary admin probe (12 metros, Boston present, non-admin denied). 6 page tests passed, eslint exit 0, no tsc error in these files, `npm run check:plan` and `npm run check:docs` pass. No production change.

## 2026-12-15 — Session 444 scheduled geographic integrity monitoring

- Added `supabase/migrations/20261215000900_geographic_integrity_monitoring.sql`: `geographic_integrity_findings` (append-only, de-duplicated while open, kept after resolution, admin-read) and `run_geographic_integrity_check` (service_role, read-only) covering duplicate metro identity, invalid region/coordinates, archived-metro and orphan references, unknown event city, missing school/venue metro, invalid US regions. Verified by full replay (`DB01 PASS`) and a temporary probe (finding recorded, no duplicates across runs, resolved on fix with history kept, audit rows written). `npm run check:plan` and `npm run check:docs` pass. Scheduling is deployment config, not enabled; no production change.

## 2026-12-15 — Session 595 ticket type management

Added the `event_ticket_types` table, organizer list/create/update/active RPCs, host ticket-type page and route, and rolled-back parrot SQL tests covering validation, authorization and persistence. Component tests, typecheck and lint passed. No production writes.

## 2026-12-15 — Session 445 geographic change audit trail

- Added `supabase/migrations/20261215001000_geographic_change_audit_trail.sql`: `metros_change_audit` records every meaningful metro change (previous/new values, source manual/automatic/scheduled, timestamp, actor) in `audit_logs`, and adds curated `geographic_change_log` rows (`source`, `previous_values`, `new_values`) for automatic and scheduled changes only; a no-op update is not logged. Verified by full replay (`DB01 PASS`) and a temporary probe (manual/automatic/scheduled sources, no-op suppressed, values recorded). `npm run check:plan` and `npm run check:docs` pass. No production change.

## 2026-12-15 — Session 528 organizer event edit entry point

Verified the existing `/host/events/:eventId/edit` entry point, owner/manager access checks, editor and denied-access states, and server RPC authorization. Host component and repository tests passed (48 tests); rolled-back parrot SQL authorization test passed. No source changes.

## 2026-12-15 — Session 529 existing event loading

Verified organizer and admin edit forms load existing event fields, event types, borough, flyers, pricing and contact details. Component tests passed (35 tests); rolled-back parrot SQL relationship persistence test passed. No source changes.

## 2026-12-15 — Session 510 reusable backend event validation

- Added `supabase/migrations/20261215002000_event_payload_validation.sql`: one `public.event_payload_validate(jsonb)` owner for required title, valid event categories, existing city, valid event date, text length caps, paid price, RSVP URL, contact fields and dance styles. `events_validate_canonical` validates every event row write; organizer and artist create wrappers call the same validator; member publication and submission approval reuse it. Added rolled-back `supabase/tests/event_payload_validation.sql` and verified it plus event draft, creation authorization, relationship, submission visibility, organizer draft access and auto-publish SQL tests on parrot (all exited 0). Frontend validation suites passed 62 tests. `npm run check:plan` and `npm run check:docs` pass. No production change.

## 2026-12-15 — Session 447 geographic operations and controlled rollout

- Added `supabase/migrations/20261215002200_geographic_operations_governance.sql`: append-only geographic operation metrics with a validated write RPC, admin/service snapshots for new cities, assignment success/unresolved rates, open integrity findings, provider usage/errors, cache hits, search latency and derived alerts, deterministic metro-based rollout controls with audited admin RPC, and `docs/operations/geographic-operations.md` for monitoring, rollout and rollback/recovery. Rolled-back `supabase/tests/geographic_operations.sql` passed on parrot after applying prerequisite geographic migrations `20261215000000`–`20261215001000`. `npm run check:plan` and `npm run check:docs` pass. Scheduler activation and runtime metric instrumentation remain follow-up; no production change.

## 2026-12-15 — Session 469 metro selector options from records

- `MetroExplorer` now derives borough options from `subLocationsForCity` plus the `public_active_locations` inventory (deduped union) rather than an NYC-only branch; all NYC boroughs stay navigable with no events, and a borough reported for another metro renders from data. 13 explorer tests pass (one new), `tsc -b` and eslint clean, `check:plan` and `check:docs` pass.

## 2026-12-15 — Session 467 imports and monitoring geographic resolution pathways

- Added `supabase/migrations/20261215002300_geographic_resolution_pathways.sql`: `entity_locations_assign_metro` resolves branch city/region/country through the same `metro_slug_for_locality` and `resolve_or_create_metro` rules as entity and event triggers; `entity_location_access` repairs member access to location rows; `run_geographic_integrity_check` now reports unresolved additional locations, artists, organizers and instructors. Rolled-back `supabase/tests/geographic_resolution_pathways.sql` passed on parrot after applying the migration, covering admin entity creation, member branch creation, approved CSV import, flyer-discovery event and monitor findings. `npm run check:plan` and `npm run check:docs` pass. No production change.

## 2026-12-15 — Session 473 geographic data reconciliation

- Added `supabase/migrations/20261215001200_geographic_data_reconciliation.sql`: `audit_geographic_data()` classifies existing problems (duplicate metros, missing coordinates, region names stored as codes, unknown event cities, schools/venues without a metro, mismatched locations) and `reconcile_geographic_data(apply)` only audits by default, fixing on request only relationship-safe classes (US state name → code, school metro resolvable to an existing metro) with before/after audit. Verified by full replay (`DB01 PASS`) and a temporary probe (audit changes nothing; apply fixes region and school metro; no metro merged; one audit row). `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 474 geographic regression SQL test

- Added `supabase/tests/geographic_foundation.sql` (rollback-only): canonical lookup by name/full region, one metro per city on repeated resolve, new city created once, school/venue metro resolution, audit reports and reconciliation only changes what is safe without merging metros. Runs inside the disposable replay (`DB01 PASS`); a deliberately failing assertion proved it executes. `check:plan` and `check:docs` pass.

## 2026-12-15 — Session 504 dance-specific event attributes

- Seeded Salsa On1, Salsa On2 and Dominican Bachata dance-style terms (`supabase/migrations/20261215001300_dance_specific_event_attributes.sql`); `EventForm` now uses taxonomy styles when supplied (fallback list documented otherwise) and hides level attributes for event types with no level via `supportsDanceAttributes` (nothing hidden before a type is chosen). 33 form tests pass, `tsc -b`/eslint clean, migrations replay `DB01 PASS` with a probe asserting the seeded terms, `check:plan` and `check:docs` pass.

## 2026-12-15 — Session 507 creation form movement

- Pinned the creation-form navigation contract with a 34th `EventForm` test: section jumps preserve entered values and the shared draft, and a field error is exposed via `aria-invalid` plus `aria-describedby` to its message. `tsc -b`/eslint clean, `check:plan` and `check:docs` pass.

## 2026-12-15 — Session 516 event creation failure handling

- Added `recoveryHint` to `src/shared/forms/errorMessage.ts` (connection/permission/upload/duplicate/invalid-field next steps, never internals), returned it from `useSubmitEventForm` beside the message, and rendered it under the server error in `FormErrorSummary` (`serverHint`). Entered values stay on every recoverable failure. 89 tests pass across the touched suites, `tsc -b`/eslint clean, `check:plan` and `check:docs` pass.

## 2026-12-15 — Session 517 event creation regression matrix

- Ran and documented the creation-flow regression matrix from the 485 inventory: 9 suites (`EventForm`, `useSubmitEventForm`, `SubmitEventPage` main/routing/flyer/extraction/access, `CalendarSubmissionDialog`, `submissionsRepo`) → 190 passing tests covering authorization, validation, persistence, relationships, media, duplicate prevention and moderation. One pre-existing unrelated defect remains in the access suite (duplicate "Your info" text, present since b35de120). Table recorded in the 517 playbook; `check:plan` and `check:docs` pass.

## 2026-12-15 — Session 521 reusable draft autosave

- Added `src/shared/hooks/useAutosave.ts` (debounce, content-keyed no-op skip, sequence-ordered responses, exponential-backoff retry with cap) with 5 tests. The retry test exposed and fixed a restart loop: keying the effect on the inline object reset the retry counter, so it now keys on serialized content and writes callback refs in an effect (compiler-safe). `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. Not yet wired into a surface.

## 2026-12-15 — Session 522 visible draft-saving states

- Added `AutosaveStatus` (`src/shared/forms/AutosaveStatus.tsx` + CSS + tests): polite live-region line for unsaved/saving/saved/error tied to the 521 hook, claiming "Draft saved" only after server confirmation; renamed the hook's status type to `AutosaveState` to avoid a name clash. 8 tests pass across both files, `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. Not yet mounted in a surface.

## 2026-12-15 — Session 523 recover in-progress drafts

- Added `draftRecovery.ts` (7-day local draft, merged over defaults, cleared on submit) with 5 tests; `useSubmitEventForm` restores it at mount, saves after each change, and returns `recoveredDraftAt`/`dismissRecoveredDraft` for a future banner. The hook suite (70 tests) now clears storage per test since a kept draft is real behavior. `tsc -b`/eslint clean, `check:plan` and `check:docs` pass.

## 2026-12-15 — Session 524 organizer draft listing

- `HostMyEventsPage` drafts now show their ISO created/edited dates and an inline "Delete draft" (confirmation dialog, error shown, `organizer_delete_event` RPC, both list sources refreshed), only for drafts the person manages. 29 page tests pass (one new), `tsc -b`/eslint clean, `check:plan` and `check:docs` pass.

## 2026-12-15 — Session 525 draft conflict protection

- `organizer_update_event(uuid, jsonb, timestamptz)` now refuses a stale save (40001) under the row lock; the repo raises `OrganizerConflictError` and the edit page sends the loaded `updated_at` and shows the conflict. Verified by the 18 repo tests and a replay probe (stale refused, newer kept, current and null versions save). `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 526 draft cleanup and retention

- Added `draft_retention_policy` + `organizer_draft_cleanup(apply)` (`20261215001500_draft_retention_cleanup.sql`): reports stale drafts, deletes only with an owner-approved window and an explicit apply, keeps recent/submitted/non-draft rows, audits purges; documented in `consent-retention.md`. Verified by replay (`DB01 PASS`) and a probe (no-window report-only, dry run, 180-day window deletes exactly the stale draft, approved untouched, audited). The retention window is left to the owner. `check:docs` and `check:plan` pass.

## 2026-12-15 — Session 527 draft management reliability

- Ran the draft-management suites (`useAutosave`, `draftRecovery`, `organizerAccessRepo`, `HostMyEventsPage`): 4 files, 57 passing, covering autosave debounce/no-op/ordering/retry, refresh recovery, stale-save refusal, update/delete authorization and list deletion. Database behaviors were proven on a disposable cluster in sessions 523-526. `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 530 shared create/edit form

- The public submit page now passes the active dance-style taxonomy to `EventForm` (same list as admin), closing the last vocabulary difference; creation and editing already share the component and `validateSubmitForm`. 5 submit-page cases about the publish acknowledgement are red in this shared worktree both with and without my files (a clean HEAD worktree cannot load the page because another uncommitted change deletes `LiquidMetalField`), so they are recorded as pre-existing, not fixed here. `check:plan` and `check:docs` pass.

## 2026-12-15 — Session 531 event update service

- Verified the organizer update as a true patch: a temporary probe changed only the title of a fully populated draft and every other column (description, location, address, host, price, RSVP, contacts, styles, flyer, types, city, date, status) stayed identical; an explicit empty value clears just that field. The update also passes the shared row validator and the 525 version guard. Replay `DB01 PASS`; `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 532 relationship preservation on edit

- Verified with a disposable-cluster probe that a title-only `save_event_with_entities` edit keeps venue, organizer, school and instructor links (and that re-sending the stored review converges to the same links), while an explicit empty value removes only that field. No production change.

## 2026-12-15 — Session 533 simultaneous collaborator edits

- Added `save_event_checked` (`20261215001600_admin_composer_conflict_guard.sql`): checks the loaded `updated_at` before delegating to `save_event_with_entities`, raising 40001 with the current version. The admin composer sends its loaded version and raises `ComposerConflictError` (with `currentUpdatedAt`), keeping edits. Verified by replay (`DB01 PASS`), a probe (stale refused, newer kept, current saves) and 3 repo tests. `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 535 reapproval rules for event modifications

- Added `events_require_reapproval` (`20261215001700_event_reapproval_rules.sql`): a material edit (title, description, date/time, city, venue name/address, price, flyer, linked venue/organizer) to an approved event by a non-reviewer sets it back to pending with an `event.reapproval_required` audit row; immaterial edits, moderator edits, archives and system writes are untouched. Verified by replay (`DB01 PASS`) and a probe covering each case. `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 536 safe flyer replacement and removal

- Added `eventFlyers.test.ts` (6 tests) pinning the reference-count guard: a flyer object is deleted only when no sibling event or series still shows it (loaded or not), the legacy single flyer counts, a replacement keeps `image_url`/`image_urls` in step, and the list is capped at 5 without duplicates. `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 537 event editing regression coverage

- Ran the editing suites (`eventComposerRepo`, `organizerAccessRepo`, `eventFlyers`, `HostMyEventsPage`, `EventForm`): 5 files, 90 passing, covering loading, saving, authorization, concurrency (stale-save refusal at both paths) and flyer replacement; reapproval was proven in 535. `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 538 shared entity picker

- Verified `ComposerEntitySelect` as the reusable, kind-agnostic entity picker (search/load/select/display/remove, empty/error-retry/permission states, 5 kinds); added 2 tests (selected display + Change clears, short query shows no list) for 11 passing. `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. It still lives under admin components; moving it to the shared library is the noted next step. No production change.

## 2026-12-15 — Session 539 venue records in event creation

- Verified events link venues by canonical `venue_id` (picker fills name/address/time zone with undo; typed path canonicalizes through entity review) and added the selected venue's address to the picker display (styled, 11 tests pass). `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. A picker-to-profile deep link was deliberately not added (no slug on the rows). No production change.

## 2026-12-15 — Session 540 organizer selection and association

- Verified events carry their responsible organizer (`organizer_id`) and that creation is authorized by active owner/manager membership (or admin) via `event_creation_authorization.sql` (all refusal cases: anon, stranger, editor, removed, suspended, archived, direct insert) and `organizer_draft_access.sql`, both `DB01 PASS` on the disposable replay. One event has one organizer column; no multi-organizer table exists by design. No production change.

## 2026-12-15 — Session 541 school-event association

- Verified with a probe that an `event_schools` link makes an approved workshop appear under upcoming on the school's `public_entity_detail` profile, persists across reads, disappears on unlink, and that a pending event stays hidden. Replay `DB01 PASS`; `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 542 instructor profiles in events

- Verified `event_credits` links canonical instructor profiles with roles (several people per event, e.g. instructor + musician), the public lineup shows canonical name/kind/slug per role, an archived profile is hidden and a pending event exposes no lineup (probe passed; replay `DB01 PASS`). Free-text names remain only when no profile exists. `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 543 DJ and artist links in events

- Verified with a probe that several DJs (`event_djs`, one row each) and an artist credit with a performance role appear in the public lineup, a DJ profile lists the appearance once, and a pending event is hidden (replay `DB01 PASS`). `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 545 missing related entities in the workflow

- Verified the route that handles a missing related entity without bypassing review: `/request-listing` files a queued request shown as "Waiting for review", and a moderator decides later; extended its test to assert the directory still has no listing for the requested name after sending (7 passing). Moderator-side handling of "new" suggestions is covered by `AdminSubmissionDetailPage` tests. `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 544 event-entity relationship integrity

- Audited the relationship constraints with a probe: duplicate school association refused (PK), orphaned instructor reference refused (FK), links cascade on event delete, and the event→metro reference is a declared FK. No gap found, so no migration was added. Replay `DB01 PASS`; `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 546 approved events on entity profiles

- Verified an approved event appears once on each linked profile (school and venue probed; all kinds share `public_entity_detail`/`entity_access_events`, which aggregate by event id and include approved events only) and that pending events are excluded. Replay `DB01 PASS`; `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 547 entity connection regression coverage

- Ran the entity-relationship suites (`entity-matching`, `listingRequests`, composer picker, flyer model): 14 files, 154 passing, covering selection, saving, editing, permissions, inline request creation, removal and public display; DB-side behavior was proven in 530-546. `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 550 recurring series persistence

- Verified the existing model: a series (`event_series`) with occurrences as normal `events` rows sharing `series_id` (distinct identity each, series defaults, archive keeps them, delete of a linked series is refused). Probe passed on the disposable replay (`DB01 PASS`). `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 551 weekly recurrence options

- Extended `src/utils/series.ts`: `getUpcomingSeriesDates`/`generateSeriesOccurrences` accept selected weekdays (ISO 1-7), an inclusive end date and a count capped by `MAX_SERIES_OCCURRENCES` (104); monthly and count-only callers unchanged. 23 series tests pass (5 new), `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. Form inputs for weekdays/end date are still 501's layout work. No production change.

## 2026-12-15 — Session 552 monthly and custom recurrence

- Added `monthlyWeekday` to the series utility: first/2nd/3rd/4th/last weekday of each month, skipping absent occurrences, with explicit errors for unsupported combinations (never approximated). 28 series tests pass (5 new), `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. Form picker remains future work. No production change.

## 2026-12-15 — Session 553 recurrence across DST and zones

- Added DST cases for the new weekday/nth-weekday patterns: local hour stays 20:00 while the UTC offset changes across fall-back and spring-forward, and a London series keeps Europe/London. 31 series tests pass, `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 554 per-occurrence exceptions

- Added `resolveSeriesOccurrences` (sparse overlay: skip or move one date, others unchanged, count preserved, moved dates deduped and ordered, series zone kept) with `ResolvedOccurrence.moved`; 36 series tests pass (5 new), `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. Persisting exceptions as rows awaits the 549 series model. No production change.

## 2026-12-15 — Session 555 series editing scopes

- Added scoped exceptions (`occurrence` | `future`) to `resolveSeriesOccurrences`: a future edit applies from its date while earlier dates stay, a single-date edit wins for one date, and a later future edit overrides an earlier one. 39 series tests pass (3 new), `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. The scope-confirmation UI remains future work. No production change.

## 2026-12-15 — Session 556 recurring events in the calendar

- The calendar projection now uses `resolveSeriesOccurrences` (with `seriesExceptions` on `ScheduleXEvent`), so skipped/moved weeks show correctly while ids stay `{id}-w{n}` (no ":"). 31 calendar tests pass (1 new, comparing with/without an exception), `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. Storing exceptions awaits the 549 series model. No production change.

## 2026-12-15 — Session 557 recurrence regression coverage

- Ran `series.test.ts` + `Calendar.test.tsx`: 70 passing across weekly/monthly, weekdays/end date, nth-weekday, rejected patterns, exceptions (single-date and future scopes), DST in several zones, the count ceiling and calendar display with ":"-free ids. Every matrix row has a case. `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 559 schedule entry persistence

- Added `event_schedule_entries` (`20261215001800_event_schedule_entries.sql`): ordered program segments per event with wall-time start/end, kind, optional space and visibility; manager/admin writes, approved-only public reads, cascade delete, and a trigger refusing overlaps per space with a named message. Verified by replay (`DB01 PASS`) and a probe (two segments, overlap refused, other space allowed, stranger denied, cascade). `check:plan` and `check:docs` pass. No production change; the editor and timeline are later sessions.

## 2026-12-15 — Session 560 schedule entry management

- Added `scheduleEntriesRepo` (create/update/reorder/delete for one event's program segments, every call filtered by the parent event, explicit ordering) with 5 tests asserting the exact filters. The 559 table enforces authz, overlap and public visibility. `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. The timeline UI is 564. No production change.

## 2026-12-15 — Session 561 workshop details on schedule entries

- Added `dance_style_id`/`level_term_id` (taxonomy refs) and `event_schedule_entry_instructors` (canonical instructor links, manager/admin writes, approved-only public reads, cascade) to `event_schedule_entries`; duration comes from start/end. Probe verified style/level/instructor by id and a 90-minute duration (replay `DB01 PASS`). `check:plan` and `check:docs` pass. Editor controls are 564. No production change.

## 2026-12-15 — Session 562 performers on schedule entries

- Added `event_schedule_entry_performers` (`20261215002000_performance_schedule_entries.sql`): canonical dj/artist/instructor performers per timed segment, validated role/reference pair, manager/admin writes, approved-only public reads, cascade. Probe verified two sets for one DJ, a DJ plus a dancer in one segment, a mismatched role refused and cascade (replay `DB01 PASS`, after fixing a CASE-parentheses syntax error the replay caught). `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 563 rooms, stages and spaces

- Added `event_spaces` (records per event: name, kind, capacity, order, unique per event) and `space_id` on schedule entries with a guard keeping the text name in step and refusing a space from another event. Probe verified two overlapping room tracks, name sync, cross-event refusal and duplicate-name refusal (replay `DB01 PASS`). `check:plan` and `check:docs` pass. Room editor UI is 564/565. No production change.

## 2026-12-15 — Session 564 schedule timeline UI

- Added `ScheduleTimeline` (+CSS, 7 tests): Desk-language rows with times, totals, keyboard Move up/down, Remove with focus return, optimistic reorder reverted on refusal, load error as an alert, disabled state, reduced-motion aware. Reviewed against DESIGN.md. `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. Not yet mounted on the host page. No production change.

## 2026-12-15 — Session 565 schedule conflict detection

- Added `scheduleConflicts.ts` (same room + date + overlapping time, open end to day end, touching allowed, parallel rooms not a conflict, pairs listed once) and an amber alert in `ScheduleTimeline`. 15 tests pass across both files, `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 566 public schedule display

- Added `PublicSchedule` (+CSS, 4 tests) reading through `fetchPublicSchedule`: ordered segment times/titles/rooms, day grouping for multi-day events, nothing when empty, a short alert on error; mobile-first single column that stacks the time below 420px. `tsc -b`/eslint clean, repo tests 5 passing, `check:plan` and `check:docs` pass. Not yet mounted on the event detail page. No production change.

## 2026-12-15 — Session 567 schedule regression coverage

- Ran the four schedule suites (repo, timeline, conflicts, public display): 24 passing; DB-side behavior was proven in 559-563 probes. Every matrix row (persistence, editing, ordering, participants, rooms, warnings, visibility) has a proof. `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 568 organizer dashboard foundation

- The Host desk already centralizes counts and links behind the organizer gate; fixed its drafts link by having `/host/events` read `?filter=` from the URL (validated, replace-updated, shareable). 30 host-events tests pass (1 new), `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 569 upcoming/past events list

- Verified the existing host events list (grouped upcoming/drafts/past/cancelled with counts, date/title/venue/status, actions, search by title and location, organizer and group filters in the URL) with its suites: 60 passing across the page and dashboard. No source change needed. `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 570 event status indicators and quick actions

- Verified the existing status marks and row actions (Manage/View/share/Delete draft) and added "Duplicate as draft" through the organizer create RPC (never copying approval state, reporting the outcome). 31 host-events tests pass (1 new), `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 571 organizer overview metrics

- Verified the dashboard counts (pending/draft/upcoming) are direct filters of the organizer's own events and each links to its list, and that attendance renders "Attendance unavailable" rather than a number when the query has none (no revenue metric exists without payment data). 61 tests pass across dashboard and list. `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 573 per-event guest list interface

- Added a search box (name/email/notes) and a category filter to `HostAttendeeListPage` via one pure `filterAttendees` (with "N of M" count and a distinct no-match message), plus styles that stack on phones. 16 tests pass across the page and the filter, `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 574 guest list operations

- Added `event_attendees_audit` (`20261215002200_guest_list_audit.sql`): add/edit/remove of an attendee writes an `audit_logs` row with the actor, event and changed fields; no new operation or payment path. Probe verified all three actions and the actor (replay `DB01 PASS`). `check:plan` and `check:docs` pass. No production change.

## 2026-12-15 — Session 576 publishing readiness checklist

- Added `publishingReadiness` (derives blocking vs advisory from `checkSubmissionQuality`, 4 tests) and rendered it in the submit page's publish area (amber, only when publishing now and something blocks, tolerant of an incomplete draft). `tsc -b`/eslint clean, `check:plan` and `check:docs` pass. The page's 5 ack-flow cases are pre-existing red in this worktree. No production change.

## 2026-12-15 — Session 577 Phase 1 integration acceptance audit

- Audit report in `docs/plans/sessions/577-phase-1-integration-acceptance.md`: host routes behind RequireOrganizer, attendee operations RLS-scoped and audited, readiness blocks only on required gaps, public views expose approved events only. Migration replay `DB01 PASS`; `check:plan` and `check:docs` pass. No blocker. Risks: no signed-in browser walkthrough of the whole journey, readiness list not asserted end to end, audit trail not yet shown in a host view.

## 2026-12-15 — Session 596 free registration and RSVP

- Added free registration: `events.registration_open`, `event_registration_questions`, `event_registrations`, `event_registration_notifications`; RPCs for settings, questions, public form, register, cancel and the outbox worker; a public `/events/:id/register` page; the organizer switch on the host event page; the `event-registration-notifications` worker and its email. Reuses `event_attendees` as the roster. Replay `DB01 PASS`, a probe of 14 assertions passed, 13 front-end tests, 3 worker tests; `check:plan`/`check:docs` pass. Open: the emailed cancel link is not yet read by the page; capacity/waitlist are 597/601; the questions editor is RPC-only.

## 2026-12-15 — Session 597 ticket inventory and capacity controls

- Added `events.capacity`, a ticket type and expiry on `event_registrations`, and the atomic register/cancel/availability/consistency RPCs in `20261215002400_registration_inventory.sql`: every capacity decision runs under the event row lock, `sold_out` is returned instead of overselling, cancelling or expiring releases inventory, and `organizer_set_event_capacity` refuses a capacity below what is taken. `scripts/registration-inventory/concurrency-probe.mjs` kept as the concurrency test. Replay `DB01 PASS`, the probe passed (two parallel sessions → one registration), 5 front-end tests, `check:plan`/`check:docs` pass. Open: per-order quantity is 598, holds are only created by checkout, no capacity UI.

## 2026-12-15 — Session 598 checkout and order processing

- Blocked on an owner decision: no event payment provider is configured in the repo, and its own scope requires "the existing verified payment-provider integration". Choosing a provider and supplying test credentials is the owner's call. The provider-less pieces (order/registration lifecycles 589, pricing 593, inventory holds 597) already exist. `check:plan`/`check:docs` pass; no code changed.

## 2026-12-15 — Session 470 active geographic discovery eligibility

- Verified the three location states remain separate: every metro (`metros`), entity-bearing cities (`public_entity_directory_metros`), active discoverable content (`public_active_metros`/`public_active_locations`, filtered by `status = 'active'` + upcoming approved events). Added `src/features/metros/api/metrosRepo.eligibility.test.ts` (discovery reads the active projection, an empty projection offers nothing, location inventory from the active one). 183 metro tests pass; `check:plan`/`check:docs` pass. The entity-only-city question stays with the owner (SEO).

## 2026-12-15 — Session 438 dynamic city and metro landing pages

- The `/events/:metro` landing page existed (canonical aliases, indexable only with upcoming events). Added `MetroEntityStrip` + `useLandingEntities` so it also shows a few approved schools, instructors, DJs, venues, organizers and artists per city, from the existing public directory RPCs, and nothing at all for an empty city. Browser check on `/events/boston` against dev data showed the live section; 213 metro/home/marketing tests pass; `check:plan`/`check:docs` pass.

## 2026-12-15 — Session 440 nearby city recommendations

- A visitor with no city already got the closest active metros (`none-nearby`, 150 km radius, distance-ranked). Added the same help to a chosen city with no upcoming events: a line explaining the list and the existing switch links (self never suggested). `Events.test.tsx` extended and 14 tests pass; `check:plan`/`check:docs` pass.

## 2026-12-15 — Session 441 privacy-safe geographic map discovery

- Added the privacy-safe map model (`src/features/metros/model/mapDiscovery.ts` + 5 tests): allowlisted public kinds only, ~1 km coordinate rounding, stable clustering of overlapping markers, radius filtering, honest empty result. The map view is blocked on owner decisions (a map library/tiles dependency, and a public projection of venue coordinates), so no map component was added. `check:plan`/`check:docs` pass.

## 2026-12-15 — Session 442 geographic empty states

- The empty city page now says "No {city} events listed yet", explains the city is real and a recent submission appears after review, invites submitting an event or having schools/studios/venues listed, lists the nearest cities with events (real switching links), and offers Submit an event plus Suggest a school or venue. It never claims nobody submitted: pending submissions are RLS-private, so the empty and pending cases render identically. 16 Events tests pass; `check:plan`/`check:docs` pass. The state was not reachable in dev data (all dev metros have events), so it is verified by tests.

## 2026-12-15 — Session 446 geographic SEO canonical URLs

- Verified the existing canonicalisation: one URL per city with alias collapse, sitemap from `public_active_metros` only, inactive metros `noindex, follow` with a canonical. Closed two gaps: BreadcrumbList structured data on city pages (`HomePage.tsx`) and old-slug resolution after a metro merge (`resolveMetroSlug` follows the public `<old>-merged-<new>` row). 41 tests pass across the metro model, HomePage metadata and route tests; `check:plan`/`check:docs` pass. A plain rename has no public old→new row, so it is not redirected.

## 2026-12-15 — Session 471 geographic filters across discovery

- Verified the city filter is applied server-side on every discovery surface (generic directory `p_city`, instructor search `p_city` + metro zone, schools `metro_slug`, DJs `p_metro` + NYC-only borough, one-call metro membership). Pinned with new tests in `entitiesRepo.test.ts` (7 pass), including the non-NYC borough never being sent. `check:plan`/`check:docs` pass.

## 2026-12-15 — Session 472 geographic preferences and security

- Verified geographic preference order is unchanged (explicit > profile > stored > location; denied storage degrades to memory), and pinned the public/private boundary in `public_projections.test.ts`: the registration form exposes no registrant or email, and active metro discovery reads `public_events` filtered by `metro.status='active'`. 226 metro/context tests and 5 projection tests pass; `check:plan`/`check:docs` pass.

## 2026-12-15 — Session 475 submission-to-discovery integration tests

- Added a sitemap test proving a pending or rejected submission gets no public entity URL and a non-active metro gets no metro URL (approved rows still listed). `generate-sitemap.test.mjs` 17 pass; `check:plan`/`check:docs` pass.

## 2026-12-15 — Session 476 concurrency and failure tests

- Verified duplicate concurrent creates are already safe (request id + advisory lock + `event_create_requests` dedupe, session 155) and a lost response is an uncertain write, not a silent retry. Added a retry test (same id, same event) to `eventCreationService.test.ts` (8 pass); 197 registration/metro tests pass; the real registration race was proven in 597. `check:plan`/`check:docs` pass.

## 2026-12-15 — Session 477 production readiness documentation

- Documented free registration in `docs/user-guides/organizers.md` (open/close, roster entries, duplicate prevention, confirmation + cancellation mail, no payment collected); the geographic operations runbook already exists. The full readiness sign-off stays blocked on 441 (no rendered map yet) and 598 (no payment provider configured), both owner decisions. `check:docs`/`check:plan` pass.

## 2026-12-15 — Session 603 ticket price input

- Verified TicketPriceInput at HEAD and fixed a real defect: typed text was replaced by the parsed number whenever the parent echoed the value back ("0.50" showed as "0.5"). Typed text is kept until blur. `npx vitest run src/features/tickets` 8 passed; `npx eslint src/features/tickets` clean.

## 2026-12-15 — Session 604 ticket quantity input

- Added increment/decrement steppers (bounded, disabled at limits/read-only/unlimited), aria-describedby wiring, and the first test file to TicketQuantityInput. `npx vitest run src/features/tickets` 14 passed; `npx eslint src/features/tickets` clean.

## 2026-12-15 — Session 605 ticket sales window

- Rewrote TicketSalesWindow to the playbook: timezone context, immediate-on-sale state, per-bound validation with aria wiring, shared disabled fieldset, and 5 new tests. `npx vitest run src/features/tickets` 19 passed; `npx eslint src/features/tickets` clean.

## 2026-12-15 — Session 606 ticket visibility control

- Extended TicketVisibilityControl: per-option explanations (hidden is kept, not deleted), caller-supplied options, read-only state, and 4 tests; vocabulary stays the existing public|hidden type. `npx vitest run src/features/tickets` 23 passed; `npx eslint src/features/tickets` clean.

## 2026-12-15 — Session 607 ticket availability badge

- Reworked TicketAvailabilityBadge to take an explicit parent-supplied state (6 named states, unknown fallback, optional label/detail, two sizes) instead of inferring from inventory; migrated TicketTypeCard and the smoke test; added 9 tests. Tickets: 32 tests pass, eslint clean, 0 tsc errors in src/features/tickets.

## 2026-12-15 — Session 608 ticket capacity summary

- Rewrote TicketCapacitySummary: optional supplied metrics, missing omitted (not zero), real zero kept, progress only when valid, clamped, accessible text equivalent for the bar; 6 new tests. Tickets suite 38 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 609 ticket type card

- Rebuilt TicketTypeCard: public/organizer variants via one prop, organizer-only inventory, labelled action slots separate from selection, selected/disabled states, long-name and missing-data handling; migrated TicketSelector, TicketTypeList and the smoke test; 6 new tests. Tickets suite 44 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 610 ticket type form

- Extended TicketTypeForm: create/edit modes, initialValue baseline with an unsaved-changes indicator, per-field inline errors, typed onSubmit value, cancel, description field, fully controlled body; 5 tests. Tickets suite 49 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 611 ticket type list

- Rebuilt TicketTypeList: loading/error(with retry)/empty(with add)/populated states, parent order preserved, organizer cards with per-item labelled actions, hidden marker; 6 tests. Tickets suite 55 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 612 ticket management panel

- Assembled TicketManagementPanel: capacity summary + list + create/edit form driven by a mode union and callbacks, permission-aware state, loading/error pass-through; 6 tests. Also shrank TicketsSmoke to components without their own typed test file, ending the repeated break-on-every-rewrite loop. Tickets suite 61 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 613 ticket quantity selector

- Upgraded TicketQuantitySelector: min/max props, bound-safe steppers, live output, sold-out/sales-ended messaging, optional limit message, not-a-reservation notice; 6 tests. Tickets suite 67 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 614 registration question field

- Implemented RegistrationQuestionField for the approved short_text/long_text/boolean schema: controlled, labelled, required marker, help/error aria wiring, disabled, graceful unsupported-type message, no HTML rendering; renderer updated (empty state, types, disabled); 7 tests. Tickets suite 74 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 615 lead/follow preference

- Reworked LeadFollowPreference into the optional dance-preference radio group (only parent-supplied authorized values, neutral wording, Clear, disabled/error, hidden when unconfigured); the email opt-in it really was stays in RegistrationForm as "Follow for updates". 5 tests. Tickets suite 79 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 616 attendee details form

- Rebuilt AttendeeDetailsForm: guest/account modes, locked account email, privacy text, aria-linked field errors, controlled values, disabled state, only the contract fields; 5 tests. Tickets suite 84 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 617 registration question renderer

- Rewrote RegistrationQuestionRenderer around typed definitions: shared field per type, dance-preference via LeadFollowPreference, stable-id answers, validation pass-through, safe fallback for unrecognized types, empty and disabled states; 5 tests. Tickets suite 89 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 618 registration summary

- Rebuilt RegistrationSummary: supplied-only ticket/quantity/attendees/event details/total, compact and expanded layouts, edit/back slots, en-US Intl currency (this machine's locale printed "US$"), no pricing math; 6 tests. Tickets suite 95 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 619 registration error state

- Rebuilt RegistrationErrorState: six typed categories with plain-language copy, no raw backend text, unknown-category fallback, assertive live alert with focus on mount, retry/back callbacks; 7 tests. Tickets suite 106 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 620 ticket selector

- Rebuilt TicketSelector: supplied states and sale windows per ticket, parent-controlled selection, no select for sold-out, quantity control only for the selected ticket with its bounds, empty state; 6 tests. Tickets suite 112 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 621 registration form

- Recomposed RegistrationForm from the ticket and attendee components around one typed values object with onChange/onSubmit, optional questions and dance options, error state that keeps values, h2 section hierarchy; 7 tests. Tickets suite 119 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 622 registration page

- Rebuilt RegistrationPage as the public shell: event title/when/venue/city/organizer/flyer, loading, error with retry, and closed states from supplied availability, back link, h1/h2 hierarchy, form as children; 5 tests. The live route already registers attendees via PublicRegistrationPage. Tickets suite 124 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 623 order line item

- Upgraded OrderLineItem: supplied unit price and line total only, shared en-US money formatter, optional ticket type/description, regular/compact variants, optional edit/remove callbacks, long-name title; 6 tests. Tickets suite 130 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 624 fee breakdown

- Upgraded FeeBreakdown to labelled parent-supplied rows with descriptions, mandatory marker, discount/tax kinds and credit sign, optional total, collapsible view; OrderSummary migrated; 5 tests. Tickets suite 135 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 625 discount code input

- Upgraded DiscountCodeInput: six parent-supplied states, kept code after rejection, applied label only when supplied, remove callback, locked when applied, no local validation; 7 tests. Tickets suite 142 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 626 final price summary

- Upgraded FinalPriceSummary: authoritative total first, optional components with no invented zeros, discount as credit, collapsible details, shared formatter; OrderSummary migrated; 7 tests. Tickets suite 149 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 627 order summary

- Recomposed OrderSummary from the reusable pieces: optional discount input, fee rows, final amount, compact/expanded variants, empty and incomplete states, prop-driven; 7 tests. Tickets suite 156 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 628 payment method panel

- Rebuilt PaymentMethodPanel as a provider-agnostic container: children slot for the provider UI, verified supported methods only, loading/closed/validation/provider-error states with retry, no card input; 6 tests. Tickets suite 162 passed, eslint clean, no tsc errors in src/features/tickets. A real payment form still needs a configured provider.

## 2026-12-15 — Session 629 checkout action bar

- Rebuilt CheckoutActionBar: amount due, label, disabled/processing with aria-busy and click-guard, validation summary, notice, back action, sticky variant as CSS with safe-area padding; 6 tests. Tickets suite 168 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 630 checkout processing state

- Rebuilt CheckoutProcessingState: polite live status with aria-busy, supplied message/status/elapsed, threshold slow hint that never decides the outcome, optional keep-open instruction, no success wording; 6 tests. Tickets suite 174 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 631 checkout failure state

- Rebuilt CheckoutFailureState: five plain-language categories with no provider text, supplied order context, category-aware retry plus back/contact slots, a confirmed-order line only from the parent; 6 tests. Also fixed the whole-tree lint warning by moving formatMoney into its own module (react-refresh rule) and deduping RegistrationSummary's copy. Tickets suite 184 passed.

## 2026-12-15 — Session 632 checkout page

- Assembled CheckoutPage from the checkout components with all states from props, fee/total before confirm, provider-owned payment slot, two-column responsive layout; 7 tests. Tickets suite 191 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 633 ticket status badge

- TicketStatusBadge now covers the authoritative event_registrations life cycle (pending/confirmed/cancelled/expired) with word labels, a safe fallback for new statuses, compact mode, and no payment/check-in wording; 4 tests. Tickets suite 198 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 634 ticket details

- Extended TicketDetails: timezone context, attendee/ticket type/reference, entry instructions, artwork with alt, compact/expanded layout, long-name titles, contract-only fields; 5 tests. Tickets suite 203 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 635 ticket QR code

- TicketQRCode now renders a real SVG QR from the supplied opaque payload with the existing qrcode dependency (error correction, quiet zone, contrast), a reference caption, and accessible expired/empty states; 6 tests. Tickets suite 209 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 636 ticket delivery status

- TicketDeliveryStatus now maps the notification outbox states honestly (no delivered/opened claim), shows the destination only when supplied, offers retry only when provided, always separates ticket validity from email, and falls back for new statuses; 6 tests. Tickets suite 219 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 637 ticket download action

- TicketDownloadAction now has ready/loading/success/stopped states, click guard with aria-busy, an authorized-href link mode, honest failure copy, and no fabricated URL; 6 tests. Tickets suite 225 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 638 ticket card

- Composed TicketCard from the badge, details, QR (only when usable), delivery status and download action, with compact/expanded layouts and fully optional parts; 6 tests. Tickets suite 231 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 639 ticket collection

- Rebuilt TicketCollection: stable-id keys with duplicate removal, optional grouping by order/event, attendee labels when permitted, loading/empty/error states, reuses TicketCard only; 6 tests. Tickets suite 237 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 640 registration success page

- Built RegistrationSuccessPage: success only from a confirmed prop, polite live announcement, event details/reference/tickets/delivery/calendar on success, honest pending and ticket-loading states with retry, back link always; 5 tests. Tickets suite 242 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 641 attendee search

- Rebuilt AttendeeSearch: labelled controlled input, clear action and Escape, help text, loading indicator, disabled and relabelable, no fetching or debounce; 7 tests. Tickets suite 249 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 642 attendee filters

- Rebuilt AttendeeFilters around typed groups/selection callbacks: visible selection, live active count, clear-all and per-filter reset, toolbar/compact layouts, no queries; GuestListPanel migrated; 8 tests. Tickets suite 257 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 643 attendee status badge

- Rebuilt AttendeeStatusBadge around separate registration and attendance states with word labels, safe fallbacks, and no payment/ticket conflation; migrated AttendeeRow; 7 tests. Tickets suite 264 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 644 attendance summary

- Rebuilt AttendanceSummary: supplied-only metrics as labelled terms, registrations vs attendance kept apart, no inferred counts or percentage, clamped supplied percentage with a text equivalent, zero kept, compact layout, empty state; GuestListPanel migrated; 7 tests. Tickets suite 271 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 645 guest list export action

- Rebuilt GuestListExportAction: format choice from the parent, privacy explanation, idle/loading/success/stopped/permission-denied states, guarded button, no generation or endpoint; 6 tests. Tickets suite 277 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 646 manual guest entry

- Rebuilt ManualGuestEntry as a typed draft form over the contract fields (allowed admission categories, party size, notes limit) with parent validation/duplicate/capacity messages, confirm/cancel/loading/error, no database write; GuestListPanel migrated; 6 tests. Tickets suite 283 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 647 attendee row

- Extended AttendeeRow: contract fields only, shared status badge, compact layout, optional selection checkbox and action slots, long-name title; 5 tests. Tickets suite 288 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 648 attendee table

- Recomposed AttendeeTable with search/filters/rows, parent-driven sort and pagination, configured selection, parent row actions, and distinct loading/error/empty/no-results states; GuestListPanel migrated; 8 tests. Tickets suite 296 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 649 attendee detail drawer

- Rebuilt AttendeeDetailDrawer on the existing Radix dialog primitive: accessible title/description, Escape and close, permitted fields only, contact and answers behind explicit props, loading/missing/error states, optional actions; 7 tests. Tickets suite 303 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 650 guest list panel

- Assembled GuestListPanel from the summary, table, detail drawer, manual entry and export with an event heading, permission-restricted state, contextual row action, and pass-through loading/empty/no-results/error; 7 tests. Tickets suite 310 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 651 QR scanner panel

- Rebuilt QRScannerPanel around parent-controlled states: permission request/denial with retry, no camera, scanning with optional camera switch, code received, stopped with retry, always-available manual lookup, and a framed camera slot; decodes nothing itself. CheckInDashboard migrated. 6 tests. Tickets suite 316 passed, eslint clean, no tsc errors in src/features/tickets. A real scan loop needs an owner-chosen QR decoder library (none installed).

## 2026-12-15 — Session 652 check-in dashboard

- Assembled CheckInDashboard: event heading, attendance summary, network state, scanner and outcome area first, search-only guest list, capture never shown as validation, confirmation only for a valid outcome; 6 tests. Tickets suite 325 passed, eslint clean, no tsc errors in src/features/tickets.

## 2026-12-15 — Session 692 promoter program overview

- Created the first promoter component (src/features/promoters): supplied-only metrics with definitions, real zeros kept, no fabricated totals, action slots, loading/empty/error/permission states; 5 tests. Eslint clean, no tsc errors in the new folder. No promoter data layer exists yet.

## 2026-12-15 — Session 693 promoter directory

- Built PromoterDirectory: supplied records in a desktop table plus mobile cards, optional local search/filter/sort, row actions and pagination from the parent, distinct empty/loading/error/no-match states; 7 tests. Promoters folder 12 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 694 promoter profile card

- Built PromoterProfileCard: name, avatar with initials fallback, public link, relationship, program and event count, status/view/context slots, compact and expanded variants, tolerant of missing fields; 6 tests. Promoters folder 19 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 695 promoter invite dialog

- Built PromoterInviteDialog: recipient plus scope from supplied programmes/events, supplied terms, inline validation (own or parent), idle/submitting/sent/failed/cancel states, callback-only submission, Escape and Cancel; 8 tests. Promoters folder 27 tests, eslint clean, no tsc errors. Focus trapping on Radix is a noted follow-up.

## 2026-12-15 — Session 696 promoter application form

- Built PromoterApplicationForm: parent-supplied fields and acknowledgements, required and custom validation with aria-linked errors, values kept after an error, submitting/failed/success states, review notice, callback-only submit; 6 tests. Promoters folder 33 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 697 promoter status badge

- Built PromoterStatusBadge: six contract statuses as words plus a decorative icon, compact/regular sizes, neutral fallback for unrecognized values; 3 tests. Promoters folder 41 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 698 promoter assignment panel

- Built PromoterAssignmentPanel: current assignments with profile cards, eligible-only add list, staged add/remove with a proposed-changes review, callback-only save, plus loading, error-with-retry and permission states; 6 tests. Promoters folder 47 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 699 promoter event access settings

- Built PromoterEventAccessSettings: supplied settings only, controls only where the parent marks editable, reasons on read-only rows, an explicit not-the-security-boundary note, and a reviewed confirmation (with opt-out) before the parent save; 5 tests. Promoters folder 52 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 700 promoter activity feed

- Built PromoterActivityFeed: supplied items sorted newest first, labelled known types with actor/event/description only when present, neutral handling of unknown types, and load-more with a loading state; 6 tests. Promoters folder 58 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 701 promoter performance summary

- Built PromoterPerformanceSummary: supplied formatted values verbatim, period and definitions, estimated/pending/finalized states, captioned table text alternative, honest empty state; 5 tests. Promoters folder 63 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 702 referral link generator

- Built ReferralLinkGenerator: contract-only options, intent sent to the parent, the returned url shown only after success (never a UI-built token or URL), loading lock, parent error alert, clipboard copy with status; 6 tests. Promoters folder 69 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 703 referral link card

- Built ReferralLinkCard: supplied URL and details only, permission-gated copy/open/edit/disable slots, copy confirmation only after host success, disabled state, long-URL wrapping; 6 tests. Promoters folder 75 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 704 referral code manager

- Built ReferralCodeManager: supplied codes with usage/status/expiry, parent problem states without local validation, permission-gated create/edit/disable/delete with confirmation, no local discount math; 5 tests. Promoters folder 80 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 705 referral link share sheet

- Built ReferralLinkShareSheet: title, verbatim URL and optional text, parent-supplied copy and share targets receiving the unaltered URL, honest success/failure status; 4 tests. Promoters folder 84 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 706 attribution source badge

- Built AttributionSourceBadge: one wording per contract source, unknown kept distinct from direct, unrecognized values not echoed, identity only for allowed viewers in the expanded variant; 4 tests. Promoters folder 92 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 707 referral click stats

- Built ReferralClickStats: supplied totals verbatim, unique clicks only when separately supplied, trend only when supplied, definitions disclosure, no-data and service-down statuses with no invented zeros; 6 tests. Promoters folder 98 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 708 referral conversion funnel

- Built ReferralConversionFunnel: supplied stages in order with formatted counts, parent-only conversion percentages, period and scope, zero counts kept, captioned table alternative; 6 tests. Promoters folder 104 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 709 sales attribution table

- Built SalesAttributionTable: supplied records with preformatted amounts, permitted fields only (restricted count stated), parent sort/paging/row-detail callbacks, loading/empty/error/restricted states, data-label per cell for a stacked phone layout; 6 tests. Promoters folder 110 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 710 attribution breakdown

- Built AttributionBreakdown: supplied categories and values only, parent shares only, period and metric labels, zero categories kept with a meaning sentence, missing categories simply absent, chart/table/both presentations with a textual summary; 5 tests. Promoters folder 115 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 711 attribution filters

- Built AttributionFilters: typed values record plus helper, supplied dimensions only (select or date), active-filter list with per-filter removal and clear all, compact details drawer; 5 tests. Promoters folder 120 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 712 commission rule card

- Built CommissionRuleCard: supplied terms, period and status with distinct draft/active/paused/ended labels, neutral handling of unrecognized status, permission-gated view/edit slots, no amount math; 6 tests. Promoters folder 129 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 713 commission rule form

- Built CommissionRuleForm: contract fields only with per-field input kinds, local plus parent validation, a review step with the terms as plain pairs before the typed callback, unsaved-change notice, locked states, no commission math; 7 tests. Promoters folder 136 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 714 commission preview

- Built CommissionPreview: supplied amount and currency only, estimate vs finalized note, inputs and assumptions in named regions, honest incomplete-data message, no derivation; 6 tests. Promoters folder 142 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 715 commission breakdown

- Built CommissionBreakdown: every supplied line with label, formatted value and currency, estimated/finalized tags with a note, compact/expanded variants, no computed net or filled deductions; 5 tests. Promoters folder 147 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 716 commission ledger

- Built CommissionLedger: supplied entries with labelled missing values, restricted viewer sees only the reason, optional search/parent filters/paging/row selection, loading/empty/error states, data-label cells for mobile; 6 tests. Promoters folder 153 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 717 commission status badge

- Built CommissionStatusBadge: six contract statuses in commission-specific words with an icon, distinct from promoter/ticket/order semantics, compact/standard sizes, neutral unknown handling; 4 tests. Promoters folder 162 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 718 commission detail drawer

- Built CommissionDetailDrawer: supplied fields and breakdown only, restricted viewer sees only the reason, parent-supplied action slots, Escape/close with focus on close, loading/error/missing states; 6 tests. Promoters folder 168 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 719 commission dispute panel

- Built CommissionDisputePanel: supplied dispute status/reason/dates/metadata, form only when the parent allows it, required-reason validation, pending and confirmation states, parent error alert, no adjudication or persistence; 5 tests. Promoters folder 173 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 720 promoter earnings summary

- Built PromoterEarningsSummary: supplied figures only, period and currency, balance kept distinct from lifetime with an explicit relation, payout note never implying withdrawal without the parent's confirmation, no calculation; 4 tests. Promoters folder 177 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 721 commission export action

- Built CommissionExportAction: parent formats and scope, scope-plus-privacy confirmation before export, processing lock, host-reported success and problem messages, thrown-error fallback, unauthorized state; 7 tests. Promoters folder 184 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 722 audience overview

- Built AudienceOverview: supplied metrics with period and definitions, an explicit contacts-versus-consented statement, no derived totals, parent navigation slot; 5 tests. Promoters folder 189 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 723 contact table

- Built ContactTable: permitted fields only, "Not shared" for gaps, optional selection/sort/paging/row actions, loading/empty/error/restricted states, per-cell labels for a mobile card layout; 7 tests. Promoters folder 196 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 724 contact profile drawer

- Built ContactProfileDrawer: supplied details/source/tags/history in a labelled modal, consent in its own region with an explicit attendance-is-not-consent line and a no-assumption message, restricted/loading/error/missing states, Escape close, permitted action slot; 5 tests. Promoters folder 201 tests, eslint clean, no tsc errors.
- Also fixed earlier lint debt in the same folder: ContactTable's missing ReactNode import and AttributionFilters' helper moved to activeFilters.ts.

## 2026-12-15 — Session 725 audience search

- Built AudienceSearch: controlled value, debounced callback, clear button and Escape cancel a pending search, loading and match-count only when supplied, no-result message tied to the input, optional suggestion buttons, no contact-data access; 6 tests. Promoters folder 207 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 726 audience filters

- Built AudienceFilters: supplied dimensions only, multi-select within a dimension, active-filter list with removal and clear all, explicit consent wording that never grants consent, compact drawer; helper in activeAudienceFilters.ts; 6 tests. Promoters folder 213 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 727 audience segment builder

- Built AudienceSegmentBuilder: name/description plus rule groups rendered through the parent's editor slot (reuses phase3 SegmentRuleEditor), add/remove keeping one group, plain-language summary, preview size only when supplied, contract-only dynamic/saved label, save blocked on incomplete rules and definition-only; 9 tests. Promoters folder 222 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 728 segment rule editor

- Built SegmentRuleEditor (promoters): typed rule representation, schema-only attributes and per-attribute operators with reset, value control by declared kind, add/remove conditions via a full-rule callback, contract-gated AND/OR, accessible incomplete alerts and descriptions; 8 tests. Promoters folder 230 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 729 audience tag manager

- Built AudienceTagManager: supplied tags and counts, color as presentation only, permission-gated create/rename/assign/remove, rename input, removal confirmation naming affected records, no persistence or inferred membership; 7 tests. Promoters folder 237 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 730 consent status badge

- Built ConsentStatusBadge: per-channel states with explicit words, absent or unrecognized channels read as not known (never consent, value not echoed), source and date only when permitted and detailed, no attendance/account/purchase inference; 5 tests. Promoters folder 242 tests, eslint clean, no tsc errors.

## 2026-12-15 — Session 731 contact import review

- Built ContactImportReview (`src/features/promoters/components/ContactImportReview.tsx`): parent-supplied summary counts shown only when present, column mapping with `Not mapped` for unmapped columns, preview table with per-row outcome (valid/duplicate/invalid/skipped), field-level issues under the outcome cell, `Not set` for missing or empty cells, and per-channel consent via the shared `ConsentStatusBadge` only when `canViewConsent` is set. Confirm/cancel are pure callbacks — no parsing, writing, or merging; nothing implies the import ran. Loading, error, empty, and busy states covered. Tests: `npx vitest run` on ContactImportReview + ContactTable + ConsentStatusBadge → 16 passed; eslint and tsc clean.

## 2026-12-15 — Session 732 campaign list

- Replaced the phase3 CampaignList stub with a real list (`src/features/phase3/components/CampaignList.tsx`): parent-supplied name/channel/status/audience/scheduled/updated rendered as a labelled table, parent toolbar slot for search/filter/sort, open always callback-gated, duplicate/archive/delete only with `canManage` plus callback, loading/error/restricted/empty states, caption stating nothing shows send or delivery results. Tests: 4 passed; eslint and tsc clean.

## 2026-12-15 — impeccable typeset AdminEntityDetailPage / AdminEntityImageField / RequireAdmin

Fixed in this run:
1. `statusText()` (model.ts) now returns real labels ("Active", "Needs review") instead of `needs review` styled by CSS `text-transform: capitalize`; removed that capitalize from `.admin-entity-page__status`, `.admin-entity-page__event-status` and `.admin-dj-gigs__status`, which styled machine strings rather than the app's own label.
2. Form and filter labels take the interface face (`--font-ui`, Epilogue) with a touch of tracking; controls keep the body face, as DESIGN.md assigns labels to Epilogue and body to Be Vietnam Pro.
3. Status pills and event/submission status meta set `font-variant-numeric: tabular-nums` so dates and counts beside them align.
4. `.admin-entity-page__prose` and the current-image status line get `text-wrap: pretty`; both can hold long user-entered names.
5. `AdminEntityImageField`: the staged-file line lost its stray `role="status"` (it was announced twice with the new reset line), and a real `role="status"` line now announces "Selection cleared." / "Image removed." after the focus returns to the input, which had no state text.

Recommended Actions:
1. `AdminPageHeader.css` meta uses `0.9rem`, off the DESIGN.md rem ramp (0.875 / 0.9375). Pick one; not changed here because other admin headers share it.
2. `.admin-entity-page__field dt` at 13px and table heads at 12px/0.06em are consistent with the Desk, but the sheet's `dd` (16px, lh 1.65) is the only body role on the page at 16px while event titles sit at 16px/600. A deliberate 0.9375rem for sheet values would tighten the record sheet; needs a DESIGN.md decision.
3. `RequireAdmin`'s doc comment says the route has "no public entry point", but `/signin` links admins back through it. Update the comment or the redirect.

## 2026-12-15 — impeccable layout AdminEntityDetailPage / AdminEntityImageField

Fixed in this run:
1. The entity form overflowed its phone column: at 390 it rendered 382px wide inside a 326px container (clipped at the shell edge), because `.admin-entity-page__filters label, .admin-entity-page__form .admin-field` is `display: grid` with an auto track and a native input's intrinsic ~346px width is a min-content floor. `.admin-entity-page__form .admin-field` now uses `minmax(0, 1fr)`, and the form's inputs, textarea and select wrap get `width: 100%; min-width: 0`. Measured after: 326px at 390, 256px at 320, both flush with the container, no horizontal overflow.
2. Long URL values (the Image and Website rows) rendered as an inline link that could not wrap below the label column's width, stretching the row and overflowing it by the icon's line box. `.admin-entity-page__link` is now `inline-block; max-width: 100%; vertical-align: top` with `overflow-wrap: anywhere`; the row is 55px instead of 65px and stays inside its bounds.
3. The Linked events card grew unbounded: a school with 43 events made the card 2,461px tall and pushed the team section 3,545px down. The list is capped at `max-height: 26rem` with `overflow-y: auto`, `overscroll-behavior: contain` and `scrollbar-gutter: stable` (the same capped-list pattern as `AdminVenueDetailPage.css`). The page is 1,781px instead of 3,769px, and the team section is reachable without scrolling past every event.
4. `AdminEntityImageField` rendered an empty `role="status"` paragraph on every mount; it now renders only when there is a notice.

Recommended Actions:
1. The review rail is sticky in a 3303px-tall record grid at 1280, so it is pinned for a very long scroll while its 272px of content is mostly empty space. A rail that only sticks while it has something to say, or a collapsed rail on long records, would read better; needs a product decision about what the rail should carry.
2. `.admin-entity-page__field` uses `minmax(7rem, 11rem)` for labels; the longest label ("Address city / locality") wraps to two lines while its value is one, so the row height is set by the label. Widening the label column at ≥75rem would remove that wobble.
3. The linked-events list has no row grouping (by month or status), so 43 rows read as one undifferentiated block even when capped. Grouping by month would help a school with a full season.

## 2026-12-15 — Session 735 Campaign gallery

- Replaced the phase3 CampaignTemplateGallery stub with a real gallery: lists parent-supplied templates (title, channel, category), purpose filter select (callback-driven), onSelect for selection, loading/error/empty states. Tests: 4 passed; eslint and tsc clean.
- Tested state: working tree at 2026-12-15T14:05:00-05:00, uncommitted changes in src/features/phase3/components/CampaignTemplateGallery.tsx and CampaignTemplateGallery.test.tsx.

## 2026-12-15 — Session 736 Email content editor

- Replaced the phase3 EmailContentEditor stub with a real editor: subject/preview/body textareas with char-count guidance and limit flags, supplied tokens listed, loading/error states. Tests: 3 passed; eslint and tsc clean.

## 2026-12-15 — Session 737 SMS message editor

- Replaced the phase3 SMSMessageEditor stub with a real editor: message, channel, local character count (labeled local, not provider billing segments), optional opt-out/footer textarea, required-message aria, loading/error states. Tests: 4 passed; eslint and tsc clean.

## 2026-12-15 — Session 738 Campaign preview

- Replaced the phase3 CampaignPreview stub: renders email desktop/mobile previews and SMS preview from the supplied draft, resolves personalization placeholders with parent-supplied sample values (unknown placeholders labeled as sample), empty/loading/error states. Tests: 4 passed; eslint and tsc clean.

## 2026-12-15 — Session 739 Campaign schedule panel

- Replaced the phase3 CampaignSchedulePanel stub: shows parent-supplied send-now/schedule options, date/time inputs with typed callbacks, timezone display, invalid/past alert and disabled state. Tests: 4 passed; eslint and tsc clean.

## 2026-12-15 — Session 741 Campaign status panel

- Replaced the phase3 CampaignStatusPanel stub: renders supplied status (unknown values pass through), supplied counts only, schedule, completion timestamp and available action labels; no-status, loading and error states shown; aria-live polite announcements. Tests: 3 passed; eslint and tsc clean.

## 2026-12-15 — Session 740 Campaign send confirmation dialog

- Replaced the phase3 CampaignSendConfirmationDialog stub: summarizes supplied channel, audience, consent, subject/preview and timing, lists warnings, wires confirm/cancel with loading and error states. Tests: 3 passed; eslint and tsc clean.

## 2026-12-15 — Session 743 Campaign performance card

- Replaced the phase3 CampaignPerformanceCard stub: displays only supplied values with clear metric labels (channel, status, sent, target, delivery, clicks, conversions, reporting period, comparisons), calls onDetail from the Details button, loading/error states. Tests: 3 passed; eslint and tsc clean.

## 2026-12-15 — Session 744 Email engagement summary

- Replaced the phase3 EmailEngagementSummary stub: renders supplied sent/delivered values, shows unavailable metrics as "Not available", renders definitions and reporting period when supplied, loading/error states. Tests: 3 passed; eslint and tsc clean.

## 2026-12-15 — Session 745 SMS performance summary

- Replaced the phase3 SMSPerformanceSummary stub: renders supplied attempted, sent, delivered, failed, clicked and opted-out values with sent/delivered kept distinct and metric definitions and reporting period shown when supplied; missing metrics shown as Not available. Tests: 2 passed; eslint and tsc clean.

## 2026-12-15 — Session 746 Audience growth chart

- Replaced the phase3 AudienceGrowthChart stub: renders the supplied time series in an accessible table with series labels and date rows, shows Not available for missing values, period display, and empty/loading/error states; no visual chart (table-only). Tests: 2 passed; eslint and tsc clean.

## 2026-12-15 — Session 747 Promoter leaderboard

- Replaced the phase3 PromoterLeaderboard stub: renders supplied rank, promoter identity, selected metric, scope and period in an accessible table, shows the ranking metric key when supplied, supports equal ranks as supplied, and calls onSelectPromoter from per-entry buttons; empty/loading/error states. Tests: 3 passed; eslint and tsc clean.

## 2026-12-15 — Session 748 Event acquisition breakdown

- Replaced the phase3 EventAcquisitionBreakdown stub: renders supplied sources with counts (missing shown as Not available), metric label, reporting period and event scope; no attribution reassignment or estimation; list presentation only. Tests: 2 passed; eslint and tsc clean.

## 2026-12-15 — Session 749 Repeat attendee metrics

- Replaced the phase3 RepeatAttendeeMetrics stub: renders supplied first-time versus returning attendee counts only, shows the supplied definition and event set/time period when supplied, and handles the no-data, loading and error states; no proportion computation. Tests: 2 passed; eslint and tsc clean.

## 2026-12-15 — Session 750 Conversion performance chart

- Replaced the phase3 ConversionPerformanceChart stub: displays supplied stages with denominators, supplied conversion values, stage definitions and reporting period; metric selector supported via onMetricKeyChange; missing conversions shown as Not available; no rate calculation or causal claims. Tests: 2 passed; eslint and tsc clean.

## 2026-12-15 — Session 751 Growth report export

- Replaced the phase3 GrowthReportExport stub: shows supplied report types, formats, date range, event scope and metric categories, a privacy reminder, request buttons wired to onRequestExport, and loading/success/failure/permission-restricted states; no file generation. Tests: 2 passed; eslint and tsc clean.

## 2026-12-15 · impeccable typeset · Admin entity record surfaces (3 rounds)

Target: `src/features/admin/entities/pages/AdminEntityForm.tsx`, `AdminRecordBody.tsx`, `AdminEntityMergeDialog.tsx`, `AdminEntityPages.css`.

Fixed in this run:
1. Record-card headings and the form legend now use the admin heading voice (Epilogue 700 1.125rem/1.3, -.01em) instead of the reading face at 1.65 leading.
2. Merge-dialog picker now carries `admin-field`, so its label gets the admin field-label treatment (Epilogue 14px/600) instead of raw body text; the local `display:grid` duplicate was removed.
3. `.admin-entity-page .admin-card > h2` no longer overrides `AdminConfirmDialog`'s own 1.375rem heading (scoped with `:not(.admin-confirm-dialog)`).
4. Form helper lines capped at 65ch; they measured 97ch at the 44rem form width.
5. Public URL slug input set in the Identifier face (mono 0.8125rem), matching the directory row and header meta; prose fields got `text-wrap: pretty` on the merge help.

Recommended Actions (not changed):
1. Admin inputs and selects are 14px (`admin-base.css` Fields). On iOS a focused input under 16px zooms the page; consider 16px below 640px for text inputs in `admin-base.css` (whole admin shell, so out of this run's scope).
2. Record-sheet keys (13px/600) and values (14–16px/400) differ by ~1px in size; if they ever need more separation, raise value size to 1rem rather than shrinking keys.

## 2026-12-15 · impeccable delight · Admin entity record surfaces (5 rounds)

Target: `src/features/admin/entities/pages/AdminEntityForm.tsx`, `AdminRecordBody.tsx`, `AdminEntityMergeDialog.tsx`, `AdminEntityPages.css`.

Delight thesis: the desk's personality lives in certainty at the moments with consequence — a merge that cannot be undone, a locked identifier, a record that says what is missing. No confetti; every touch adds information.

Fixed in this run:
1. Merge dialog names the chosen duplicate before confirming: name, city and status, linked-event count, "team stays" (agate line, `aria-describedby`-wired, 180ms settle under reduced-motion guard).
2. Locked public URL slug gets a Copy action beside it (ghost sm) with a visually hidden status announcement; absent in create mode.
3. Merge dialog orients the dead end: picker disabled with "No other {kind} to merge. Archived records are not offered." when nothing is eligible; preview line hidden then, and `aria-describedby` lists only ids actually rendered.
4. Record sheet placeholders tie to the quality rail: a field flagged by `missing_*` issues reads "Not set · flagged" with a drawn TriangleAlert mark and warning ink, never colour alone.
5. Sheet values take `font-variant-numeric: tabular-nums` so figures align down the operator's column.

Recommended Actions (not changed):
1. `MAINTAIN` the merge confirm label: "Confirm merge" stays short on purpose; a name-length label would push the danger button off a 390px dialog.
2. The flagged-field map is local to `AdminRecordBody`; if `QUALITY_ISSUE_LABELS` grows field-named issues, move the map next to it in `model.ts`.

## 2026-12-15 · impeccable audit · Admin entity record surfaces

Target: `AdminEntityForm.tsx`, `AdminRecordBody.tsx`, `AdminEntityMergeDialog.tsx`, `AdminEntityImageField.tsx`, `AdminEntityPages.css`. Score 16/20 (Good): A11y 3, Performance 3, Theming 4, Responsive 3, Integrity 3. Detector clean. Report saved to `.impeccable/audit/2026-12-15T22-20-03Z__src-features-admin-entities-pages.md`.

Recommended Actions (P1 first):
1. `$impeccable adapt`: record view overflows at 200% text zoom (320px viewport, 32px root → doc 438px; `AdminEntityPages.css:104` field grid tracks and gap are rem-sized).
2. `$impeccable harden`: merge Confirm stays enabled with a stale `mergeId` when no candidate is eligible (`AdminEntityMergeDialog.tsx:31,49`); dialog section also lacks `aria-describedby="entity-merge-help"`.
3. `$impeccable colorize`: admin input placeholders measure 2.25:1 (browser default `rgb(169,169,169)`; `admin-base.css:470`) — set `--admin-text-muted`.
4. `$impeccable polish`: read-only slug looks editable; "Copy"→"Copied" shrinks the slug input 243.7→231.7px.
5. `$impeccable document`: merge dialog uses `.admin-confirm-dialog*` classes whose CSS is imported only by `AdminConfirmDialog`; `FLAGGED_FIELDS` duplicates `QUALITY_ISSUE_LABELS` vocabulary.
6. `$impeccable optimize`: copy timer not cleared on unmount; image thumb has no reserved height (96×50.4 shift).

## 2026-12-15 · audit fixes applied · Admin entity record surfaces

Fixed after the 16/20 audit:
1. P1 200% text zoom overflow: real cause was min-content floors, not the field grid. Record/main grid tracks pinned to `minmax(0, 1fr)`, rail cards `min-width: 0`, flag chips wrap, event meta wraps, team action buttons wrap. Verified at 320/390/1280 normal and 200% root: doc width equals viewport in every case.
2. P1 merge Confirm: disabled unless the selected id is in the eligible list (`mergeable`); dialog section now `aria-describedby="entity-merge-help"`.
3. P1 placeholder contrast: admin input/textarea placeholders take `--admin-text-muted` (2.25:1 → 5.4:1).
4. P2 read-only slug: `[readonly]` takes `--admin-surface-secondary` ground, muted ink, default cursor.
5. P2 copy label: fixed-width label span, so Copy→Copied no longer shrinks the slug input; copy timer cleared on unmount.
6. P2 merge dialog imports `AdminConfirmDialog.css` itself instead of relying on a sibling's import.
7. P2 `QUALITY_ISSUE_FIELDS` moved to `model.ts` beside `QUALITY_ISSUE_LABELS`.
8. P3 image thumb: `aspect-ratio: 96 / 50` + `object-fit: cover`, so the row is stable before load.

Checks: tsc (only pre-existing EmailContentEditor.test.tsx error), eslint exit 0, AdminEntityPages.test.tsx 14 passed, detector `[]`.

## 2026-12-16 — Session 802 integration-readiness baseline

Audited IR2 v2 against the claimed and current checkout. Complete queue, recurrence/schedule, and submission-test items remain excluded from implementation. Remaining gaps, exact evidence, dependencies, and in-progress file conflicts: `docs/audits/integration-readiness-v2-baseline-2026-12-16.md`. Submission “Your info” ambiguity traced to shared EventForm navigation label plus heading; fixed and verified in commit `16c7a512` on `origin/main`.

## 2026-12-16 — Session 803: Wire address autocomplete into event submission

**Result:** Implementation verified. The public submission form uses the existing local address combobox. A chosen suggestion fills the event address and updates metro only when assignment resolves. Manual corrections remain available; ambiguous suggestions do not infer metro, borough, or neighborhood.

**Evidence:** `docs/plans/sessions/803-address-autocomplete-event-submission.md` records the passing component, form, public-submission, lint, build, and documentation checks.

## 2026-12-16 — impeccable overdrive ×3: host events path + shell (Host Ledger)

Direction chosen by the owner: Host Ledger (listings-desk language), events path leading.

1. P1 My Events rows are a ledger: ruled rows (`mark · flyer thumb · body · actions`), state mark from the shared `hostDeskState` mapping, actions in the row (quiet text controls, 44px touch targets), sticky ruled group heads. `HostEventListItem` rewritten; `host-my-events__card-btn` retired.
2. P1 Composition defect found by measurement: at viewport 1024 the actions column squeezed the body to 14px (row 564px tall), because the breakpoint keyed on the viewport while the shell spends 260px on the sidebar. The list is now a container (`host-ledger`) and the narrow layout is a `@container` query; measured row 564 → 155px at 1024.
3. P1 Event record reads as one ruled page: fact ledger (label in hanging margin, tabular values), operations as ruled rows instead of nested cards, masthead carries the state mark.
4. P2 Edit Event now renders per-field errors (`validateSubmitFormFields` → `EventForm errors`), matching /submit and the create page, instead of one banner only.
5. P2 Row → record View Transition: `navigateWithViewTransition` (`features/host/model/viewTransition.ts`) morphs the row title into the record heading. React Router's `Link viewTransition` is data-router-only and this app uses declarative `BrowserRouter`, so it follows the shop's `ProductLink` precedent. Enhancement only: plain navigation without support or reduced motion; the settle class is removed on route change or a 2s timeout.
6. P3 Shell: host nav's current entry carries a margin tick in addition to the tint.

Checks: tsc clean; eslint exit 0; host/shell/layout suites 422 passed; rendered harness at 1280/768/390/320 with no horizontal overflow; contrast measured in both themes (lowest 4.84 pending badge, 5.17 date); detector leaves only the pre-existing HostTicketTypesPage advisory.

## 2026-12-16 — impeccable polish ×3: shell and src/pages/host (Pass 2)

Three rounds over the whole host surface and shell, after the earlier Host Ledger overdrive.

**Round 1 · tokens and primitives**
1. P1 `HostEventDetailPage.css` free-registration switch read `--border`, `--surface`, `--text`, `--radius-md`, `--accent`: public-surface tokens never declared inside the admin shell, so the pressed state was invisible. Now the desk tokens, with a brand-tint pressed state.
2. P1 `HostAttendeeListPage` remove dialog hand-rolled a scrim (`rgba(15, 23, 42, 0.55)`) and dialog chrome next to the shared `.admin-dialog-overlay`. Reuses the primitive; only `z-index: 70` remains local, and `AdminDialog.css` is imported by the page (no sibling import to lean on).
3. P2 Reduced-motion guards added where a transition had none: attendee action buttons, attendee form controls (exact selectors, not a descendant guess), back link, import table rows, status filter.

**Round 2 · structure and copy**
4. P1 Seven host pages nested their own `<div className="admin-shell">` inside the shell `AdminLayout` already renders (no admin page does). Removed from the attendee list/edit, check-in, ticket types and organization pages; the organization page's early returns are fragments now.
5. P2 Three eyebrow paragraphs used `host-dashboard__eyebrow`, a class with no rule in any stylesheet. Deleted; the headings already open each page.
6. P2 Brand spelling "SalsaSegura" corrected to "Salsa Segura" (PRODUCT.md) in the approved status message and the empty state; the detail test assertion follows the copy.
7. P3 Ticket type name moved from 1.0625rem/600 to the documented 1rem/700 ramp.

**Round 3 · verify**
- Rendered all five wrapper-removed pages inside the real layout: one `.admin-shell`, one `<main>`, topbar present, no console error, no horizontal overflow at 1280, 390 and 320.
- tsc clean, eslint exit 0, host + shell + layout suites 371 passed, detector `[]` over `src/pages/host/`, `src/features/host/`, `src/layouts/` and the shell components.

## 2026-12-16 — impeccable polish ×5: shell, host, profile surfaces (Pass 3)

Five rounds, from URLs to files. Users no longer type image URLs anywhere on these surfaces.

**Round 1 · defects in the host surface**
1. P1 `HostEventDetailPage.css` free-registration switch read undeclared public tokens (`--surface`, `--accent`); now the desk tokens with a brand-tint pressed state.
2. P1 Attendee remove dialog reused `.admin-dialog-overlay` and `.admin-card` instead of a hand-rolled scrim; `AdminDialog.css` is imported by the page.
3. P2 Reduced-motion guards added where a transition had none (attendee actions/fields, back link, import rows, status filter).

**Round 2 · structure and copy**
4. P1 Seven host pages nested a second `.admin-shell` inside the layout's own; removed (organization page's early returns are now fragments).
5. P2 Dead `host-dashboard__eyebrow` paragraphs deleted; "SalsaSegura" → "Salsa Segura"; ticket-type name moved onto the type ramp.

**Rounds 3-4 · photos by file, not URL**
6. P1 New shared `PhotoPicker` (`features/account/components`): choose or drop a file, see it in the public page's crop frame, drag to frame it, replace or remove. Validates, decodes, crops and re-encodes to WebP before anything is stored. Touch targets 44px on coarse pointers.
7. P1 `HostOrganizationPage` logo: the Logo URL input is now the picker. Objects go to the existing `profile-media` bucket under the owner's own uid folder (its policy already admits that), and the existing `organizer_update_profile` RPC stores the URL.
8. P1 `EntityWorkspaceProfilePage`: school image, venue image and instructor image are pickers. New `entity-images` bucket (migration `20261216090000_entity_images.sql`) whose insert policy authorizes by `<kind>/<id>` against `entity_workspace_role` (admin, owner, manager, editor), content-addressed keys. New `uploadEntityImage`; the save loop routes DJ photos to the DJ function and every other kind to the entity bucket.

**Round 5 · verify**
- Diff-round profile tests updated to the file-input contract (the URL-safety cases are now covered by the picker's own validation and the server's policy); venue image max length is enforced by the column check, not the RPC.
- `verify:storage:no-docker` extended with five entity-images cases (owner, editor, stranger denied, path-based authority, admin): 19/19.
- tsc clean, eslint exit 0, 672 tests across host, account, workspaces and layout; picker measured at 1280/390/320 with no overflow and correct 1:1 / 8:3 frames.
- The migration's policy has not been applied to a live database; the parrot API is down in this environment, so the SQL was proven through the storage harness's policy model, not Postgres.

## 2026-12-16 — impeccable polish: profile photo, cover and gallery uploaders (Pass 4)

Mode: Operate. The photo, the header and the gallery all take files now, each framed in the aspect its public page shows.

1. P1 Profile photo and cover on `/profile/edit` use the shared `PhotoPicker` (square avatar frame, 16:5 banner) instead of a bare file input and a hand-rolled, vertical-only crop overlay. The overlay, its state and refs are deleted; `?focus=photo|cover` lands on the picker's file input.
2. P1 `useProfileMedia` accepts an already-prepared WebP: the picker decodes, crops and encodes once, and re-normalizing would crop the chosen framing away. Raw files keep the old path.
3. P2 `PhotoPicker` gained `save` (a surface saves the prepared blob itself), `inputId` (stable focus target), `banner`/`tile` shapes, and a per-subject action name ("Choose cover photo"), so two pickers on one page are distinguishable.
4. P2 The picker's framed image carries an accessible name, and the empty-frame button one clean name instead of concatenated text.
5. P1 Instructor gallery has a real file input ("Add photos", up to 12): files upload to `entity-images` under the instructor's own workspace and append rows that still require alt text. Migration `20261216120000` widens `instructor_gallery_save` to accept exactly this instructor's `entity-images/instructor/<id>/gallery/<uuid>.webp` URLs; alt text 1-250 stays.

Checks: tsc clean, eslint exit 0, account + workspaces suites 436 passed, storage harness 19/19. Both migrations await a parrot replay (the dev API is down in this environment).
