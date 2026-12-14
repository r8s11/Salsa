# Phase 12 Analytics Report

## Existing-infrastructure audit

Sessions 131 and 132 provide anonymous daily counter writes and internal inquiry aggregates.
The product already has DJ stats, owner workspace role checks, admin analytics RPC patterns,
and privacy-signal handling. Session 133 wraps these sources with owner/admin reads and no
new tracking system.

## Implementation summary

An owner-only instructor Stats route and an admin platform section show separate pilot
metrics and fail-closed states. Segments, saves and cohort rates are not exposed while no
suppression threshold or maturity window is approved.

## Files changed

- `supabase/migrations/20261210080000_instructor_analytics_reads.sql`
- `src/features/workspaces/api/workspacesRepo.ts`
- `src/features/workspaces/pages/InstructorStatsPage.tsx`
- `src/features/workspaces/pages/InstructorStatsPage.test.tsx`
- `src/features/admin/api/analyticsRepo.ts`
- `src/features/admin/pages/AdminAnalyticsPage.tsx`
- `src/features/admin/pages/AdminAnalyticsPage.test.tsx`
- `src/shared/analytics/instructorStats.ts`
- `src/components/desk/InstructorMetricList.tsx`
- `src/components/desk/instructorStats.css`
- `docs/operations/analytics.md`

## Database changes

One migration adds `instructor_owner_stats(uuid)` and `admin_instructor_stats()`.
Both are SECURITY DEFINER reads. Direct table access remains revoked.

## Security considerations

The owner RPC requires the active verified controller and owner role.
Managers, editors, delegates, school managers and other owners are denied.
The admin RPC requires `public.is_admin()` and returns platform totals only.
No listing, inquiry, user, email or message key is returned.
No ranking or click-to-inquiry conversion is computed.

## Tests actually run

- Passing: `npx vitest run src/features/workspaces/pages/InstructorStatsPage.test.tsx src/features/admin/pages/AdminAnalyticsPage.test.tsx` — 32 tests.
- Passing: `npx tsc --noEmit -p tsconfig.json`.
- Passing: scoped ESLint for changed TypeScript/React files.
- Passing: `npm run check:docs`.
- Blocked: `node scripts/artist-rsvp-acceptance/verify.mjs --case K133`; replay stops in unrelated migration `20261210070000_instructor_discovery_extensions.sql` with mismatched parentheses.
- Not run: signed-in 390/1280 browser acceptance; unblocker is browser and disposable account fixtures.

## Outstanding issues

- Migration `20261210080000` is applied to the parrot dev database (2026-12-11 UTC, with the eight migrations queued before it; dev records 166 versions, backup at `~/salsa-dev-backups/dev-20261211-024755.dump`). It remains unapplied to production, which lacks every migration from `20261210010000` onward.
- Counter arming remains an owner action and has not run.
- Minimum suppression threshold and response cohort maturity window are not approved.
- Production analytics data and live role fixtures were not used.

## Acceptance criteria

- Blocked: K133 replay and role matrix.
- Blocked: owner/admin browser screenshots and keyboard proof.
- Passing: application state tests, if focused suites pass.
- Passing: no popularity wording, subject to the final source scan.
- Blocked: live or deployed readiness; no counter arming or production command ran.

## Recommended next phase

Phase 13 should review RPC authorization, guest boundaries and confidential email delivery
before any production deployment or counter arming.
