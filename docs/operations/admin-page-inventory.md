# Listings Desk page inventory

Snapshot: 2026-12-12. Paths relative to `src/features/admin/`. See [the ownership guide](admin-feature.md) for the extraction log and measurement limits. R = reviewer parent; A = additional admin guard. A route guard is not a mutation permission. Counts: local named components / state and reducer calls / effect calls / max JSX element depth. Tests count direct test-file references, not transitive coverage.

| Page | Lines before → after | C/S/E/D | Gate | Tests | Responsibility | Risk and boundary |
|---|---:|---|---|---:|---|---|
| `pages/AdminEventsPage.tsx` | 978 → 865 | 1/18/1/2 | R | 1 | Filter, edit, moderate and undo changes to events | High: Keep row and bulk outcomes separate; filter summary extracted |
| `pages/AdminAnalyticsPage.tsx` | 745 → 745 | 11/4/0/6 | A | 1 | Query reports and compare reporting periods | Medium: Split independent report sections; retain period URL state |
| `pages/AdminSettingsPage.tsx` | 717 → 717 | 6/11/2/5 | A | 1 | Edit platform settings and defaults | High: Preserve distinct dirty snapshots and navigation guard |
| `pages/AdminVenueDetailPage.tsx` | 566 → 566 | 1/1/0/7 | A | 1 | Edit, archive or restore venues and inspect events | High: Keep venue resolution and event history separate |
| `pages/AdminOrganizerRequestDetailPage.tsx` | 579 → 558 | 1/3/0/7 | A | 0 | Inspect applicant and decide access | High: Shared applicant projection; leave decisions here |
| `pages/AdminUserDetailPage.tsx` | 490 → 490 | 1/3/0/7 | A | 2 | Inspect account, roles and event history | High: Keep status and organizer access confirmations distinct |
| `pages/AdminUsersPage.tsx` | 470 → 470 | 1/6/0/2 | A | 1 | Find accounts, create users and change status | High: Use list state and table; preserve per-action checks |
| `pages/AdminItineraryEditorPage.tsx` | 596 → 467 | 2/11/2/9 | R | 1 | Build, save and publish weekly guides | High: Draft reducer extracted; retain publication sequencing |
| `pages/AdminSubmissionDetailPage.tsx` | 406 → 406 | 1/3/0/7 | R | 1 | Review submitted fields and taxonomy, approve or reject | High: Keep approval and notification ordering explicit |
| `pages/AdminListingRequestsPage.tsx` | 391 → 380 | 4/4/0/5 | A | 1 | Decide listing changes, creations and links | High: Shared panel; retain scoped filtering and creation prerequisites |
| `pages/AdminImportEventsPage.tsx` | 366 → 366 | 3/0/0/7 | R | 2 | Validate CSV, preview and import events | High: Keep partial failure and retry under CSV hook |
| `pages/AdminItinerariesPage.tsx` | 344 → 344 | 1/4/0/8 | R | 1 | List, copy and archive guides | High: Keep week and city lookup separate from editor |
| `entities/pages/AdminEntityDetailPage.tsx` | 332 → 332 | 2/7/2/9 | A | 1 | Create or update directory records, media and lifecycle | High: Do not collapse kind-specific permissions or validation |
| `pages/AdminEntityClaimsPage.tsx` | 317 → 306 | 1/5/0/5 | A | 1 | Grant or decline listing access | High: Shared panel; keep leaving-row and role semantics local |
| `pages/AdminActivityDetailPage.tsx` | 302 → 302 | 1/0/0/8 | A | 1 | Read an audit record and changes | Low: Read-only; keep audit formatting local |
| `pages/AdminOrganizerRequestsPage.tsx` | 295 → 295 | 1/3/0/2 | A | 0 | Search, approve or reject organizer requests | High: Share table formatting, not role mutations |
| `pages/AdminVenuesPage.tsx` | 278 → 278 | 1/3/0/2 | A | 0 | Filter and manage venues | Medium: Keep location filters in venues query |
| `pages/AdminFounderRequestDetailPage.tsx` | 272 → 272 | 1/2/0/7 | R | 0 | Inspect founder request and decide invitation | High: Do not merge invitation and organizer approvals |
| `pages/AdminSubmissionsPage.tsx` | 232 → 232 | 1/3/0/5 | R | 1 | Triage and resolve community submissions | High: Keep queue pagination and rejection reasons distinct |
| `pages/AdminActivityPage.tsx` | 227 → 227 | 1/1/0/1 | A | 1 | Filter and paginate audit history | Low: Retain URL-backed filters and server paging |
| `pages/AdminTagsPage.tsx` | 204 → 204 | 1/2/0/2 | R | 1 | Browse and manage taxonomy | Medium: Keep usage constraints in taxonomy model |
| `pages/AdminFounderRequestsPage.tsx` | 198 → 198 | 1/7/0/3 | R | 0 | Review founder requests and send invitations | High: Keep reviewer visibility distinct from administrator actions |
| `pages/AdminTaxonomyDetailPage.tsx` | 166 → 166 | 1/2/0/2 | R | 1 | Update taxonomy and enforce usage rules | High: Do not conflate delete and recategorize permissions |
| `entities/pages/AdminEntityDirectoryPage.tsx` | 128 → 128 | 1/0/0/8 | A | 1 | Browse directory records by kind | Low: Reuse entity directory hooks |
| `pages/AdminItineraryPreviewPage.tsx` | 62 → 62 | 1/0/0/2 | R | 1 | Preview a saved itinerary | Low: Reuse public itinerary view |
| `pages/AdminOverviewPage.tsx` | 61 → 61 | 2/0/0/0 | R | 1 | Summarize pending work and events | Low: Retain dashboard aggregation |
| `pages/AdminContentReportsPage.tsx` | 38 → 38 | 1/2/0/6 | A | 1 | Hide or dismiss reported content | High: Keep explicit moderation confirmation |
| `pages/AdminVenueCreatePage.tsx` | 29 → 29 | 1/0/0/2 | A | 1 | Create a venue | Medium: Reuse venue form and repository |
| `pages/AdminTaxonomyNewPage.tsx` | 26 → 26 | 1/0/0/0 | R | 1 | Create a taxonomy term | Medium: Reuse taxonomy validation |

## Page index

These are static call sites, including nested components. A dash means no direct match, not absence of delegated behavior.

### AdminEventsPage

- Calls: useQueryClient, useCity, useMetros, useMetroName, useMemo, usePlatformSettings, useAdminEvents, useSearchParams, useRef, useLocation, useListState, usePagedList. Local gates: —. Listeners: —.
- Input surfaces: input. Direct validation and parsing: queryClient.invalidateQueries, validateEventFlyer. Styles: ./AdminEventsPage.css, ../components/common/AdminPage.css.
- Direct tests: AdminEventsPage.test.tsx.

### AdminAnalyticsPage

- Calls: useSearchParams, useAdminAnalytics, useQuery. Local gates: —. Listeners: —.
- Input surfaces: select. Direct validation and parsing: —. Styles: ./AdminAnalyticsPage.css.
- Direct tests: AdminAnalyticsPage.test.tsx.

### AdminSettingsPage

- Calls: useMetros, usePlatformSettings, useRef, useId. Local gates: —. Listeners: window.addEventListener, document.addEventListener.
- Input surfaces: select, form, input. Direct validation and parsing: validateGeneralSettings, validateEventDefaults. Styles: ./AdminSettingsPage.css.
- Direct tests: AdminSettingsPage.test.tsx.

### AdminVenueDetailPage

- Calls: useParams, useAdminVenue, useAdminVenues, useAdminEvents, useMemo, useVenueEventCount, useVenueAuditLog, useResolvedRecord. Local gates: —. Listeners: —.
- Input surfaces: AdminVenueForm. Direct validation and parsing: Date.parse. Styles: ./AdminVenueDetailPage.css.
- Direct tests: AdminVenueDetailPage.test.tsx.

### AdminOrganizerRequestDetailPage

- Calls: useParams, useNavigate, useOrganizerRequest, useOrganizerRequests, useAdminEvents, useMemo, useResolvedRecord. Local gates: —. Listeners: —.
- Input surfaces: textarea. Direct validation and parsing: Date.parse. Styles: ./AdminOrganizerRequestDetailPage.css.
- Direct tests: —.

### AdminUserDetailPage

- Calls: useParams, useAuth, useNavigate, useAdminUsers, useMemo, useAdminEvents, useUserAuditLog, useResendOrganizerInvitation. Local gates: isAdmin. Listeners: —.
- Input surfaces: form, input. Direct validation and parsing: Date.parse. Styles: ./AdminUserDetailPage.css.
- Direct tests: AdminLayout.adminLandmarks.test.tsx, AdminUserDetailPage.test.tsx.

### AdminUsersPage

- Calls: useAuth, useNavigate, useAdminUsers, useMemo, useListState, usePagedList. Local gates: isAdmin. Listeners: —.
- Input surfaces: AdminUserForm. Direct validation and parsing: —. Styles: ./AdminUsersPage.css.
- Direct tests: AdminUsersPage.test.tsx.

### AdminItineraryEditorPage

- Calls: useParams, useCity, useItineraryDraft, useId, useNavigate, useLocation, useQueryClient, useMetroName, useMetros, usePublishItinerary, useWeekEvents, useMemo, useQuery. Local gates: canPublish. Listeners: window.addEventListener.
- Input surfaces: select, input, textarea. Direct validation and parsing: Date.parse, queryClient.invalidateQueries. Styles: ./AdminItineraryEditorPage.css.
- Direct tests: AdminItineraryEditorPage.test.tsx.

### AdminSubmissionDetailPage

- Calls: useParams, useNavigate, useLocation, useAdminSubmissions, useActiveTaxonomyTerms, useMemo. Local gates: —. Listeners: —.
- Input surfaces: input. Direct validation and parsing: —. Styles: ./AdminSubmissionDetailPage.css.
- Direct tests: AdminSubmissionDetailPage.test.tsx.

### AdminListingRequestsPage

- Calls: useSearchParams, useAdminListingRequests, useReviewFeedback, useAdminEntityDirectory, useAdminVenueOptions. Local gates: —. Listeners: —.
- Input surfaces: CreatedListingSelect, select. Direct validation and parsing: —. Styles: ./AdminListingRequestsPage.css.
- Direct tests: AdminListingRequestsPage.test.tsx.

### AdminImportEventsPage

- Calls: useCsvEventImport. Local gates: —. Listeners: —.
- Input surfaces: input. Direct validation and parsing: —. Styles: ./AdminImportEventsPage.css.
- Direct tests: AdminImportEventsPage.permissions.test.tsx, AdminImportEventsPage.test.tsx.

### AdminItinerariesPage

- Calls: useAdminItineraries, useMetroName, useNavigate, useQueryClient, useListState, useMemo, usePageWindow. Local gates: —. Listeners: —.
- Input surfaces: —. Direct validation and parsing: queryClient.invalidateQueries. Styles: ./AdminItinerariesPage.css.
- Direct tests: AdminItinerariesPage.test.tsx.

### AdminEntityDetailPage

- Calls: useParams, useNavigate, useAdminEntity, useAdminEntityActions, useAdminEntityDirectory, useAdminVenueOptions, useMetros, useAdminEntityImage, useRef, useAccessibleDialog. Local gates: —. Listeners: —.
- Input surfaces: form, input, AdminEntitySelect, textarea. Direct validation and parsing: validateEntityForm, validationProps. Styles: ./AdminEntityPages.css.
- Direct tests: AdminEntityPages.test.tsx.

### AdminEntityClaimsPage

- Calls: useSearchParams, useAdminEntityClaims, useReviewFeedback. Local gates: —. Listeners: —.
- Input surfaces: —. Direct validation and parsing: —. Styles: ./AdminEntityClaimsPage.css.
- Direct tests: AdminEntityClaimsPage.test.tsx.

### AdminActivityDetailPage

- Calls: useParams, useNavigate, useAdminActivityDetail. Local gates: —. Listeners: —.
- Input surfaces: —. Direct validation and parsing: —. Styles: ./AdminActivityDetailPage.css.
- Direct tests: AdminActivityDetailPage.test.tsx.

### AdminOrganizerRequestsPage

- Calls: useOrganizerRequests, useMemo, useListState, usePagedList. Local gates: —. Listeners: —.
- Input surfaces: —. Direct validation and parsing: —. Styles: ./AdminOrganizerRequestsPage.css.
- Direct tests: —.

### AdminVenuesPage

- Calls: useAdminVenues, useNavigate, useMemo, useListState, usePagedList. Local gates: —. Listeners: —.
- Input surfaces: —. Direct validation and parsing: —. Styles: ./AdminVenuesPage.css.
- Direct tests: —.

### AdminFounderRequestDetailPage

- Calls: useParams, useFounderRequests, useFounderRequest, useFounderHostState. Local gates: isAdmin. Listeners: —.
- Input surfaces: —. Direct validation and parsing: —. Styles: ./AdminFounderRequestDetailPage.css.
- Direct tests: —.

### AdminSubmissionsPage

- Calls: useNavigate, useAdminSubmissions, useLocation. Local gates: —. Listeners: —.
- Input surfaces: —. Direct validation and parsing: —. Styles: ./AdminSubmissionsPage.css.
- Direct tests: AdminSubmissionsPage.test.tsx.

### AdminActivityPage

- Calls: useNavigate, useListState, useMemo, useAdminActivity, usePageWindow. Local gates: —. Listeners: —.
- Input surfaces: —. Direct validation and parsing: —. Styles: ./AdminActivityPage.css, ../components/common/AdminPage.css.
- Direct tests: AdminActivityPage.test.tsx.

### AdminTagsPage

- Calls: useSearchParams, useAdminTaxonomy, useMemo. Local gates: —. Listeners: —.
- Input surfaces: —. Direct validation and parsing: parseFilters. Styles: ./AdminTagsPage.css.
- Direct tests: AdminTagsPage.test.tsx.

### AdminFounderRequestsPage

- Calls: useNavigate, useFounderRequests. Local gates: isAdmin. Listeners: —.
- Input surfaces: —. Direct validation and parsing: —. Styles: —.
- Direct tests: —.

### AdminTaxonomyDetailPage

- Calls: useParams, useNavigate, useAdminTaxonomyTerm, useAdminTaxonomy. Local gates: —. Listeners: —.
- Input surfaces: AdminTaxonomyForm. Direct validation and parsing: —. Styles: —.
- Direct tests: AdminTaxonomyDetailPage.test.tsx.

### AdminEntityDirectoryPage

- Calls: useSearchParams, useAdminEntityDirectory. Local gates: —. Listeners: —.
- Input surfaces: form, input, AdminEntitySelect. Direct validation and parsing: —. Styles: ./AdminEntityPages.css.
- Direct tests: AdminEntityPages.test.tsx.

### AdminItineraryPreviewPage

- Calls: useParams, useMetroName, useItineraryDraft, useMemo, useQuery. Local gates: —. Listeners: —.
- Input surfaces: —. Direct validation and parsing: —. Styles: —.
- Direct tests: AdminItineraryEditorPage.test.tsx.

### AdminOverviewPage

- Calls: useAuth, useAdminEvents, useAdminUsers, useOrganizerRequests, useAdminVenues, useMemo. Local gates: —. Listeners: —.
- Input surfaces: PlatformAdminOverview. Direct validation and parsing: —. Styles: —.
- Direct tests: AdminOverviewPage.test.tsx.

### AdminContentReportsPage

- Calls: useQueryClient, useQuery, useMutation. Local gates: —. Listeners: —.
- Input surfaces: —. Direct validation and parsing: client.invalidateQueries. Styles: ../../workspaces/components/workspace.css, ./AdminContentReportsPage.css.
- Direct tests: AdminContentReportsPage.test.tsx.

### AdminVenueCreatePage

- Calls: useNavigate, useAdminVenues. Local gates: —. Listeners: —.
- Input surfaces: AdminVenueForm. Direct validation and parsing: —. Styles: ./AdminVenueCreatePage.css.
- Direct tests: AdminVenueCreatePage.test.tsx.

### AdminTaxonomyNewPage

- Calls: useNavigate, useSearchParams, useAdminTaxonomy. Local gates: —. Listeners: —.
- Input surfaces: AdminTaxonomyForm. Direct validation and parsing: —. Styles: —.
- Direct tests: AdminTaxonomyNewPage.test.tsx.
