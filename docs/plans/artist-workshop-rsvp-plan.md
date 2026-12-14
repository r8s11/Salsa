# Artist events and workshop RSVP execution plan

**Status:** Ready for execution-plan approval. Concept, four design sections, final design additions, evals and mockup have explicit user approval. Production implementation, migrations, deployment and release have not been authorized or performed.

**Canonical plan:** `local://artist-workshop-rsvp-plan.md`  
**Feature slug:** `artist-workshop-rsvp`  
**Author/date:** R8S / 2026-11-14

## Approved build contract

Read these together before coding; they define one feature, not competing options:

- [Requirements: all 18 observable requirements](artist-workshop-rsvp/rd.md)
- [Approved design: complete schema, RPC, component and delivery contracts](artist-workshop-rsvp/artist-workshop-rsvp.md)
- [Approved eval contract: 38 cases](artist-workshop-rsvp/eval.md)
- [Rendered mockup: public, artist and organizer states](artist-workshop-rsvp/mockup.html)
- [Predecessor reconciliation and explicitly approved additions](artist-workshop-rsvp/reconciliation.md)

The eval is `status: approved`, dated 2026-11-14. It contains 12 usage, 12 failure, six regression and eight design cases: 29 automated and nine manual. All requirements map to cases. Changing case meaning or the mockup requires renewed review; do not weaken an eval to accommodate a failed implementation.

Approval of this plan permits repository implementation and disposable local verification. It does not authorize production database changes, deployment, live guest email, scheduler activation, new paid services or legal claims. Those operational steps require separate explicit authorization.

## Scope and invariants

1. An artist is an existing instructor listing. Its active owners and designated managers create, edit, draft and publish dated events directly through the artist workspace without organizer membership or a platform-role change.
2. Ordinary artist events default to RSVP collection off and may enable it. Any selected Workshop category requires collection. One registration covers one dated event, not a recurring series.
3. Guest signup needs no account. Require name, email and Leader/Follower/Undecided; Undecided starts selected. Do not collect phone or add email verification.
4. Collection requires explicit Free/Paid. Paid requires a valid HTTP(S) artist URL. Save the information before exposing the payment handoff. Never redirect automatically, process payment, add a Paid flag or claim external payment verification.
5. The optional limit counts main-list signups before acceptance. Thirty unconfirmed main-list signups fill a limit of 30; person 31 waits. Public counts are signups, not accepted attendance, unknown external sales or physical venue capacity.
6. Contacted and Confirmed are independent. Only a main-list guest may become Confirmed. Artist acceptance may follow payment, a waiver or another arrangement. Confirmed sends acceptance; promotion alone does not.
7. Private contacts, roles, marks and detailed counts require actual active membership in the owning artist as owner/manager. Deny editors, organizer-only users, other credited teachers and generic platform-admin overrides. Service/database operators remain privileged.
8. Close new signups without locking the existing roster. Reject limits below the current main-list count. Existing waiting guests take priority over newcomers; manual promotion requires space and reminds the artist to contact the guest. Do not enforce FIFO or dance-role balance.
9. Save required notification intent with the signup or mutation. Receipt, waitlist/full, acceptance, withdrawal and date/time notices must not depend on a later browser request. Mail failure never silently deletes registration or reverses acceptance.
10. After a successful new or duplicate request, return the same generic public receipt and optional artist URL. Actual placement goes by email. The public response must not reveal email existence, placement, private identity or marks.
11. Name the managing artist and disclose owner/manager access before collecting information. Waitlisted guests may still follow the artist link after submitting, with no-place-confirmed/contact-before-paying guidance.
12. Preserve existing organizer attendance/check-in, ordinary external event actions, public moderation, taxonomy/geography/time conversion, flyers, public artist discovery and sharing.

### Required author checklist

Use one shared component in artist create/publish, organizer create/draft-publish and host bulk-flyer publication. All three controls begin unchecked:

- “I am responsible for admission decisions and any externally handled payments for this event.”
- “I understand that Salsa Segura signup counts do not verify payment or acceptance and do not include unknown external sales.”
- “For website-managed RSVPs, I understand that confirming or withdrawing acceptance and changing the date/time sends guest notices. I will keep records and event details current.”

Require all three literal true values plus wording version `2026-11-14` on the server before publication. Save private drafts with incomplete checks. Record authenticated actor, supported version and server time; reject client identity/time. A bulk acknowledgement applies to the selected publish batch, with a stamp per successful event; keep existing per-flyer review separate.

Do not backfill fictional acknowledgement onto existing published events. Ordinary edits do not invent another publication action. Draft-to-published transitions require the current version. “For website-managed RSVPs” is conditional and does not add artist RSVP/email behavior to organizer attendance. Wording is not a blanket waiver; legal review remains necessary.

## Implementation sequence

Implement in the following order. Write relevant tests with their contracts, but do not run builds/tests/formatters while implementation slices remain in flight. Use the existing patterns; no new dependency or general registration/notification framework.

### 1. Schema, ownership, authorization and atomic state

Create `supabase/migrations/20261114235900_artist_workshop_rsvp.sql`. Do not modify historical migrations.

- Extend canonical `events` with managing `artist_id`, `artist` provenance, collection/closure booleans defaulting false, nullable positive main-list limit, separate allocation-state and date/time-notification versions, and acknowledgement actor/version/time. Artist-owned records have no organizer ownership or recurring-series identity.
- Create separate `artist_event_rsvps`, `artist_rsvp_notifications` and keyed abuse counters. Leave `event_attendees` and its actor/check-in policies unchanged.
- RSVP rows store normalized contact, valid role, main-list/waitlist placement, independent marks, signup/update timestamps, optimistic row version and separate contact/acceptance versions. Enforce unique normalized email per event and main-list-only confirmation.
- Notification rows store action/recipient/version identity, immutable delivery facts/key, due state, attempts, lease token/expiry, first-attempt deadline, provider outcome and safe error category. Removal must not cascade-delete a required withdrawal instruction.
- Enable RLS and revoke direct anonymous/authenticated contact-table access and default function execution. Definer functions use qualified objects and fixed search paths. Worker/signup operations are service-only; private RPCs enforce actual active artist owner/manager membership inside each operation.
- Lock event first, RSVP second for allocation, promotion, removal and limit changes. Dedupe, placement, artist decisions and required notification inserts commit atomically.
- Preserve the existing composed canonical event helpers for categories, flyers, sublocations and neighborhoods. Add the managing artist's existing public instructor credit when publishing.
- Recreate the latest public projection without reordering existing columns or weakening grants. Append public artist/collection metadata and mask its ordinary direct RSVP action only for enabled artist events. Do not expose contacts, detailed role counts or acknowledgement metadata.

Implement these interfaces exactly as specified in the approved design:

| Interface | Authority and purpose |
| --- | --- |
| `artist_event_list(p_artist_id uuid)` / `artist_event_get(p_artist_id uuid, p_event_id uuid)` | Actual artist owner/manager; owned drafts and canonical editing fields. |
| `artist_event_create(p_artist_id uuid, p_payload jsonb, p_publish boolean)` | Derive ownership/source/actor; validate draft or acknowledged publication; return canonical id. |
| `artist_event_update(p_event_id uuid, p_payload jsonb)` | Allowlisted canonical/settings edits, no ownership reassignment; validate locked counts. |
| `artist_event_publish(p_event_id uuid, p_ack jsonb)` | Valid draft, active artist authority, supported complete acknowledgement and atomic publication. |
| `artist_rsvp_summary(p_event_id uuid)` | Published public artist identity and aggregate availability/main-list count/limit only. |
| `artist_rsvp_submit(p_event_id uuid, p_name text, p_email text, p_role text, p_ip_key text, p_email_key text)` | Service-only atomic counters, availability, dedupe, placement and intent; generic public receipt. |
| `artist_rsvp_list(p_event_id uuid)` | Artist-only rows, separate raw/confirmed totals and bounded delivery state. |
| `artist_rsvp_update(p_rsvp_id uuid, p_expected_version bigint, p_changes jsonb)` | Artist-only allowlisted corrections/marks/promotion with stale-version and capacity checks. |
| `artist_rsvp_remove(p_rsvp_id uuid, p_expected_version bigint)` | Artist-only confirmed removal, withdrawal intent retained, no automatic promotion. |
| `artist_rsvp_notifications_due(p_limit integer)` / `artist_rsvp_notification_claim(p_id uuid)` | Service-only bounded due identities and exclusive five-minute lease. |
| `artist_rsvp_notification_finish(p_id uuid, p_token uuid, p_status text, p_provider_id text, p_failure text)` | Service-only, token-checked completion/retry with safe statuses/categories. |

Enforce these mutation details:

- Reject unavailable/draft/cancelled/archived/past-start/inactive/closed/disabled signup targets server-side. Check every selected category for Workshop.
- Repeated normalized email never overwrites contact/role/marks, takes another place or queues another receipt.
- When an existing waitlist has priority, a newcomer waits even if an artist-created vacancy exists. Removing a limit does not auto-promote anyone.
- After the first RSVP, use closure rather than disabling collection. Keep old records editable.
- Confirmed false-to-true queues acceptance; true-to-false queues withdrawal. Contacted/name/role changes do not resend acceptance or invalidate its otherwise-current intent.
- Correcting a confirmed email preserves acceptance, increments contact identity, suppresses unsent old-target mail and queues current acceptance to the corrected address. Warn that delivered mail cannot be recalled.
- Date/time changes through artist or existing authorized admin updates queue notices for current main-list/waitlisted guests and preserve placement/acceptance. Compare instants/effective zones, not display formatting. Cancellation withdraws existing acceptances without refund claims.
- Refuse hard event deletion while RSVP rows remain. Confirmed roster removal preserves a withdrawal recipient/facts snapshot after the row disappears.
- Return stable, actionable domain errors without SQL text or private contents. Never add a generic-admin roster bypass.

### 2. Shared author checklist and clean organizer API cutover

Create:

- `src/features/events/components/EventResponsibilityChecklist.tsx`
- `src/features/events/model/eventResponsibility.ts`

Modify:

- `src/features/host/api/organizerAccessRepo.ts`
- `src/pages/host/HostCreateEventPage.tsx`
- `src/pages/host/HostEditEventPage.tsx`
- `src/pages/BulkFlyerImportPage.tsx`

Add acknowledgement to organizer create publication and make `publishOrganizerEvent` require it. Replace the old SQL publish signature with the acknowledgement-bearing signature; drop the old overload. Migrate every caller and its contract tests together. Do not leave an acknowledgement-free shim.

Preserve draft-only `useHostEventImport` behavior without inventing acknowledgement. Host bulk publish must pass the batch checks while preserving existing review, successful-row retention and failed-row retry semantics. Admin bulk mode stays unchanged. Existing published-event edits and flyer-failure recovery stay unchanged.

### 3. Artist workspace authoring and private management

Create feature files:

- `src/features/artist-rsvp/model.ts`
- `src/features/artist-rsvp/api.ts`
- `src/features/artist-rsvp/hooks.ts`
- `src/features/artist-rsvp/components/ArtistRsvpSettings.tsx`
- `src/features/artist-rsvp/pages/ArtistEventsPage.tsx`
- `src/features/artist-rsvp/pages/ArtistEventEditorPage.tsx`
- `src/features/artist-rsvp/pages/ArtistRsvpRosterPage.tsx`
- `src/features/artist-rsvp/pages/PublicArtistRsvpPage.tsx`
- `src/features/artist-rsvp/artist-rsvp.css`

Modify:

- `src/features/events/components/EventForm/EventForm.tsx`
- `src/features/events/components/EventForm/types.ts`
- `src/features/workspaces/model.ts`
- `src/features/workspaces/workspaceSections.ts`
- `src/features/admin/components/shell/AdminSidebar.tsx`
- `src/layouts/AdminLayout.tsx`
- `src/app/App.tsx`

Expose `/host/instructors/:id/events`, `/events/new`, `/events/:eventId` and `/events/:eventId/rsvps` beneath that artist route. Add Events navigation only for actual artist owners/managers, its existing CalendarDays icon, and correct nested route labels. Keep broad generic-workspace behavior unchanged; private children still authorize with the server. No contacts enter generic workspace payloads.

Reuse `WorkspaceFrame`, canonical `EventForm`, existing flyer upload/storage restrictions and public sharing helpers. Add only an optional RSVP-field render slot and optional recurrence capability whose default preserves other callers. Artist authoring hides recurrence and replaces the RSVP area with settings; it does not clone organizer forms.

Draft creation followed by flyer attachment must preserve the created event and recovery warning if attachment fails. Use current flyer count/size/path rules without new storage permissions.

Roster UI separates main list/waitlist, raw/confirmed role totals, Contacted, Confirmed and delivery state. Confirm removal; show promotion/manual-contact guidance; preserve local edits on a stale version and require refresh/review. Session-aware private query keys include user/event, and session loss or membership denial must clear old contacts before rendering another user's view.

### 4. One public capture-first form and provenance integration

Modify:

- `src/features/events/model/types.ts`
- `src/features/events/model/convert.ts`
- `src/features/events/api/eventsRepo.ts`
- `src/features/admin/model/eventsQuery.ts`
- `src/features/admin/components/events/AdminEventsFilterDrawer.tsx`
- `src/features/admin/components/events/AdminEventsTable.tsx`
- `src/pages/EventDetailPage.tsx`
- `src/features/events/components/event-modal/EventModal.tsx`

Add artist source to exhaustive labels, filters and icons without altering moderator provenance. Carry public collection availability through current event conversion; do not create a second date-conversion layer.

Add `/events/:id/rsvp` inside MainLayout. Both detail-page actions and modal primary/series-date actions reach that page for enabled artist events. Unrelated external-link events retain current behavior and canonical sharing URLs.

Before submission, show the event/date/artist, current main-list count/limit, informational-capacity guidance, name/email/role fields and named team disclosure. Undecided is initially valid. Provide loading, invalid, unavailable/closed, throttled, failed and saved states; preserve entered values on recoverable failure and prevent duplicate in-flight requests.

Only after successful persistence show the generic saved/check-email state and optional artist payment link. Use the approved paid/free wording and no-place-confirmed/contact-before-paying warning. Do not infer placement from a stale public count, disclose an existing email record or redirect automatically.

### 5. Guest Edge boundary and bounded abuse controls

Create:

- `supabase/functions/artist-rsvp-submit/index.ts`
- `supabase/functions/_shared/artistRsvpSubmit.ts`

Modify `supabase/config.toml` for the guest and worker functions' explicit authentication boundaries.

Accept POST JSON only; bound streamed body consumption to 4,096 bytes before whole-body parsing. Allowlist event id/name/email/role, trim/validate bounded contacts and require a supported role. Browser CORS uses configured public origins, never substitutes for authorization.

Require `RSVP_RATE_LIMIT_SECRET`; derive HMAC IP/email keys server-side, never from a caller-supplied key. Atomically enforce fixed ten-minute windows: 30/IP, three/target email, 200/event and 1,000/site. Duplicate attempts count but do not add mail. Return 429 plus remaining-window Retry-After; missing configuration returns 503 without saving.

Store no raw IP/contact in counters and log no request bodies, secrets or provider payloads. Expire counters after 24 hours. These limits bound abuse, not human identity, address ownership or payment. Shared networks can be throttled.

The official first-`x-forwarded-for` example does not establish spoof resistance. Keep email/event/site limits regardless; verify deployed ingress with forged headers before launch. Do not claim a trustworthy IP boundary merely because local tests pass.

### 6. Durable email worker and inactive scheduler

Create:

- `supabase/functions/artist-rsvp-notifications/index.ts`
- `supabase/functions/_shared/artistRsvpWorker.ts`
- `supabase/functions/_shared/artistRsvpEmail.ts`
- `supabase/manual/artist-rsvp-scheduler.sql`

Reuse existing provider/layout/plain-text/failure helpers and scheduler-secret comparison. Worker accepts POST only, checks dedicated `x-rsvp-scheduler-secret` against `RSVP_SCHEDULER_SECRET`, ignores body contents and never accepts caller-selected recipients.

Deliver main-list receipt, waitlist receipt, artist capacity-full/new-waitlist, artist acceptance, withdrawal and date/time update. Artist emails target current active owners of the managing artist; managers retain portal access without a promised inbox notice. Recheck authority at dispatch. Never derive recipients from credited teachers, organizer contacts or request bodies.

Use immutable provider keys/facts derived from kind, action/contact/schedule version, event/RSVP identity and recipient. Reclaims reuse the same key; intentional later state/contact changes get a new key. Relevant versions, not unrelated edits, determine supersession.

Lease for five minutes; refuse stale-token completion; claim at most 20 and send at no more than one provider request per second. Retry transient/ambiguous failures after 15 minutes, at most five attempts and before 23 hours after first attempt. Surface exhausted/ambiguous delivery for manual attention. Preserve saved RSVP/acceptance regardless of provider outcome.

The manual SQL follows the existing explicit `activate=true` operator pattern, separate RSVP Vault names and once-per-minute cron with a 60-second HTTP timeout. Migrations never activate or send mail. Unscheduling preserves intents/keys. Sender verification, actual provider quota, live ingress and delivery remain separate release gates.

### 7. Tests, isolated local proof and behavior documentation

Create:

- `src/features/artist-rsvp/model.test.ts`
- `src/features/artist-rsvp/pages/ArtistEventEditorPage.test.tsx`
- `src/features/artist-rsvp/pages/ArtistRsvpRosterPage.test.tsx`
- `src/features/artist-rsvp/pages/PublicArtistRsvpPage.test.tsx`
- `supabase/functions/_shared/artistRsvpSubmit.test.ts`
- `supabase/functions/_shared/artistRsvpWorker.test.ts`
- `supabase/functions/_shared/artistRsvpEmail.test.ts`
- `scripts/artist-rsvp-acceptance/verify.sql`
- `scripts/artist-rsvp-acceptance/verify.mjs`

Modify existing affected contract/consumer suites:

- `src/features/host/api/organizerAccessRepo.test.ts`
- `src/pages/host/HostCreateEventPage.test.tsx`
- `src/pages/host/HostEditEventPage.test.tsx`
- `src/pages/BulkFlyerImportPage.test.tsx`
- `src/pages/EventDetailPage.test.tsx`
- `src/features/events/components/event-modal/EventModal.test.tsx`
- `src/features/events/model/convert.test.ts`
- `src/features/events/api/eventsRepo.test.ts`
- `src/features/admin/model/eventsQuery.test.ts`
- `src/features/admin/components/shell/AdminSidebar.test.tsx`
- `src/layouts/AdminLayout.test.tsx`
- `src/features/events/components/EventForm.test.tsx`

Use the eval's exact named tests and assertions. Add consumer-visible security/concurrency/delivery checks, not source-text pins or tests of incidental wiring. Existing neighbor suites remain the regression proof; do not mechanically rewrite every fixture.

Update `PRODUCT.md` where it defines artist capabilities/RSVP ownership and `DESIGN.md` where it defines artist workspace navigation and public/operator RSVP states. Describe only changed product behavior and current tokens; no generic changelog or unrelated documentation cleanup.

After implementation authorization, copy the reviewed bundle together into `docs/plans/artist-workshop-rsvp/`: `rd.md`, `concepts_brief.md`, `goldfish-review.md`, `reconciliation.md`, `artist-workshop-rsvp.md`, `eval.md`, `mockup.html`. Save this execution plan in the parent directory as `docs/plans/artist-workshop-rsvp-plan.md` so its relative bundle links remain valid. Preserve approved meanings and relative links. The repo-local eval location is required because the runner derives its git root from that file.

#### Real local database harness

Read-only prerequisite inspection already found Node, Deno, PostgreSQL 17.11, `pg_config`, `initdb`, `pg_ctl` and PostgREST installed. PostgreSQL's binary directory is `/opt/homebrew/Cellar/postgresql@17/17.11_1/bin`; discover it with `pg_config --bindir` rather than hardcoding a Cellar version.

The Docker daemon is unavailable. Do not rerun that reported failure or assume `supabase start` works. Do not install software that already exists.

Implement the two declared acceptance files as a self-contained disposable harness:

1. `verify.mjs --case <ID>` creates a unique temporary cluster, resolves installed binaries, initializes local-only trust for its own temporary database and uses free loopback ports. Never connect to an ambient/shared/production URL.
2. Bootstrap only Supabase-owned platform roles/auth/storage compatibility objects required by the existing migrations. Keep the bootstrap inside the declared runner. Implement `auth.uid/jwt/role/email` from real request JWT claims, required auth/storage structures and supported extensions. Do not stub application policies, artist membership, business RPCs, allocation, grants or notification tables.
3. Apply the real migration chain with stop-on-error, start installed PostgREST as authenticator, mint isolated HS256 fixture JWTs with Node's standard crypto, and seed the eval's active/inactive/role cases. Exercise real SQL plus HTTP/JWT role switching. Fail immediately on any unsuccessful migration.
4. `verify.sql` supplies rollback-based SQL assertions; HTTP assertions verify actual direct-table/RPC boundaries and concurrent calls. Each `--case` must be deterministic and exit nonzero on mismatch. Cover every database case named in the eval; optional `--case all` may reuse one disposable cluster with isolated per-case fixtures.
5. For actual browser proof, a `--serve` mode may keep only this owned local stack alive, with the minimal local auth/settings/session gateway and the guest Deno function proxied by the runner. This is local test infrastructure, not a production auth replacement. Run the guest adapter with local service credentials only; do not activate a real mail provider.
6. The runner stops only its own child processes and removes only its own temporary cluster/files in `finally`/signal cleanup. Refuse occupied/shared targets rather than killing another process.

This fallback proves real PostgreSQL migrations, RPCs, grants, concurrency and HTTP claims; it does not prove GoTrue, Supabase Edge ingress, real storage/Realtime or live email. The existing fake storage acceptance server is not a substitute.

#### Integrated verification commands

Once all implementation files are integrated, run the approved eval contract from its repository-local location:

`node ~/.agents/skills/write-evals/scripts/evals.mjs run docs/plans/artist-workshop-rsvp/eval.md`

That contract includes all targeted Vitest/real-database/Deno commands plus `npx vitest run` and `npm run build`. Do not separately repeat the full suite/build just to reconfirm their output. Execute the additional email-content suite once so escaped factual content receives automated proof without rerunning the already-covered Edge request/worker cases:

`deno test --allow-env supabase/functions/_shared/artistRsvpEmail.test.ts`

Database proof must include permission/direct-table denial, 31 concurrent signups at cap 30, duplicate email, priority/racing promotion, limit rejection, closed-roster editing, acknowledgement bypass, intent atomicity, corrected contacts, date/admin/cancel paths, expired claims/stale completion and stable provider keys. Do not infer atomicity from sequential requests.

Launch actual browser verification only against the disposable local stack, with explicit local environment rather than the repository's ambient `.env`:

`VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY=local-anon-key VITE_POSTHOG_KEY=phc_local VITE_POSTHOG_HOST=http://localhost:54321 VITE_GOOGLE_CLIENT_ID= npx vite --port 5199 --strictPort`

The harness's browser mode must bind its gateway to that loopback port or emit a corresponding explicit environment command before launch. Use browser allowed domains limited to localhost/127.0.0.1 and the existing font hosts. Inspect request origins before signing in or submitting; stop on a cloud Supabase origin. Fixture sessions are local-only and require completed onboarding profiles.

Exercise public free/paid/closed/error/saved paths, artist creation/roster/marks/promotion and organizer create/edit/bulk checklists in actual light/dark desktop/phone surfaces. Record the eval's D-case evidence; measure 320px and 390px overflow, labels, keyboard focus and touch targets. No nested signup dialog. Treat mockup proof as a reference, not implementation proof.

If new source changes require the repository's deterministic Trail refresh, run `trail build` once after integration; do not repair unrelated missing historical graph wiring as part of this feature.

## Rollout, rollback and completion

- Apply database/API cutover before dependent frontend publication actions. Old acknowledgement-free publish calls must fail closed; tell stale clients to refresh, not bypass the requirement.
- Deploy guest/worker functions, set secrets, verify sender/quota, configure Vault and activate the dedicated scheduler only with separate explicit operational authorization.
- Complete eval F12 against an authorized staging endpoint and owned test inbox. Probe forged forwarding headers, actual provider capacity, one receipt/acceptance pair, stable ids and job activation/unscheduling. Never send tests to a real guest list.
- Rollback first closes new artist signups and unschedules only the RSVP job. Keep contact rows, acknowledgement stamps and delivery keys. Restore a compatible frontend or fix forward; do not drop populated tables or reopen the old acknowledgement-free API.
- Before a release-ready claim, all automated evals must pass on the final tree, no manual case may remain recorded as fail, required live release proof must exist, and the final responsibility wording must receive qualified review. Missing external proof is a named release blocker, not evidence that local tests failed.
- Do not create a commit, publish, deploy or activate anything merely because this planning document exists.

## Evidence and unverified boundaries

Observed during planning: eval lint passed; all 18 requirements mapped; mockup rendered with embedded Epilogue/Be Vietnam Pro, zero external resources and no browser errors. Public form, initial/ready author checklists and phone states were captured. A discovered mockup-only grid overflow was fixed; measured document widths matched 320, 390 and 1440px viewports.

No production implementation, feature tests, build, migration, real guest request, live provider/quota check or scheduler activation has run. Initial reviewer/scout failures and the seven completed reviews are recorded honestly in the linked review artifact; later checklist/update-notice additions did not receive a second independent seven-lens review.
