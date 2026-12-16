# Session 803: Wire AddressAutocomplete into event submission

**Phase / stage:** P3-IR2 — Integration Readiness v2 (IR2-002)
**Session:** `sessions/803-address-autocomplete-event-submission.md`
**Needs:** 802
**Status:** todo
**Model:**
**Date:**

## Assigned work

Find the event submission form and its location/address fields. Integrate the existing `src/components/forms/AddressAutocomplete.tsx` using the existing metro catalog and structured-selection contract. Preserve manually entered addresses, correction behavior, field validation, keyboard navigation, and form submission semantics. Do not add an external geocoding dependency. Ensure the chosen suggestion populates the canonical structured fields expected by the existing event creation pipeline; do not silently infer a metro from an ambiguous address.

## Acceptance criteria

Mandatory checks: submission-tests, lint, build, docs, session-evidence

- **Done when:** The production event submission form uses the existing component; selected values reach the existing submit payload correctly; manual entry and correction still work; component and form tests cover selection, keyboard use, unresolved input, and submission.

The production event submission form uses the existing component; selected values reach the existing submit payload correctly; manual entry and correction still work; component and form tests cover selection, keyboard use, unresolved input, and submission.
- Type: Integration. Imported from the Integration & Operational Readiness Prompts v2 pack (IR2-002); that prompt is the task contract. Verify the reported gap still exists at HEAD before changing code; if already complete, record proof instead of rebuilding.
- Record evidence in the handoff below, then run `npm run check:evidence -- --session 803`.

## Mandatory preparation

1. Inspect the current branch, git status, recent commits, repository instructions (AGENTS.md), and the current implementation.
2. Search for existing components, RPCs, repositories, and utilities before creating anything. Reuse the established seam.
3. Preserve pending-versus-approved visibility, canonical entity relationships, privacy/consent boundaries, and server-side authorization. Client-side visibility is never the security boundary.
4. Do not deploy, run production writes, activate scheduled jobs, create provider accounts, or use credentials without owner authorization.
5. Check for uncommitted work in target files; stop and report conflicts instead of overwriting.

## Handoff

### 2026-12-16 implementation evidence

- Files: `src/components/forms/AddressAutocomplete.tsx`, `src/components/forms/AddressAutocomplete.test.tsx`, `src/features/events/components/EventForm/EventForm.tsx`, `src/features/events/components/EventForm.addressAutocomplete.test.tsx`, `src/pages/SubmitEventPage.tsx`, `src/pages/SubmitEventPage.access.test.tsx`, `Findings.md`, this handoff.
- Behavior: `/submit` offers registered-metro address suggestions; selections populate the existing submission payload, manual corrections remain possible, and unresolved assignments preserve the current metro.
- Check submission-tests: passed — 10 test files, 153 tests with test-only Supabase placeholders.
- Check lint: passed — focused ESLint on all six changed implementation and test files.
- Check build: passed — Vite build and 45 stable routes; isolated worktree has no Supabase configuration.
- Check docs: passed — `npm run check:docs`.
- Check session-evidence: passed — `npm run check:evidence -- --session 803`.

**Acceptance:** Met. `/submit` now uses the existing `AddressAutocomplete` with the registered metro catalog. A selected suggestion fills the existing address field and changes the metro only when assignment is unambiguous. Changing metro clears dependent borough/neighborhood values; an unresolved suggestion preserves the current metro. Visitors can still type and correct the address. Component tests cover pointer selection, keyboard selection, Escape, and unresolved text; form tests cover selection, ambiguous assignment, correction, and the `draftToSubmission` payload; the public-page test verifies the `createSubmission` payload.

- **Evidence:** The focused suite passed 10 files and 153 tests; focused ESLint, production build, and documentation checks passed.

| Acceptance evidence | Command | Result |
|---|---|---|
| Component and form flows, including actual public submission payload | `VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY=test-key npx vitest run src/components/forms/AddressAutocomplete.test.tsx src/features/events/components/EventForm.test.tsx src/features/events/components/EventForm.addressAutocomplete.test.tsx src/features/events/components/EventForm/timezone.test.ts src/features/events/components/EventForm/types.test.ts src/pages/SubmitEventPage.access.test.tsx src/pages/SubmitEventPage.test.tsx src/pages/SubmitEventPage.extraction.test.tsx src/pages/SubmitEventPage.flyer.test.tsx src/pages/SubmitEventPage.routing.test.tsx --reporter=dot` | Pass: 10 files, 153 tests. |
| Changed TypeScript and tests | `npx eslint --max-warnings 0 src/components/forms/AddressAutocomplete.tsx src/components/forms/AddressAutocomplete.test.tsx src/features/events/components/EventForm/EventForm.tsx src/features/events/components/EventForm.addressAutocomplete.test.tsx src/pages/SubmitEventPage.tsx src/pages/SubmitEventPage.access.test.tsx` | Pass; no output. |
| Production typecheck/build and prerender | `npm run build` | Pass; Vite build completed and 45 stable routes prerendered without Supabase configuration. Existing chunk-size and GSAP dynamic-import warnings remain. |
| Documentation integrity | `npm run check:docs` | Pass. |
| Whitespace integrity | `git diff --check` | Pass. |
| Learning consistency | `trail check` | One conflict points to the uncommitted local planning copy `docs/plans/phases.md`; it is not staged. Other task-file matches are advisory. |

**Tested state:** `origin/main` at `51e8ae81` plus this session's six implementation/test files in the working tree. Verification timestamp: `2026-12-16T00:17:49-05:00` for the focused suite and build. Artifacts are the handoff and `src/features/events/components/EventForm.addressAutocomplete.test.tsx`; no screenshots were generated. No database changes, production writes, or deployments.

**Known limitations:** Suggestions use the local registered-metro catalog; no external geocoder or street-level resolution is introduced. Unassigned suggestions do not change metro or infer borough/neighborhood. The isolated build prerendered only stable routes because it had no Supabase configuration. The build also reports existing large-chunk and GSAP dynamic-import warnings.

- Files:
- Checks run:
- Evidence:
- Known limitations:
