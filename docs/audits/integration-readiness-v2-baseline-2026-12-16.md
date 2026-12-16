# Integration readiness v2 baseline audit — 2026-12-16

Audited claimed `HEAD 92394527`, then reverified current local `HEAD 09397344` after the submission-label fix. The v2 task map is `docs/plans/phases.md` under P3-IR2. V2 marks unresolved-location queue, recurrence/schedule mounting, and submission test failures complete; do not re-add those gaps. Follow-up task IDs below match that task map.

| Finding | Status | Current evidence | Remaining work / dependency |
|---|---|---|---|
| Address autocomplete in event submission | OPEN | `src/components/forms/AddressAutocomplete.tsx` and `.test.tsx`; no production callsite. | Wire into submission form (803). |
| Unresolved-location queue | COMPLETE | `/admin/geography`; `AdminGeographyPage`, `useGeographicOverview`, `admin_geographic_overview()`; `20261215000800_admin_geographic_overview.sql`; `AdminGeographyPage.test.tsx`. | None; protect from reimplementation. |
| Geographic assignment explanation persistence/UI | PARTIAL | `src/features/metros/model/assignmentExplanation.ts` creates summaries; no persistence/UI caller. | Persist and display explanations (807); use canonical assignment result. |
| Geographic search and discovery-region wiring | PARTIAL | `src/features/search/model/geographicSearch.ts`, `src/features/metros/model/discoveryRegions.ts` and model tests; no production caller found. `/discover` routes to `EntityDirectoryPage`. | Connect suggestions to `/discover` (805), then region membership to queries (806; depends on 805). |
| Monitoring activation/instrumentation | BLOCKED BY OWNER | `supabase/functions/admin-analytics-monitor/index.ts`, `admin_analytics_monitoring()`, `AnalyticsMonitoring.tsx`. UI states scheduler activation requires separate authorization. | Prepare evidence/runbook only (808, 835); neither authorizes activation/deployment. |
| Draft autosave/recovery UI | PARTIAL | `useSubmitEventForm.ts` uses `draftRecovery`; shared `useAutosave.ts` and `AutosaveStatus.tsx` have no production callers. | Integrate autosave (809), then truthful status and recovery banner (810, 811; depend on 809). |
| Recurrence and schedule mounting | COMPLETE | `src/utils/series.ts` `resolveSeriesOccurrences()` called by `src/features/calendar/Calendar.tsx`; `/calendar`, `/events/:id`; `scheduleEntriesRepo.ts`, `PublicSchedule.tsx`. Tests: `series.test.ts`, `scheduleEntriesRepo.test.ts`, `PublicSchedule.test.tsx`. | None; protect from reimplementation. |
| RSVP cancellation/questions/capacity | PARTIAL | `/events/:id/rsvp`, instructor RSVP routes; `artist_rsvp_update`, `artist_rsvp_remove`; `20261114235900_artist_workshop_rsvp.sql` supports capacity/waitlist. Ticket registration renders configured questions; artist RSVP question answers are absent. | Map contract (812), persist answers (813), add management/guest UI (814), then verify cancellation/capacity/waitlist (815). Dependencies: 813→814; 812–814→815. |
| QR decoding | BLOCKED BY OWNER | `src/features/tickets/components/QRScannerPanel.tsx` exposes scanner states and says scanning library is parent-selected; no decoder. | Evaluate options (816); decoder implementation 817 is held for owner approval; trusted lookup/check-in (818) depends on 817. |
| Payment provider | BLOCKED BY OWNER | `PaymentMethodPanel.tsx` exists; no provider integration found. | Provider decision brief (833), then readiness boundary (834); no provider selection or account creation authorized. |
| Promoter backend | OPEN | `src/features/promoters/` and `src/features/phase3/` contain UI; no promoter repository/RPC/schema calls found. | Define contract (819), schema/RLS/audit (820), service layer (821); UI integrations depend on 821. |
| Audience import | OPEN | Import-review UI exists; no contact persistence/import commit path found. | Consent/data contract (827), persistence/enforcement (828), audience views (829), then safe import (830). Depends on promoter schema and consent contract. |
| Campaign delivery | BLOCKED BY OWNER | Campaign UI exists in `src/features/phase3/`; no persistence/send backend found. | Campaign persistence/scheduling (831) can precede provider-neutral delivery; 832 is held for provider approval. Depends on audience persistence/consent (828–829). |
| Submission access-suite duplicate “Your info” | COMPLETE | At claimed HEAD `92394527`, `EventForm.tsx` rendered “Your info” in both a `Form sections` link and section heading; access suite reported multiple matches, not conditional double rendering. Renamed only nav link to “Contact info”; tests assert one “Your info” text in anonymous/authenticated states and link target `#event-form-submitter`. Local commit `09397344`; equivalent commit `16c7a512` pushed to `origin/main`. | None. Access checks and help copy preserved. |
| Known submission test failures | COMPLETE | `npx vitest run src/features/submit-event src/pages/SubmitEventPage*.test.tsx`: 13 files, 198 tests passed. After the fix, access + related submit-page + shared EventForm suite: 5 files, 102 tests passed. | None; do not create a failure task from the old report. |

## Worktree and coordination

At audit time, local `main` was `ahead 5, behind 77` after fetching. Working tree had 207 modified/untracked entries. Relevant in-progress files include `src/features/tickets/components/CheckInDashboard.tsx`, `CheckoutPage.tsx`, `ManualGuestEntry.tsx`, `AttendeeRow.test.tsx`, plus phase3 promoter/editor components. Coordinate before sessions 813–818 and 819–832 touch overlapping ticket/promoter UI. Preserve all existing uncommitted changes. Local and pushed submission-label commits have different hashes because local `main` diverges from `origin/main`; do not rebase the four pre-existing local commits as part of these sessions.

`trail check` scanned 270 changed files and failed on unrelated pre-existing conflicts in `AGENTS.md` and `Findings.md`; neither task file conflicted. Focused ESLint passed for `EventForm.tsx` and `SubmitEventPage.access.test.tsx`. No browser/manual checks performed. No production DB/provider/scheduler actions performed.

## Recommended dependency order

1. 803 → 804 for autocomplete (804 also depends on 803); 805 → 806 for discovery regions; 807 for assignment explanations.
2. 808 and 835 are evidence/runbook only; owner authorization required before monitoring activation.
3. 809 → 810 and 811 for draft persistence/status/recovery.
4. 812 → 813 → 814 → 815 for artist RSVP questions and final cancellation/capacity verification.
5. 816 can evaluate QR decoder; 817 is held for owner approval, so 818 waits on 817.
6. 819 → 820 → 821 for promoter backend; then promoter UI/attribution/commission work. 827 → 828 → 829 precedes 830 and 831; 832 remains owner-held.
7. 833 → 834 for payment readiness only; provider selection remains owner-gated.
8. 836 and 837 only after their declared dependencies complete. IDs 802, 809, etc. remain governed by `docs/plans/phases.md`; complete rows above are excluded from new implementation work.
