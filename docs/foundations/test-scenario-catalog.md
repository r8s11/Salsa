# Test scenario catalog

## Purpose

Point readers to the one scenario catalog, and restate the rules that keep a test
isolated and repeatable. Use it before you write a fixture or a database test.

## Scope

Covers isolation, determinism and fixture reuse. The 20 scenarios, their nine
fields, the implemented-versus-proposed map and the P0–P3 build order live in
`docs/operations/test-scenario-catalog.md`. This contract does not copy them.

## Rules

1. Reuse an existing harness before you add one. The layers are Vitest with jsdom,
   Vitest with node, `supabase/tests/*.sql`, the disposable acceptance script and
   the storage acceptance script.
2. No browser runner exists. Browser proof is a manual run with screenshots in the
   session evidence folder. Do not add Playwright, Cypress or Puppeteer for this
   work.
3. A database test runs inside `begin` and rolls back. It uses a per-file schema
   and a fixed JWT claim.
4. A full-stack test uses a disposable cluster, a random port and a temporary
   directory that is deleted on exit.
5. Never point a test at production or a shared staging database.
6. Use a fixed date. Relative time is allowed only where the workflow needs it.
7. One transaction per SQL file, one unique suffix per run, no shared mutable
   fixture across files.
8. Do not enable file parallelism until the shared actor factory proves no
   cross-file state. `vite.config.ts` sets `fileParallelism: false` for a reason.
9. A scenario states its negative assertion. A test that proves only the happy path
   is incomplete.
10. Record the command and the result. A passing claim without a command is not
    evidence.

### Fixtures to reuse

| Need | Reuse |
| --- | --- |
| City | `src/test/mockMetros.ts` |
| Workspace and roles | `src/features/workspaces/pages/workspaceTestKit.tsx` |
| Listing request | `src/features/listingRequests/listingRequestTestKit.ts` |
| Event card | `src/stories/eventCardFixtures.ts` |
| DOM shims | `src/test/setup.ts` |
| SQL roles and JWT | the per-file harness in `supabase/tests/*.sql` |
| Full RPC stack | `scripts/artist-rsvp-acceptance/verify.mjs` |
| Storage | `scripts/storage-acceptance/verify.mjs` |

## Existing implementation references

| Topic | Source |
| --- | --- |
| Scenario catalog and plan | `docs/operations/test-scenario-catalog.md` |
| Test setup | `src/test/setup.ts` |
| Parallelism and projects | `vite.config.ts` |
| SQL harness examples | `supabase/tests/listing_requests.sql`; `supabase/tests/scene_board_security.sql` |
| Acceptance runner | `scripts/artist-rsvp-acceptance/verify.mjs` |
| Repository testing rules | `AGENTS.md` → **Testing** |

## Verification status

The catalog, the setup file and the harness examples were read on 2026-12-11 and
2026-12-12. No test was executed for either document.

## Related sessions

412 owns this contract. Consumers: 136–142, 208–263, 398–414.

## Ownership

Session 412. A new scenario or fixture updates the operation catalog first.

## Known gaps

- No shared SQL actor factory exists. Each file declares its own UUIDs and roles.
- No shared event, request or consent factory exists.
- No concurrency helper exists.
- No database-level account-deletion fixture exists.
- Four workflows have no schema, so their scenarios stay policy-only.

## Last verification date

2026-12-12.

## Session 412 verification (2026-12-13)

Fixture surfaces verified present: `src/test/setup.ts`, `src/test/mockMetros.ts`, `src/features/workspaces/pages/workspaceTestKit.tsx`, `src/features/listingRequests/listingRequestTestKit.ts`. Shared fixtures must keep deterministic ids/dates (no `Date.now()`). Remaining gaps unchanged: no shared SQL actor/event/consent factory, no concurrency helper, no account-deletion DB fixture.
