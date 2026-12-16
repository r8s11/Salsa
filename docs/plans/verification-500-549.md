# Verification pass 500-549 — 2026-12-14

Verify-first pass: existing work credited, not rebuilt. Blocked/missing skipped with reasons. No code/DB/payment/email changes; no claims taken; nothing marked complete by this pass. Per-task detail lives in each playbook Handoff (Check-off line).

## How to use this report (next agent — read first)

No task 500-549 is checked off by this pass.
- EXISTS: code verified; only acceptance re-proof remains. Cheapest completions — do first.
- AUDIT DONE: read-only deliverable is §§548/550-553 of verification-550-602.md; completable after reviewer confirmation + Findings closeout.
- SPEC DRAFTED: draft from code evidence; needs approval before dependent builds.
- PARTIAL: named slice exists (often one of several surfaces — see 508's three-pathway finding). Credit it, close only the named gap.
- MISSING: prerequisites/decisions named per task must land first.
Gates for any completion: claim -> evidence -> `npm run check:evidence -- --session <id>` -> `npm run plan:review -- --complete <id>` -> release.

## 500 — PARTIAL — basics form exists in two surfaces
- Evidence: Public submit form (src/pages/SubmitEventPage.tsx, useSubmitEventForm) and admin composer (ComposerFields.tsx, AdminEventEditor.tsx) capture title/summary/description/category with validation in submit-event/model/validation.ts (8 files reference it).
- Gap/next: Organizer-scoped (non-admin, non-public) basics flow vs this acceptance not separately verified; two implementations exist (see 530). Next: verify organizer (/host) creation path uses same fields, then complete.

## 501 — PARTIAL — date/time handling exists, form acceptance unverified
- Evidence: convert.ts is sole datetime conversion (Temporal.Instant, timeZoneForDisplay chain); composer/submit forms carry start/end inputs.
- Gap/next: Multi-day/overnight input behavior and timezone display in organizer form not re-verified this pass. Next: exercise overnight + DST cases in the actual form.

## 502 — PARTIAL — venue matching exists
- Evidence: entity-matching feature (33 files): EntityMatchAssist, entityReview, AdminVenueMatchPanel; venue selection in submit/composer flows.
- Gap/next: 'Approved venues only' + needs-attention flagging vs acceptance not fully verified. Next: test select-existing-venue path end-to-end.

## 503 — EXISTS — standardized categories
- Evidence: Event types social/class/workshop/live_music/concert in model/types.ts; event_types[] with event_type mirror trigger; multi-category migration smoke tests exist.
- Gap/next: Free-text categories not the norm. Remaining: confirm organizer form exposes only standardized types (spot-check).

## 504 — PARTIAL — dance attributes exist, conditionality unverified
- Evidence: Event model carries dance style/level attributes in composer/submit fields.
- Gap/next: Conditional visibility by event type + search consistency not verified. Next: test On1/On2/Bachata + level fields across event types.

## 505 — PARTIAL — description editing exists, richness unverified
- Evidence: Description field in composer/submit with validation.
- Gap/next: Formatting/links/sanitization richness not verified this pass. Next: check editor capabilities + unsafe-content handling in code.

## 506 — PARTIAL — flyer upload exists
- Evidence: EventFlyersField.tsx and flyer upload/storage flows (214 flyer references); flyer-extraction prefill on /submit.
- Gap/next: Replace/remove/preview completeness in organizer flow unverified. Constraint: shared flyer objects must never be deleted while another event/series shows them.

## 507 — PARTIAL — composer navigation exists
- Evidence: Composer sections/dialogs (ComposerDialogs.tsx); AdminEventEditor form revisions tracked (autosave comment L589).
- Gap/next: Value-preservation across sections, focus behavior, field-level error indicators not re-verified. Next: keyboard-only walkthrough test.

## 508 — EXISTS — multiple creation pathways (finding)
- Evidence: save_event_with_entities RPC via eventComposerRepo.ts; createSubmission() -> event_submissions (submissionsRepo.ts); member_publish_event writes one approved events row with server-stamped posted_by/post_request_id.
- Gap/next: Finding for next agent: THREE pathways, not one — acceptance says 'one reusable pathway'. Consolidation decision needed before checking off; do not invent a fourth.

## 509 — PARTIAL — server gates exist
- Evidence: RLS/projection model: anon cannot read raw events; posted_by/post_request_id refused on direct client writes (events_guard triggers, per repo learning); /host gated RequireOrganizer.
- Gap/next: On-behalf-of-organizer abuse test not executed. Next: negative test creating for another organizer via RPC/API.

## 510 — PARTIAL — validation exists, single-owner unverified
- Evidence: Frontend validation in submit-event/model/validation.ts + DB constraints/triggers; admin composer reuses model validation.
- Gap/next: 'Regardless of interface' consistency (submit vs composer vs member publish) not proven. Next: invalid-input matrix across all three pathways (508).

## 511 — PARTIAL — duplicate safeguards exist
- Evidence: AdminDuplicateCheckPanel; post_request_id idempotency key on member publish; existing-night matching on public_events in client (repo learning).
- Gap/next: Organizer-creation idempotency (double-click/refresh/retry) not verified. Next: repeated-submit test per pathway.

## 512 — PARTIAL — media linked at save, failure cleanup unverified
- Evidence: Flyer URLs stored on event (image_url/image_urls mirror triggers); storage paths shared across duplicates/series.
- Gap/next: Cleanup-or-retain on failed creation not verified. Known hazard: deleting shared flyer object breaks other events — guard must check references.

## 513 — EXISTS/PARTIAL — canonical links at save
- Evidence: save_event_with_entities persists venue/organizer/instructor/school/artist links from entity-matching selections; canonical IDs, not copied names, in entity flows.
- Gap/next: Full matrix (all entity kinds via organizer path) not re-executed. Next: save event with each kind linked, verify rows.

## 514 — EXISTS/PARTIAL — preview component
- Evidence: ComposerPreview.tsx renders event presentation in admin composer (ComposerDialogs.tsx).
- Gap/next: Organizer-facing (non-admin) preview parity with public page not verified. Next: compare preview vs /events/:id render.

## 515 — EXISTS — moderation pipeline
- Evidence: Submission -> event_submissions -> approve_event_submission RPC; only approved events in public_events; member-publish is a separate direct-approved pathway (508 finding).
- Gap/next: Acceptance met for submission pathway. Caveat: member_publish bypasses queue by design — next agent must not 'fix' without product decision.

## 516 — PARTIAL — errors exist, recovery unverified
- Evidence: Form field errors + repo error handling in submit/composer flows.
- Gap/next: Actionable messages per failure class (validation/permission/storage/network) + data preservation not audited. Next: force each failure class, record UX.

## 517 — PARTIAL — tests exist, matrix not run
- Evidence: submissionsRepo.test.ts, composer/model tests, submit-form tests (15 submit-form files).
- Gap/next: Full creation matrix (authz/validation/persistence/links/media/dup/moderation) per 485 inventory not executed this pass. Next: run targeted suites, record results.

## 518 — EXISTS/PARTIAL — draft status in model
- Evidence: events.status includes draft (draft|pending|approved|rejected|cancelled|archived); only approved are public via projections.
- Gap/next: 'Consistently across backend' — every writer honoring draft semantics not audited. Next: grep writers for status handling.

## 519 — PARTIAL — projections protect drafts publicly
- Evidence: Public reads use approved-only views (public_events); raw events not anon-readable; host routes RequireOrganizer.
- Gap/next: Collaborator-level draft access rules not verified. Next: negative tests (other organizer, anon) against draft reads incl. RPCs.

## 520 — PARTIAL — draft save exists in editor flows
- Evidence: Draft status events savable without publication fields (status model + editor save paths; AdminEventEditor form revisions).
- Gap/next: Organizer autosave-to-draft completeness (519-safe) not verified end-to-end. Next: save incomplete event, reopen, compare partial fields.

## 521 — PARTIAL — autosave in admin editor
- Evidence: AdminEventEditor.tsx L589: 'Form revisions schedule autosave; callback identity must not restart it.'
- Gap/next: Debounce/retry/request-ordering + organizer-form autosave not verified. Next: inspect hook, test rapid edits + failed request retry.

## 522 — PARTIAL/UNVERIFIED — save indicator
- Evidence: Autosave scheduling exists (521); indicator states not verified in this pass.
- Gap/next: Next: check saving/saved/failed UI + aria-live in editor; screenshot/keyboard test.

## 523 — PARTIAL — reopen continues work
- Evidence: HostEditEventPage rereads organizer events after publish (repo learning); editors load saved event state.
- Gap/next: Refresh/navigation-away recovery specifically not tested. Next: refresh mid-edit test.

## 524 — PARTIAL — lists exist
- Evidence: AdminEventsTable (355-692) + organizer event lists exist with status/actions.
- Gap/next: Draft-specific listing (title/dates/status, continue/delete) not verified as organizer experience. Next: verify /host drafts view.

## 525 — MISSING/UNVERIFIED — skipped
- Evidence: post_request_id gives submit idempotency, but no draft versioning/concurrency control found.
- Gap/next: Needs DB version column/RPC check (parrot). Do not fake with frontend locks.

## 526 — MISSING — needs policy decision
- Evidence: No retention/cleanup rule found in code.
- Gap/next: Human/owner decision required: retention window + audit-preservation. Implementation before policy would risk deleting legitimate work.

## 527 — PARTIAL — editor tests exist
- Evidence: Admin editor/composer test suites exist.
- Gap/next: Autosave/recovery/concurrency/refresh/deletion scenarios not found as executed tests. Next: add via 485 fixtures; DB tests on parrot.

## 528 — EXISTS/PARTIAL — edit entry points
- Evidence: HostEditEventPage + AdminEventEditor routes exist behind organizer/admin gates.
- Gap/next: Owner/collaborator verification at entry not re-tested. Next: negative access test.

## 529 — EXISTS/PARTIAL — editor loading
- Evidence: Editors load event + linked entities (eventsRepo, entity links, flyers); HostEditEventPage refetch pattern documented.
- Gap/next: All-relationships-intact matrix not re-executed. Next: load event with venue+participants+flyer, diff against DB.

## 530 — PARTIAL — shared within admin, divergent overall
- Evidence: ComposerFields/AdminEventEditor shared in admin; public SubmitEventPage is a separate implementation (useSubmitEventForm).
- Gap/next: Acceptance 'creation and editing use consistent components/validation' fails across public-vs-admin split today. Next: inventory divergence, plan unification — do not duplicate a third form.

## 531 — EXISTS/PARTIAL — update via RPCs
- Evidence: save_event_with_entities handles updates; host publish RPCs exist (return void; clients reread — repo learning).
- Gap/next: Partial-update field-preservation matrix not re-run. Next: edit one field, diff row/relations.

## 532 — PARTIAL — links persist on save
- Evidence: Entity links written via save RPCs; untouched links have no reason to change in current code paths.
- Gap/next: Explicit-change-only semantics + orphan tests not verified. Next: save without touching links, assert link rows unchanged.

## 533 — MISSING/UNVERIFIED — skipped
- Evidence: No stale-write detection found for event edits (draft versioning also missing, 525).
- Gap/next: Needs version check at RPC/DB layer (parrot).

## 534 — PARTIAL — server authorization pattern exists
- Evidence: RPC-mediated writes + RLS + role-gated routes (/admin RequireReviewer, /host RequireOrganizer).
- Gap/next: Per-update authorization audit incl. admin-only ops not executed. Next: unauthorized-update negative tests.

## 535 — PARTIAL — pipeline exists, field rules not implemented as spec
- Evidence: Moderation approval required for submission pathway; member-publish separate (515).
- Gap/next: Field-sensitivity reapproval rules (492 spec, still todo) not found implemented. Next: implement only after 492 approved; sensitive fields = venue/date/description/content.

## 536 — EXISTS/PARTIAL — flyer replace safeguards known
- Evidence: Shared-object hazard documented and guarded in editor flows: only delete flyer when no other event/series still shows it; image_urls trigger caveat known.
- Gap/next: Next: replace+remove flyer on duplicated event, verify sibling event intact (both loaded and unloaded duplicates).

## 537 — PARTIAL — tests exist
- Evidence: Admin editor/composer suites.
- Gap/next: Concurrency + reapproval scenarios missing (depend on 533/535). Next: add after those land.

## 538 — PARTIAL — matching components, no generic picker
- Evidence: EntityMatchAssist + entityReview* + AdminVenueMatchPanel (33 entity-matching files) search/select entities; no shared EntityPicker component found (picker hits unrelated).
- Gap/next: Generalizing entity-matching into one picker = refactor decision. Next: inventory per-entity pickers before building another.

## 539 — EXISTS/PARTIAL — venue connection
- Evidence: Venue matching/selection in submit + admin (AdminVenueMatchPanel); canonical venue_profiles + public venue pages.
- Gap/next: Profile-link/geo display completeness not re-verified. Next: connect venue, check public event + venue page.

## 540 — PARTIAL — organizer association exists
- Evidence: Organizer entities + host ownership (posted_by, organizer_id paths) exist.
- Gap/next: Multiple-organizer association where architecture permits — unverified. Next: check schema/write paths for multi-organizer support.

## 541 — PARTIAL — school links exist
- Evidence: School entity-matching + school submissions integration; school profiles with events/classes.
- Gap/next: Persistence/display matrix not re-run this pass. Next: link school, verify profile listing.

## 542 — EXISTS/PARTIAL — instructor links
- Evidence: Instructor canonical links in entity-matching + instructor profiles/sections; school class instructor overlays exist.
- Gap/next: Multiple instructors + role-specific participation matrix unverified. Next: two instructors different roles, verify public page.

## 543 — EXISTS/PARTIAL — DJ/artist links
- Evidence: event_djs canonical links; DJ Phase 3 reads approved public_dj_performances (repo learning); artist links exist.
- Gap/next: Multiple performers/roles matrix unverified. Next: multi-DJ event, verify profile appearances without duplicates.

## 544 — PARTIAL — DB integrity mechanisms exist
- Evidence: FKs, mirror triggers (event_type/image_url), guard triggers (posted_by refusal) in migrations.
- Gap/next: Orphan/duplicate/invalid-combination audit not executed. Next: integrity queries on parrot; fix only verified gaps.

## 545 — PARTIAL — review/submission flow exists
- Evidence: EntityMatchAssist + entityReviewClient submit missing entities into review; submission/moderation workflows reused.
- Gap/next: Truly inline (without leaving event flow) + no-auto-publish guarantee not re-verified. Next: create missing venue inline, confirm unapproved until moderated.

## 546 — EXISTS/PARTIAL — profile display
- Evidence: Profile kit (profile/sections) renders linked events on entity pages; DJ performances from canonical links.
- Gap/next: Duplicate-card check across all entity kinds not executed. Next: entity with one event linked twice ways, count cards.

## 547 — PARTIAL — matching tests extensive
- Evidence: entityMatching suite: EntityMatchAssist, entityReview*, useEntityMatchSuggestions, prefill tests.
- Gap/next: Selection/saving/editing/permissions/inline/removal/display matrix not run as one suite. Next: run entity-matching + profile tests, record.

## 548 — AUDIT DONE — see verification-550-602.md §§550-553
- Evidence: Recurrence verified: series_id/event_series in migrations, src/utils/series.ts weekly|monthly zoned generation, series.test.ts, calendar renders occurrence rows via public_events.
- Gap/next: Safest strategy recorded there: extend existing series model, no duplicate. This audit session is completable on that evidence (read-only).

## 549 — SPEC DRAFTED from code — needs approval
- Evidence: Inferred model: series parent + occurrence event rows sharing series defaults/flyer; stable series identity via series_id; occurrences independently editable rows.
- Gap/next: Formal spec (this session) not yet approved/written as contract. Next: write spec from code evidence, reviewer approves, then 550+ builds align.

## Note on 548/549
At pass time, sessions 548 and 549 are absent from docs/plans/backlog.yaml and docs/plans/sessions/ (check:plan passes without them) — appears already completed/removed by another pass. No handoff added; verdicts above recorded for traceability only.
