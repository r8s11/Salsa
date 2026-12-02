# Session 56: Manage invitations and join requests on one night

**Runner:** Sonnet. **Needs:** 54, 55.

- **Contract:** [Shared event posting and lineups](../../superpowers/specs/2026-12-01-shared-event-posting-design.md). Apply only the scope below and the common session rules.
- **Read / change scope:** `src/features/events/`, `src/features/entities/components/DjProfile.tsx`, `src/features/workspaces/`, `src/pages/UserEventEditPage.tsx`. Within named directories, trace the existing feature before editing; include directly affected callers and tests only.
- [ ] **Deliver:** Expose invite, request, approve, decline, remove and consent-to-return actions in context, plus an in-app pending list. Read accepted/public credits from the canonical event. Do not depend on email or follower notifications.
- [ ] **Acceptance:** Browser benchmark: DJ posts, invites performer, grants editor; editor approves teacher; second DJ joins. Artist removes credit, declines a re-invite, then agrees to return. Check one event URL, correct public lineup, denied editor actions and mobile/desktop.
- [ ] Run the applicable SQL, UI, or documentation checks in `docs/plans/phases-rules.md`; record commands and results. Commit locally and update only this session’s status row.

## Handoff

<!-- After execution: files/symbols; decisions or caveats; checks and results. -->
- Files/symbols: `eventCreditsRepo.ts`; `EventCreditRequestsPanel.tsx`; `EventJoinRequests.tsx`; `PersonalCreditRequest.tsx`. Added invite search, pending invitation accept/decline, approved-credit removal, and response handling.
- Decisions/caveats: Reused existing consent and join-request RPCs; no migration or email dependency. Browser benchmark tool unavailable in this run.
- Checks/results: `npx tsc --noEmit -p tsconfig.json` passed; focused ESLint passed; 4 Vitest files passed, 14 tests.
