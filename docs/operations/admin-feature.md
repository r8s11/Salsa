# Listings Desk engineering guide

Start with the [29-page inventory](admin-page-inventory.md). Paths below are relative to `src/features/admin/` unless they start with `src/`. The UI organizes decisions. The database enforces them. See the [authorization contract](../foundations/authorization-contract.md) before changing who can act.

## Where to change something

| Responsibility | Owner |
|---|---|
| Route, shell and navigation | `src/app/App.tsx`, `src/layouts/AdminLayout.tsx`, `components/shell/AdminPageHeader.tsx`, `components/shell/AdminViewTabs.tsx` |
| Permissions | `src/features/auth/components/RequireReviewer.tsx` wraps `/admin`; `RequireAdmin.tsx` additionally guards restricted routes. Keep capability checks and server authorizations even when a button is hidden. |
| Event moderation | `pages/AdminEventsPage.tsx`, `hooks/useAdminEvents.ts`, `components/events/AdminEventDecisionDialog.tsx`, `src/features/events/api/eventsRepo.ts` |
| Submission decisions | `pages/AdminSubmissionDetailPage.tsx`, `hooks/useAdminSubmissionList.ts`, `api/submissionsRepo.ts` |
| Entity claims and listing requests | `pages/AdminEntityClaimsPage.tsx` and `hooks/useAdminEntityClaims.ts`; `pages/AdminListingRequestsPage.tsx` and `hooks/useAdminListingRequests.ts`. Directory edits belong in `entities/`. |
| Table behavior | `components/common/AdminSortableHeader.tsx`, `AdminPagination.tsx`, `AdminTableLoading.tsx`, `AdminTableEmpty.tsx` and domain tables such as `components/events/AdminEventsTable.tsx` |
| Form validation | `model/adminEventForm.ts` (`validateAdminEventForm`), domain models and `entities/model.ts`. Leave server validation authoritative. |
| Status and feedback | `components/common/AdminStatusBadge.tsx`, `AdminQualityBadge.tsx`, `AdminErrorBanner.tsx`, `AdminToast.tsx`, `AdminConfirmDialog.tsx`, `AdminReviewPanel.tsx` |
| Styles | `src/styles/admin.css`, `src/styles/admin-base.css`, `src/components/desk/desk.css`, then component-local CSS. Use Desk tokens, not public gradients. |

## Ownership and boundaries

The directory structure is unchanged. Keep route coordination in `pages/`; single-domain components in `components/<domain>/`; shared admin widgets in `components/common/`; shell chrome in `components/shell/`. `entities/` already owns its own pages, model, API, hooks and components. Use `src/components/desk/` for actual shared Desk primitives, not business decisions. No new barrels or directory moves.

- List state: `hooks/useListState.ts` parses and applies URL changes. `usePageWindow` clamps only when totals are known. `hooks/usePagedList.ts` handles client-side paging and sorting. Events, venues, users and organizer requests share this path. Do not substitute it for server paging or the founder queue's local state.
- Query lifecycle: `hooks/useResolvedRecord.ts` handles record resolution. `useAdminActivity`, `useAdminAnalytics`, `useAdminVenues`, `useAdminUsers` and `useAdminTaxonomy` own their domain reads. Reuse `usePendingRequestCounts` for counts. `useCsvEventImport`, `usePlatformSettings`, `useOrganizerAccess` and `useFounderInvitation` own distinct workflows.
- New page: add the lazy route under the correct guard in `src/app/App.tsx`. Check the shell navigation and help entry. Compose the existing header, states, table or form. Keep unsaved-change guards local when their navigation semantics differ.
- New action: start in the owning `api/*Repo.ts` or existing cross-feature repository, then expose it through a domain hook. Keep query keys, error reporting, invalidation, audit effects and confirmation order explicit. Announce success only after the server accepts the action. Never issue privileged writes from a component.
- Before merging: test allow and deny paths, deep links, empty/error recovery, keyboard focus, cancellation, failure and success. Run `npx vitest run src/features/admin src/features/auth/components src/layouts`, `npm run check:admin-tokens`, `npm run lint`, `npx tsc -b`, `npm test -- --run` and `npm run build`. Database-backed checks run on parrot only.

## Extraction log and deliberate boundaries

| Owner and consumers | Responsibility and risk | Focused proof |
|---|---|---|
| `model/organizerRequestsQuery.ts` → `applicantRow` | Organizer table and detail now project the same applicant; keep null and account status fields intact. | Table batch, 96 tests |
| `model/dateFormat.ts` → existing `formatAdminShortDate` and new `formatAdminLocalDate` | Organizer, venue and user tables keep US dates. Founder and submission tables keep viewer locale. Do not substitute fixed time zones or `dateStyle` for explicit fields. | Same table batch |
| `components/common/AdminReviewPanel.tsx` and `.css` | Claims and listing requests share tab identity, loading, retry, empty, list, focus, message and error styles. Each page still renders its own rows, scope, exit behavior and decision dialogs. | Both pages, 20 tests; panel transition test |
| `hooks/useReviewFeedback.ts` | Both review pages share live announcement and focus after success. No mutation or cache ownership. | Both review pages |
| `components/events/eventFilterSummary.ts` | Event page delegates ordered chips, removal callbacks, submitter display and drawer count. `AdminEventsFilterBar` consumes the existing `AdminFilterChip` contract. Page owns URL changes, selection, undo and bulk decisions. | Events batch, 76 tests |
| `model/itineraryEditor.ts` | Editor delegates draft construction, hydration, saved state and per-night ranking. No network effects; group each item once before ranking. | Editor and reducer, 20 tests |

Remaining candidates: analytics report sections and settings forms have distinct request and dirty-state lifetimes. Preserve those boundaries. The analytics shape checks share a tiny conversion, not necessarily the same validation policy. Taxonomy delete and recategorize predicates are currently equal but represent separate permissions. Matching CSS declarations alone are not evidence that two domains should evolve together.

## Measurement

Snapshot from the same working tree before and after the extraction. TypeScript AST scan over non-test admin sources, including `entities/pages`. Page size counts trimmed source lines. Shared components count `.tsx` modules under `components/` imported by at least two admin source files. Helper matches compare whitespace-normalized named function bodies, not semantic equality. CSS counts distinct repeated flat declaration blocks with at least two semicolons. Graph checks cover relative static imports within admin, excluding type-only import declarations; they do not cover aliases, dynamic import cycles or the full app. Test counts in the inventory measure direct references only.

| Metric | Before | After |
|---|---:|---:|
| Pages | 29 | 29 |
| Page lines | 9,815 | 9,530 |
| Largest page | 978 | 865 |
| Median | 302 | 302 |
| Shared component modules | 43 | 44 |
| Repeated helper body groups | 5 | 2 |
| Repeated CSS groups | 149 | 146 |
| Static admin cycles detected | 0 | 0 |

The five consolidated duplication clusters are the applicant projection, two locale-specific date patterns, review panel and review feedback. The filter and reducer moves instead isolate domain behavior. Counts describe this snapshot, not architectural targets.
