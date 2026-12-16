---
feature: Artist events and workshop RSVPs
status: passed
approved: 2026-11-14
rd: rd.md
mockup: mockup.html
---

# Evals: Artist events and workshop RSVPs

Artists publish dated events, collect guest RSVPs, manage a private main list/waitlist and send acceptance/update notices. Organizers and artists acknowledge responsibilities before publication. [Approved design](artist-workshop-rsvp.md) defines the interfaces and safeguards below. These evals describe future implementation checks; no feature check has run.

## Build contract

- Build only after `status: approved` and the separate execution-plan approval. Changing case meaning or the mockup requires renewed review and invalidates prior results.
- The artifact directory is outside the git root. After implementation authorization, relocate the complete reviewed bundle together into the repository's approved planning directory before running automated cases. Keep relative RD/mockup/design links intact; do not run the eval runner against a guessed repository root.
- Run: `node ~/.agents/skills/write-evals/scripts/evals.mjs run <repo-local-eval-path>`.
- Record manual evidence with `node ~/.agents/skills/write-evals/scripts/evals.mjs record <repo-local-eval-path> <ID> pass|fail "observed result and evidence path"`. Put screenshots in `eval-evidence/` beside the eval.
- Automated commands run from the git root and exit by themselves. Every automated case must pass against the final working tree. Manual cases remain advisory unless recorded as fail; missing live release proof still prevents a release-ready claim.
- New Vitest/Deno tests named below are implementation targets, not existing passing tests. Each filtered test must assert the listed consumer-visible behavior rather than inspect source text.
- `scripts/artist-rsvp-acceptance/verify.mjs --case <ID>` must provision isolated fixtures for that case, run real PostgreSQL/RPC/HTTP assertions, fail nonzero on any mismatch and clean up only its own fixtures. Use a disposable local PostgreSQL/PostgREST fallback when Docker is unavailable. Never use fake storage as SQL or authorization proof.
- Common database fixtures: active artist A and unrelated artist B; A owner and manager without organizer membership; A editor; unrelated artist owner; organizer-only member; platform admin without A membership; anonymous caller; inactive account/listing. Use deterministic future UTC dates, a paid Workshop with all three roles and limit 30, an ordinary event with collection off, and a draft. Mail tests use an isolated provider adapter, never real guest addresses.
- The build must retain one deterministic test/self-check for nontrivial allocation, permission and notification logic. No new dependency or generalized registration/mail framework is authorized.

## Traceability

| Requirement from RD | Cases |
| --- | --- |
| 1. Artist owner/manager create, edit, draft, publish and share without organizer role | U1, U2, F1, R5, D2 |
| 2. Any Workshop category requires capture; ordinary events default off | U2, F2 |
| 3. Explicit free/paid and valid paid artist URL | U3, F2 |
| 4. One guest form from detail/modal; Undecided is valid default | U5, U6, R4, D1, D7 |
| 5. Persist before paid/free handoff; no redirect or payment claim | U6, F3, F4, D5 |
| 6. Editable private contacts/marks; artist confirmation sends acceptance | U7, U8, F1, F7, D3 |
| 7. Separate raw/confirmed role totals; closed roster remains editable | U7, F5, D3 |
| 8. Concurrent normalized-email dedupe without public enumeration | U6, F4 |
| 9. Server availability, permissions and input enforcement | F1, F2, F3, F5 |
| 10. Preserve existing organizer, moderation, external links, taxonomy/time/flyers/sharing | R1, R2, R3, R4, R5, R6 |
| 11. Existing public/admin tokens, responsive accessible states | D1, D2, D3, D4, D5, D6, D7, D8 |
| 12. Atomic raw-signup limit and public count | U5, U9, F6, D1 |
| 13. Durable receipt and acceptance intent, retries and visible delivery status | U6, U8, U11, F8, F9, F10, D3, D5 |
| 14. Full/waitlist notices, retained external link warning and manual promotion | U9, U10, U11, F6, D5 |
| 15. Named managing artist/data disclosure; actual owner/manager only | U5, F1, F11, D1 |
| 16. Bounded guest/mail abuse, recover bogus places, provider readiness | U10, F3, F10, F12 |
| 17. Withdrawal and date/time emails without payment/refund claims | U12, F7, F8, D8 |
| 18. Both author checklists; publish blocked, draft allowed, actor/version recorded | U1, U4, F2, R6, D2, D7 |

## Usage — entry points and successful state changes

### U1 — Artist owner and manager author without organizer membership
- **Setup:** Common real database fixtures; A owner and A manager have no organizer membership. The runner creates a fresh dated event for each actor.
- **Steps:** Create a private draft with incomplete acknowledgement; edit it; publish with all three current-version checks; read the calendar, artist profile link and owned-event list.
- **Expected:** Draft remains absent publicly; both actors can manage their own event; publication stamps authenticated actor/version/server time and produces a discoverable artist event with no organizer membership or role change. Other credited teachers gain no ownership.
- **Verify:** `node scripts/artist-rsvp-acceptance/verify.mjs --case U1`

### U2 — Required Workshop collection and optional ordinary-event collection
- **Setup:** `src/features/artist-rsvp/pages/ArtistEventEditorPage.test.tsx` test named `U2 category collection`; include Workshop as a secondary selected category and an ordinary event.
- **Steps:** Open create; change the category list; enable ordinary collection; save/edit the resulting draft.
- **Expected:** Any selected Workshop forces collection on. Ordinary collection starts off and can be enabled. The artist form has no recurrence choice. Reload preserves explicit settings without changing unrelated canonical fields.
- **Verify:** `npx vitest run src/features/artist-rsvp/pages/ArtistEventEditorPage.test.tsx -t 'U2 category collection'`

### U3 — Free and paid validation share canonical form behavior
- **Setup:** `src/features/artist-rsvp/model.test.ts` test named `U3 pricing variants`; free, unspecified, valid HTTP/HTTPS and invalid URL drafts.
- **Steps:** Validate enabled capture for each pricing/link combination.
- **Expected:** Free needs no payment URL; unspecified pricing fails; Paid requires a parsed HTTP(S) URL with host and no credentials. Valid event date/geography/flyer values retain current canonical conversion. No payment status is synthesized.
- **Verify:** `npx vitest run src/features/artist-rsvp/model.test.ts -t 'U3 pricing variants'`

### U4 — Organizer create, draft-publish and bulk-publish use the checklist
- **Setup:** Existing host-create, host-edit and bulk-flyer test fixtures, extended with tests sharing prefix `U4 responsibility checklist`.
- **Steps:** Leave one check unchecked; save draft; then check all three and publish through each surface. In bulk, publish two reviewed flyers and retry only a failed row.
- **Expected:** Draft remains saveable without acknowledgement. Every publish call carries all three true values and version. Successful bulk rows are not recreated on retry; each published event gets its own server stamp. Admin bulk mode and per-flyer review remain unchanged.
- **Verify:** `npx vitest run src/pages/host/HostCreateEventPage.test.tsx src/pages/host/HostEditEventPage.test.tsx src/pages/BulkFlyerImportPage.test.tsx -t 'U4 responsibility checklist'`

### U5 — Public summary exposes counts and the managing artist only
- **Setup:** Common fixtures with 28 main-list signups, including unconfirmed guests; no waitlist. Summary is called anonymously for published and draft events.
- **Steps:** Read public summary and normal public event projection.
- **Expected:** Published summary reports 28 main-list signups and limit 30 plus public artist/availability. Neither response includes contacts, private role/confirmed counts, checklist metadata or roster marks. Draft details are not disclosed. Enabled events do not expose a direct payment action in the normal projection.
- **Verify:** `node scripts/artist-rsvp-acceptance/verify.mjs --case U5`

### U6 — Guest free/paid signup saves before the generic handoff
- **Setup:** `src/features/artist-rsvp/pages/PublicArtistRsvpPage.test.tsx` test named `U6 guest capture first`; signed-out session; successful deferred Edge responses for free, paid, new and duplicate requests.
- **Steps:** Open the canonical signup route from each public entry; enter name/email, leave Undecided; submit; resolve the request.
- **Expected:** No sign-in or phone is requested. No external payment action appears before commit. Undecided is submitted and valid. New and duplicate response shapes are identical and reveal no placement/existence/marks. Paid success includes “RSVP saved. Complete payment on the artist’s site.” and “Continue to artist payment,” check-email guidance and no-place-confirmed/contact-before-paying warning. Free success says “RSVP saved.” Neither redirects nor claims payment or acceptance.
- **Verify:** `npx vitest run src/features/artist-rsvp/pages/PublicArtistRsvpPage.test.tsx -t 'U6 guest capture first'`

### U7 — Closed signups do not freeze private roster edits or totals
- **Setup:** `src/features/artist-rsvp/pages/ArtistRsvpRosterPage.test.tsx` test named `U7 closed roster`; mixed main-list/waitlist and confirmed/unconfirmed rows for all three roles.
- **Steps:** Close new signups; edit a contact/role and Contacted; inspect raw and confirmed totals; save and reload.
- **Expected:** Existing rows remain editable and persist. Raw main-list/waitlist totals stay distinct from confirmed Leader/Follower/Undecided totals. Contacted alone does not queue acceptance. A pending/failed delivery label does not reset saved marks.
- **Verify:** `npx vitest run src/features/artist-rsvp/pages/ArtistRsvpRosterPage.test.tsx -t 'U7 closed roster'`

### U8 — Confirmed means artist acceptance, not Paid
- **Setup:** Real fixtures with an unconfirmed main-list guest and a waitlisted guest; no payment-provider facts exist.
- **Steps:** Confirm the main-list guest; repeat an unchanged confirmation; try confirming the waitlisted guest.
- **Expected:** First transition commits Confirmed plus exactly one acceptance intent. Unchanged confirmation creates no extra mail. Contacted remains independent. Waitlisted confirmation is refused without promotion; no Paid field or payment assertion appears.
- **Verify:** `node scripts/artist-rsvp-acceptance/verify.mjs --case U8`

### U9 — Thirty raw signups fill thirty places and overflow waits
- **Setup:** Real fixture with limit 30 and 29 unconfirmed main-list guests.
- **Steps:** Submit two distinct valid guests; query private placement, public count and intents.
- **Expected:** Guest 30 takes the last main-list place despite zero confirmed attendees. Guest 31 joins the waitlist. Main count remains 30; one capacity-full artist intent and a new-waitlist artist intent exist. Guest 31 receives a waitlist/full receipt, not acceptance.
- **Verify:** `node scripts/artist-rsvp-acceptance/verify.mjs --case U9`

### U10 — Removal frees a place for existing waitlist priority
- **Setup:** Real fixture with 30 main-list entries and two waitlisted guests, including one artist-identified bogus main-list entry.
- **Steps:** Remove the bogus entry; submit a newcomer; promote one existing waiting guest; try lowering the limit below current main count.
- **Expected:** Removal frees capacity without automatic promotion. Newcomer joins behind the existing waitlist. Authorized manual promotion fills the place without confirming or automatically emailing acceptance. Portal exposes a manual-contact reminder. Too-low limit is refused without deleting or displacing anyone.
- **Verify:** `node scripts/artist-rsvp-acceptance/verify.mjs --case U10`

### U11 — Worker delivers guest receipts and current-owner artist notices
- **Setup:** `supabase/functions/_shared/artistRsvpWorker.test.ts` test named `U11 recipients and factual mail`; claimed main/waitlist/full intents, an active owner, revoked owner and unrelated teacher; isolated mail adapter.
- **Steps:** Invoke the authorized worker; inspect actual adapter calls and recorded delivery outcomes.
- **Expected:** Main/waitlist receipts go to their stored guest addresses. Artist full/new-waitlist notices go only to current active managing-artist owners. Revoked/unrelated recipients are suppressed. Managers retain portal access without a promised inbox notice. Copy separates signup, acceptance and external payment and includes the proper artist/site links.
- **Verify:** `deno test --allow-env supabase/functions/_shared/artistRsvpWorker.test.ts --filter 'U11 recipients and factual mail'`

### U12 — Withdrawal, reschedule and cancellation persist guest notices
- **Setup:** Real fixture with main-list and waitlisted guests and existing acceptance; mutations through both the artist RPC and existing authorized admin event-update path.
- **Steps:** Withdraw acceptance; change date/time; cancel a separate confirmed event; inspect saved rows/intents before any worker runs.
- **Expected:** Withdrawal queues the affected guest notice. Date/time change queues every current main-list/waitlisted guest and preserves placement/acceptance. A cosmetic same-instant label change does not invent an update. Cancellation withdraws current acceptances. No notice claims refund or verified payment. Closing the browser cannot erase committed intent.
- **Verify:** `node scripts/artist-rsvp-acceptance/verify.mjs --case U12`

## Failure — invalid input, concurrency, trust and partial failure

### F1 — Private roster authority excludes broader workspace roles
- **Setup:** Common real permission fixtures and an owned event with private contacts.
- **Steps:** Attempt list, detail edit, roster read/update/remove and acceptance requests as each role; also request contact tables directly over HTTP.
- **Expected:** Actual active A owner/manager succeed. Anonymous, A editor, unrelated teacher/artist, organizer-only, platform admin without membership and inactive actors receive denial with no contacts. Public summaries remain aggregate-only. Direct table access is denied even when navigation is bypassed.
- **Verify:** `node scripts/artist-rsvp-acceptance/verify.mjs --case F1`

### F2 — Server refuses invalid artist fields and acknowledgement bypasses
- **Setup:** Common fixtures; draft and direct-publish calls sent without relying on UI validation.
- **Steps:** Try missing/false/old-version acknowledgement, supplied actor/time, disabled Workshop capture, invalid paid URL, owner/source/organizer reassignment and recurrence. Try the removed acknowledgement-free organizer publish signature.
- **Expected:** Every invalid publication/mutation is rejected atomically. Valid private drafts can omit acknowledgement. No fabricated server stamp or partial public event appears. Existing source-provenance protections and single-dated-event scope remain enforced.
- **Verify:** `node scripts/artist-rsvp-acceptance/verify.mjs --case F2`

### F3 — Public boundary rejects malformed, oversized and unavailable requests
- **Setup:** `supabase/functions/_shared/artistRsvpSubmit.test.ts` test named `F3 request boundary`; injected SQL adapter covers invalid/unpublished/closed/past/inactive/disabled states.
- **Steps:** Send wrong methods/content types, malformed JSON, bodies over 4,096 bytes, oversized/blank names, invalid email/role, extra privileged fields and unavailable events.
- **Expected:** Stable 4xx responses and no unauthorized SQL write; unavailable events never save a place. Missing rate secret fails 503 before persistence. Responses/logs contain no SQL text, raw IP, request body, contacts or service key. Inputs are bounded before whole-body JSON allocation.
- **Verify:** `deno test --allow-env supabase/functions/_shared/artistRsvpSubmit.test.ts --filter 'F3 request boundary'`

### F4 — Concurrent retries deduplicate normalized email without enumeration
- **Setup:** Real fixture with an existing marked guest; parallel requests use case/whitespace variants of that email and changed proposed name/role.
- **Steps:** Submit within the permitted request window, including an interrupted/retried response; read the persisted row and outbound intents.
- **Expected:** Exactly one registration/place and receipt remain. Stored contact, role, Contacted and Confirmed are unchanged. Valid new and duplicate HTTP response status/keys have the same public shape; no roster or existence bit leaks.
- **Verify:** `node scripts/artist-rsvp-acceptance/verify.mjs --case F4`

### F5 — Slow, failed or closed signup never exposes premature payment action
- **Setup:** `src/features/artist-rsvp/pages/PublicArtistRsvpPage.test.tsx` test named `F5 pending and unavailable`; deferred response, network rejection, 429 and closed/past event responses.
- **Steps:** Submit twice while pending; fail the request; retry; inspect a closed event.
- **Expected:** Only one in-flight request; controls communicate pending state. Failure preserves entered fields, shows actionable feedback and reveals no payment action. Rate response displays retry guidance. Closed event exposes no active signup submit; artist roster editing remains separate.
- **Verify:** `npx vitest run src/features/artist-rsvp/pages/PublicArtistRsvpPage.test.tsx -t 'F5 pending and unavailable'`

### F6 — Last-place races never overfill or bypass existing waiting guests
- **Setup:** Real fixtures: 31 concurrent distinct signups against limit 30; a separate single-vacancy event with two waiting guests. Test networking uses distinct valid IP keys to avoid turning the allocation test into a rate test.
- **Steps:** Race all 31 signups; race two manual promotions; race a limit reduction with submission/removal.
- **Expected:** Exactly 30 main-list and one waitlisted signup; at most one promotion takes the vacancy. Main count never exceeds the committed valid limit. Failed operations leave no partial marks/intents. Existing waiting guests retain priority over newcomers.
- **Verify:** `node scripts/artist-rsvp-acceptance/verify.mjs --case F6`

### F7 — Stale edits and corrected contacts cannot send stale acceptance
- **Setup:** Real confirmed guest with pending acceptance; two manager snapshots share the same row version.
- **Steps:** Correct the email with one snapshot; save stale conflicting marks with the other; make an unrelated Contacted edit; attempt duplicate contact correction.
- **Expected:** Stale save fails without overwriting new data. Corrected email retains acceptance, uses a fresh contact version and receives current acceptance; obsolete old-target instructions are suppressed. Unrelated Contacted/name/role edits do not suppress a still-current acceptance. Conflicting email is rejected. Delivered email is explicitly not recalled.
- **Verify:** `node scripts/artist-rsvp-acceptance/verify.mjs --case F7`

### F8 — State and required delivery intent commit or fail together
- **Setup:** Real transaction fixtures for signup, acceptance, withdrawal, confirmed removal and date update; runner injects an intent-insert failure inside an isolated test transaction.
- **Steps:** Force the intent insert to fail; then repeat without the fault; remove a confirmed row before its withdrawal is dispatched; try deleting an event that still has RSVPs.
- **Expected:** Failed transaction leaves neither partial business state nor orphan intent. Success retains both even without browser follow-up. Removal keeps the withdrawal recipient/facts deliverable after RSVP deletion. Hard event deletion is refused while RSVP rows remain, preserving data and notices.
- **Verify:** `node scripts/artist-rsvp-acceptance/verify.mjs --case F8`

### F9 — Worker rejects unauthorized trigger and recovers ambiguous delivery safely
- **Setup:** `supabase/functions/_shared/artistRsvpWorker.test.ts` test named `F9 leases and idempotency`; fake clock and isolated provider adapter with 429, timeout-after-acceptance and finish failure.
- **Steps:** Invoke wrong method/secret; include forged recipients in a valid trigger body; retry expired claims and attempt completion with an old lease token.
- **Expected:** Wrong trigger is denied before claims. Body cannot choose recipients/content. Retry uses identical payload/provider key; stale completion cannot alter a newer lease. Attempts stop at five and before the 23-hour first-attempt boundary. Failed/ambiguous email does not undo acceptance or become Sent. Superseded facts are not mailed as current.
- **Verify:** `deno test --allow-env supabase/functions/_shared/artistRsvpWorker.test.ts --filter 'F9 leases and idempotency'`

### F10 — Atomic abuse limits and bounded dispatch preserve saved state
- **Setup:** Real counters with a controlled clock/window and exact threshold fixtures for IP/email/event/site; committed notifications awaiting a throttled provider.
- **Steps:** Race requests at every limit; repeat duplicates; cross the window boundary; claim excessive worker batch sizes and inspect stored counters.
- **Expected:** Ceilings 30/IP, three/email, 200/event and 1,000/site per ten minutes are not exceeded. Duplicate attempts count but enqueue no extra mail. 429 carries remaining-window Retry-After. No raw IP/contact appears in counters. Claims hard-cap at 20; expired counters are removed after 24 hours. Provider throttling preserves committed registrations and pending/failed status.
- **Verify:** `node scripts/artist-rsvp-acceptance/verify.mjs --case F10`

### F11 — Session changes cannot reuse another user's cached roster
- **Setup:** `src/features/artist-rsvp/pages/ArtistRsvpRosterPage.test.tsx` test named `F11 session isolation`; one query client, first authorized owner then unauthorized account.
- **Steps:** Load contacts; change authenticated session; revisit the same event and force a membership-denied response.
- **Expected:** Prior contacts disappear before an unauthorized account can see them; private keys include user/event identity. Denial renders a permission state, not stale roster data. Public counts remain a separate safe query.
- **Verify:** `npx vitest run src/features/artist-rsvp/pages/ArtistRsvpRosterPage.test.tsx -t 'F11 session isolation'`

### F12 — Live ingress and provider readiness fail closed at release
- **Setup:** Explicitly authorized staging deployment, verified sender, owned test inbox, worker/Vault secrets and measured provider quota; no real guest list. Local mocks do not satisfy this case.
- **Steps:** Send forged forwarding headers to the deployed guest endpoint; establish trusted ingress behavior; persist one test receipt/acceptance; trigger only the dedicated job; inspect inbox/provider idempotency and scheduler logs; unschedule the job.
- **Expected:** Spoofed client headers cannot defeat the claimed IP boundary, or launch remains blocked until that assumption is removed/replaced through review. Email/event/site ceilings hold independently. Sender/quota support the intended traffic. Receipt and acceptance arrive once with accurate copy; schema installation alone never starts mail. Unscheduling preserves records/keys. Secrets and guest contacts do not appear in evidence.
- **Verify:** manual — capture redacted HTTP/header probe results, provider quota/sender evidence, dedicated job state before/after activation, two owned-inbox messages and stable notification/provider ids in `eval-evidence/F12-release.md`; do not mark release-ready without this proof.

## Regression — existing neighboring behavior

### R1 — Existing full Vitest suite passes
- **Setup:** Final integrated implementation, installed repository dependencies and current test fixtures.
- **Steps:** Run the complete non-watch Vitest suite.
- **Expected:** Exit zero; no existing functional suite is skipped or narrowed to hide a regression.
- **Verify:** `npx vitest run`

### R2 — Typecheck and production build succeed
- **Setup:** Final integrated implementation and repository's Node 24 environment.
- **Steps:** Run the existing production build command, including its TypeScript and postbuild steps.
- **Expected:** Exit zero without placeholder types, suppressed source-map errors or missing route assets.
- **Verify:** `npm run build`

### R3 — Organizer attendance/check-in remains separate
- **Setup:** Existing `attendanceRepo.test.ts` fixtures for organizer-owned attendance and check-in operations.
- **Steps:** Exercise its unchanged read/write/check-in contracts.
- **Expected:** Existing organizer actor, category, attendance and check-in reversal behavior remains intact; artist guest collection does not route through or broaden `event_attendees`.
- **Verify:** `npx vitest run src/features/host/api/attendanceRepo.test.ts`

### R4 — Ordinary external event actions and both public artist entry paths
- **Setup:** Existing EventDetailPage/EventModal tests plus enabled-artist cases named `R4 artist capture route` in both suites.
- **Steps:** Open ordinary external-link events and enabled artist events; exercise modal primary and series-date actions.
- **Expected:** Ordinary links retain current external targets and behavior. Every enabled-artist action reaches the single internal signup page instead of the artist URL; no second/nested form is introduced. Share links still use canonical event URLs.
- **Verify:** `npx vitest run src/pages/EventDetailPage.test.tsx src/features/events/components/event-modal/EventModal.test.tsx`

### R5 — Canonical time, flyers, public profiles and shared form defaults survive
- **Setup:** Existing date-time, flyer, entity-page and shared EventForm suites.
- **Steps:** Run those neighbor suites with artist capability additions integrated.
- **Expected:** Existing timezone conversion, flyer limits/storage paths, public discovery/links and other form callers' recurrence/RSVP fields retain their current behavior. No duplicate canonical date conversion is introduced.
- **Verify:** `npx vitest run src/features/events/model/eventDateTime.test.ts src/features/events/api/eventFlyers.test.ts src/features/entities/EntityPages.test.tsx src/features/events/components/EventForm.test.tsx`

### R6 — Source moderation and old event ownership remain protected
- **Setup:** Real anonymous submission, moderator, admin and organizer fixtures; legacy published event without checklist metadata; artist-created event.
- **Steps:** Submit a normal public event; attempt source/owner forgery; edit a legacy published event; publish an organizer draft through the new signature; filter artist source.
- **Expected:** Public submissions still require existing moderation; direct provenance forgery fails. Legacy edits do not invent acknowledgement or grant contacts. New organizer publication requires actual checks. Artist source remains distinguishable without weakening moderator permissions or unrelated event taxonomy/geography.
- **Verify:** `node scripts/artist-rsvp-acceptance/verify.mjs --case R6`

## Design — compare actual implementation with the mockup

### D1 — Public default form matches the Ritmo Vivo reference
- **Setup:** Future published paid workshop with 28/30 main-list signups, no waitlist; desktop 1440×1000; mockup section `public-default`.
- **Steps:** Open `/events/:id/rsvp` signed out and the same mockup section at equal viewport size.
- **Expected:** Existing navy/rose/gold palette, Epilogue headings and Be Vietnam Pro body; artist/date context, signup-not-confirmed count, required labeled fields, Undecided default and pre-submit team disclosure. No early payment action. Deviations are listed and justified.
- **Verify:** manual — capture app and mockup screenshots as `eval-evidence/D1-public.png` and document layout/copy/token differences.

### D2 — Artist and organizer author checklists match both operator themes
- **Setup:** Artist create, organizer create/draft-publish and host bulk-publish; light/dark themes; mockup sections `author-default` and `author-ready`.
- **Steps:** Compare unchecked and all-checked states; keyboard-toggle each control; save an incomplete draft; inspect publication feedback.
- **Expected:** Three individually labeled checks beside publish; no prechecking or blanket-waiver copy. Save draft stays available, publish requires all checks. Bulk flyer review remains separate. Dark/light controls retain the existing operator tokens and readable focus rings.
- **Verify:** manual — save light/dark author screenshots and each affected organizer surface under `eval-evidence/D2-author/`; include draft/publish feedback and recorded server acknowledgement evidence.

### D3 — Private roster presents signup, acceptance and mail separately
- **Setup:** Authorized artist roster with main-list/waitlist fixtures; desktop 1440×1000; mockup section `roster-default`.
- **Steps:** Compare totals, rows and actions; edit Contacted/Confirmed, promote a waitlisted guest and inspect a failed email state.
- **Expected:** Raw/confirmed role totals do not merge. Text labels identify role, placement and delivery state without color alone. Promotion offers a manual-contact reminder; Confirmed is not Paid. Removal has an explicit confirmation. No unrelated guest details appear outside the roster.
- **Verify:** manual — capture roster and mutation-result screenshots in `eval-evidence/D3-roster/` with exact totals and the failed-mail/saved-mark state.

### D4 — Loading and empty states remain useful
- **Setup:** Delayed public/roster reads and a newly created event with no guests; mockup sections `loading` and `empty`.
- **Steps:** Compare pending and empty views at desktop and mobile widths.
- **Expected:** Loading is labeled, not a false zero count or blank frame. Empty roster says no signups yet and offers the existing public-event sharing path. No empty state claims paid or accepted attendance.
- **Verify:** manual — save loading and empty screenshots in `eval-evidence/D4-states/` and record screen-reader announcements.

### D5 — Paid/free saved states and waitlist email remain honest
- **Setup:** Persisted free/paid guest requests, including a waitlisted address; mockup sections `success` and `emails`.
- **Steps:** Compare generic browser receipt, free state, paid handoff and actual rendered waitlist receipt.
- **Expected:** Browser status does not disclose email existence or actual placement; check-email/artist-acceptance guidance is visible. Paid link appears only after commit with contact-before-paying/no-place warning and no automatic redirect. Status-specific waitlist copy appears in email; no payment success or guaranteed place appears anywhere.
- **Verify:** manual — save free/paid browser screenshots and rendered waitlist email under `eval-evidence/D5-handoff/`; record final URL and absence of automatic external navigation.

### D6 — Errors preserve input and distinguish permission, retry and stale data
- **Setup:** Invalid name/email, unavailable event, 429, network failure, private membership denial and stale roster version; mockup section `error`.
- **Steps:** Trigger each state; tab to its recovery action; inspect any preserved user edits.
- **Expected:** Error text names the failed action without private SQL/contact leakage. Retry preserves valid input; stale edit requires review rather than silent overwrite; permission denial hides old contacts. Error/role/status meaning never relies only on color.
- **Verify:** manual — capture each error/recovery state in `eval-evidence/D6-errors/` and record retained fields/focus destination.

### D7 — Phone layouts and keyboard/screen-reader flows remain accessible
- **Setup:** Viewports 390×844 and 320×740; mockup section `mobile`; public form, private roster and creation checklist. Also use desktop keyboard and a screen reader.
- **Steps:** Traverse every control; submit invalid input; review waitlist actions and all checklist labels; zoom text to 200%.
- **Expected:** No horizontal page overflow or clipped action/label. Targets remain at least the existing 44px public-control baseline. Labels/fieldsets announce role and responsibility; first invalid input receives focus, results announce once, no calendar/signup dialog nesting or focus trap appears.
- **Verify:** manual — save screenshots and keyboard/screen-reader observations in `eval-evidence/D7-accessibility/`, including measured overflow and target sizes.

### D8 — Email content distinguishes each committed action
- **Setup:** Render main receipt, waitlist, acceptance, withdrawal and date-change templates with realistic titles and injected HTML-like name/title input; mockup section `emails`.
- **Steps:** Compare HTML/plain text and artist destination links; inspect latest date, acceptance and external-payment wording.
- **Expected:** Every message names the event and actual artist/site roles. Acceptance is an artist decision, withdrawal clearly supersedes prior acceptance, date update states the new date/time, and waitlist advises contact before paying. No refund guarantee, verified-payment claim, raw HTML execution or arbitrary-recipient request data survives.
- **Verify:** manual — save rendered HTML/plain-text examples and escaped-input evidence in `eval-evidence/D8-email/`; compare against the mockup and the Deno email-content assertions.

## Assumptions and release boundaries

- All 18 requirements are mapped. No `UNMAPPED` requirements remain.
- The approved design's generic browser receipt intentionally sends actual main-list/waitlist status by email rather than disclosing it in public JSON.
- Shared-network throttling, unverified guest identity and already delivered old-address email remain explicit risks. No CAPTCHA, new account requirement, native checkout or external-payment synchronization is assumed.
- The mockup is a visual reference, not a working feature or legal approval. Sample names/emails are fictional and use reserved `.example` addresses.
- Docker availability, local PostgreSQL/PostgREST readiness, trusted ingress headers, provider quota/sender and live delivery are not verified by drafting/linting. F12 requires explicitly authorized staging proof before release.
