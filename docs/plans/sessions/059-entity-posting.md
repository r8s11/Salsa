# Session 59: Add shared posting to entity workspaces

**Runner:** Sonnet. **Needs:** 51, 57.

- **Contract:** [Shared event posting and lineups](../../superpowers/specs/2026-12-01-shared-event-posting-design.md). Apply only the scope below and the common session rules.
- **Read / change scope:** `src/features/workspaces/`, `src/features/artist-rsvp/`, `src/features/host/`, `src/features/submit-event/`. Within named directories, trace the existing feature before editing; include directly affected callers and tests only.
- [ ] **Deliver:** Use managed venue, school, organizer and artist context in the shared form. Prefill venue where appropriate; let artists host at another school or location. Preserve existing workshop signup, acknowledgement and private roster behavior.
- [ ] **Acceptance:** Venue owner posts at own venue; artist posts at another school without gaining school permissions; organizer posts without duplicate listing. Check signed-out and unauthorized entry, workshop RSVPs and both viewport sizes.
- [ ] Run the applicable SQL, UI, or documentation checks in `docs/plans/phases-rules.md`; record commands and results. Commit locally and update only this session’s status row.

## Handoff

<!-- After execution: files/symbols; decisions or caveats; checks and results. -->
- Files/symbols: `WorkspaceFrame.tsx`; `SubmitEventPage.tsx`; `useSubmitEventForm.ts`. Managed venue, school, artist and DJ workspaces now open shared posting with canonical context.
- Decisions/caveats: Context URL prefill is public-data-only and never grants venue, school or artist permissions. Artist/DJ context adds listing review links without changing workspace access or artist RSVP behavior.
- Checks/results: Migration replay passed U1-K103; typecheck and ESLint passed; 45 focused SubmitEventPage and workspace tests passed; `/submit` and `/host` route smoke checks passed.
- Checks: fresh verification passed on the current tree (2026-12-13).
- Evidence: passed — `npx vitest run src/features/workspaces` passed 200 tests (2026-12-13), covering shared posting in entity workspaces.
