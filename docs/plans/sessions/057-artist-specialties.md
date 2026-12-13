# Session 57: Represent multiple artist specialties

**Runner:** Sonnet. **Needs:** 56.

- **Contract:** [Shared event posting and lineups](../../superpowers/specs/2026-12-01-shared-event-posting-design.md). Apply only the scope below and the common session rules.
- **Read / change scope:** `src/features/entities/`, `src/features/workspaces/`, `src/features/entity-matching/`, `supabase/migrations/`. Within named directories, trace the existing feature before editing; include directly affected callers and tests only.
- [ ] **Deliver:** Use Artist across discovery, workspace, claims and posting. Allow musician, dance performer and instructor together. Preserve instructor search, old URLs and credits. Keep event roles specific to each night.
- [ ] **Acceptance:** One profile shows three specialties, is found through instructor search and the old URL, but shows only its selected credit on a given night.
- [ ] Run the applicable SQL, UI, or documentation checks in `docs/plans/phases-rules.md`; record commands and results. Commit locally and update only this session’s status row.

## Handoff

<!-- After execution: files/symbols; decisions or caveats; checks and results. -->
- Files/symbols: `entity_access_public_ref`; `entity_workspace`; `entity_profile_save`; `InstructorProfile.tsx`; `EntityWorkspaceProfilePage.tsx`. Added linked artist specialties and public profile rendering.
- Decisions/caveats: Canonical specialties are Instructor, Musician and Dance performer. Saving Instructor always includes the Instructor specialty. Browser automation unavailable; dev routes responded.
- Checks/results: Typecheck and ESLint passed; workspace 28 tests passed; focused public instructor test passed; migration replay passed through U1-K103.
- Checks: fresh verification passed on the current tree (2026-12-13).
- Evidence: passed — `entity_access_public_ref` present in `supabase/migrations/20260930000000_entity_accessibility.sql`; `npx vitest run src/features/workspaces` passed 200 tests (2026-12-13).
