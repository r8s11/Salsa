# Session 58: Link separate DJ and artist profiles

**Runner:** Sonnet. **Needs:** 57.

- **Contract:** [Shared event posting and lineups](../../superpowers/specs/2026-12-01-shared-event-posting-design.md). Apply only the scope below and the common session rules.
- **Read / change scope:** `src/features/entities/components/DjProfile.tsx`, `src/features/entities/`, `src/features/workspaces/`, `supabase/migrations/`. Within named directories, trace the existing feature before editing; include directly affected callers and tests only.
- [ ] **Deliver:** Link profiles bidirectionally with authority over both or explicit approval by the other representative. Do not merge IDs or sync permissions.
- [ ] **Acceptance:** Same stage name is insufficient. Both public links resolve; teaching and DJ credits lead to the correct distinct profiles. A unilateral link cannot gain workspace access.
- [ ] Run the applicable SQL, UI, or documentation checks in `docs/plans/phases-rules.md`; record commands and results. Commit locally and update only this session’s status row.

## Handoff

<!-- After execution: files/symbols; decisions or caveats; checks and results. -->
- Files/symbols: `artist_dj_link_requests`; `artist_dj_link_request`; `artist_dj_link_decide`; `artist_dj_link_unlink`; `DjProfile.tsx`; `InstructorProfile.tsx`; `entitiesRepo.ts`.
- Decisions/caveats: Linking is explicit and canonical through `artists.dj_id`. Requests require other-profile authority; both-side authority links directly. IDs and memberships stay separate.
- Checks/results: Migration replay passed U1-K103; typecheck and ESLint passed; 9 focused public-profile tests passed.
- Checks: fresh verification passed on the current tree (2026-12-13).
- Evidence: passed — `artist_dj_link_request` present in `supabase/migrations/20261202070000_dj_artist_profile_links.sql`; `npx vitest run src/features/workspaces` passed 200 tests (2026-12-13).
