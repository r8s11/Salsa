# Artist events and workshop RSVPs

* **Author:** R8S
* **Status:** Approved design — all sections and final-save additions approved. Eval/mockup contract, implementation and release remain unapproved.
* **Date:** 2026-11-14
* **Predecessor:** [Aligned concept brief](concepts_brief.md)
* **Requirements:** [User requirements and alignment record](rd.md)
* **Reconciliation:** [Predecessor comparison and approved additions](reconciliation.md)

## Overview

Artists create, publish and promote dated events from their existing Salsa Segura workspace. Workshops require website RSVP collection; ordinary artist events may enable it. Guests register without an account using their name, email, and Leader, Follower, or Undecided choice.

An artist may set a limit on the Salsa Segura main signup list. Main-list signups consume that limit before artist acceptance. Overflow guests join a waitlist. The signup screen shows the current main-list signup count and limit, labeled as signups rather than confirmed or paid attendance. Artists and affected guests receive capacity-full notices.

Only the managing artist and designated managers see or edit private attendee details. They manage the list, contact people, promote waitlisted guests when a place becomes available, and mark Contacted or Confirmed. Confirmation is the artist's acceptance decision; it is not a payment status. Closing new signups does not lock the existing list.

For paid events, Salsa Segura saves the guest's information before showing the artist's external registration/payment link. It does not process or verify that payment. Waitlisted guests may still see the link, but are told their place is not confirmed and to contact the artist before paying.

The website sends an initial RSVP or waitlist receipt, then an acceptance email when the artist checks Confirmed. It also emails affected guests after acceptance withdrawal and existing registrants after workshop date/time changes. These messages explain the artist's admission and external-payment responsibilities without promising refunds or claiming blanket legal protection for Salsa Segura.

Artist and organizer creation flows require authors to acknowledge those responsibilities before publishing. Private drafts may be saved before completing the checklist. Adding this checklist to organizer creation does not give organizer-only accounts access to artist-private rosters.

## The Problem

Public event pages currently send visitors directly to external RSVP or ticket links. Artists cannot use that handoff alone to keep a site-owned signup list, see dance-role balance, manage overflow, or distinguish interest from their own acceptance decisions.

External registration and Salsa Segura signups can disagree. A guest may sign up without paying, pay elsewhere without signing up, or pay while still waitlisted. A raw count therefore cannot claim verified attendance, and a website acknowledgement cannot claim that the artist has accepted someone.

Artists need a private operational list with explicit control over acceptance, while guests need accurate status before leaving the site. Both groups need reliable notices when capacity fills or an existing acceptance or workshop date changes. Event authors must acknowledge these boundaries rather than discovering them after publishing.

## Goals

1. Let active artist owners and designated managers create, edit, save drafts, publish directly, and share their dated events without requiring an organizer membership or platform-admin role.
2. Require name, email and dance role for guest workshop RSVPs. Preserve Undecided as a valid role and make ordinary-event RSVP optional.
3. Keep signup placement, artist acceptance and external payment separate in every signup action, handoff and email. Show no Paid status or automated payment-confirmation claim.
4. Enforce an optional main-list signup limit on the server. With a limit of 30 and 30 unconfirmed main-list signups, person 31 joins the waitlist rather than taking another main-list place.
5. Display the current signup count before submission without exposing attendee names, emails, roles or manual marks publicly.
6. Restrict private roster reads, edits and acceptance actions to the managing artist's owners and designated managers. Do not inherit broader organizer, editor or generic admin-workspace access.
7. Keep the roster editable after signup closure. Give existing waitlisted guests priority over newcomers for released places, refuse limits below the current main-list count, and let artists choose whom to promote without promising FIFO or enforced dance-role ratios.
8. Save registration before the external payment handoff. Clearly explain that the signup limit covers Salsa Segura's list, not unknown external purchases or guaranteed physical event capacity.
9. Deliver RSVP/waitlist receipts, artist acceptance emails, artist/guest capacity notices, acceptance-withdrawal notices, and workshop date-change notices. Preserve committed registrations and artist decisions during delivery failure, make delivery state visible, and prevent duplicate messages from retries.
10. Require organizer and artist publication-time acknowledgements covering admission/external-payment responsibility, signup-count meaning and action-triggered guest notices. Record who acknowledged the wording and its version.
11. Preserve existing organizer event management and attendance/check-in, public submission moderation, event geography and time handling, flyer tools, public artist discovery and sharing. Reuse current public and operator visual systems with keyboard-accessible desktop and mobile states.
12. Protect guest signup and transactional mail against abuse without requiring an account. Explain before submission which artist team receives guest information.

## Non-Goals

- On-site ticket sales, payment collection, payment-provider synchronization, a Paid flag, or a refund service. Artists reconcile external registration and payment arrangements.
- Enforced leader/follower ratios, automatic artist acceptance, automatic waitlist promotion, or a new bulk messaging/campaign builder.
- Scheduled automatic RSVP deadlines. Artists manually close new signups; existing records remain available for management.
- One RSVP covering every date in a recurring series. Each artist workshop listing represents one dated event; unrelated organizer recurrence stays unchanged.
- New organizer access to artist-private attendee information, or wholesale replacement of organizer tools.
- A claim that operational acknowledgements or guest notices transfer every legal responsibility away from Salsa Segura. Final responsibility wording requires qualified legal review.

## Technical Plan (Architecture)

### Separate artist RSVP records

The author selected separate artist-only RSVP records rather than extending `event_attendees`. Keep the existing organizer attendance/check-in tables, actor triggers and read policies unchanged. New RSVP data has its own artist-team authorization boundary; it is not included in the generic workspace response.

Keep canonical events in the existing events system. Add an explicit managing artist reference and RSVP settings to each artist-owned event; public teacher credits do not grant ownership. Artist publication creates the existing public instructor link so published workshops appear in artist discovery and sharing.

Use three feature-specific additions, not a general registration framework:

| Record | Purpose | Access |
| --- | --- | --- |
| Artist RSVP | Event, guest name/email, dance role, main-list/waitlist placement, Contacted and Confirmed marks, and record version | Managing artist owners and designated managers through narrow server operations; no public roster read |
| RSVP notification | A saved instruction to deliver a specific guest or artist notice, with delivery state, attempts and deduplication identity | Worker-only writes/claims; artist-team UI receives bounded delivery status, not a general mail ledger |
| Guest abuse counter | Bounded anonymous submission/mail limits, without exposing guest contacts or storing raw contact details in logs | Server-only |

Event settings hold the optional signup limit, collection enabled state, manual closure state, and publication-acknowledgement actor/version/time. Existing events default to RSVP collection off. Any new artist event whose selected categories include Workshop must collect RSVPs; ordinary artist events may enable collection.

### Artist authoring and private management

Add Events to the artist workspace's existing section list for artist owners and designated managers. Reuse `WorkspaceFrame` and the shared `EventForm`; do not create organizer memberships or grant a platform role. Keep canonical events, city/time handling, flyers, posters and public links in the existing event system.

Private routes remain under the owning artist:

- `/host/instructors/:id/events` lists that artist's events, including drafts.
- `/host/instructors/:id/events/new` creates a dated event.
- `/host/instructors/:id/events/:eventId` edits the event and publishes a valid draft.
- `/host/instructors/:id/events/:eventId/rsvps` manages the private main list and waitlist.

Artist-authoring server operations derive the managing artist from verified membership and stored event ownership. Reject caller attempts to assign another artist, organizer, source identity or protected publication field. A published edit keeps existing RSVP settings unless changed deliberately. Save artist-created events as artist provenance and extend existing source labels/filters without changing moderator provenance.

Roster operations allow contact/role corrections, Contacted and Confirmed changes, manual promotion, and removal with confirmation. A waitlisted guest cannot become Confirmed without first receiving a main-list place. Lowering the limit below the current main-list count is refused. Existing waitlisted guests prevent new arrivals taking released places; artists choose which existing guest to promote.

Private query keys include the signed-in user and event. A changed session or denied membership must not show another session's cached private roster. Platform admins retain existing event-moderation powers but receive no implicit RSVP contact access.

### One public capture-first form

Add a public RSVP page at `/events/:id/rsvp` inside the existing public layout. Both the event detail action and calendar-modal actions lead to this same page, rather than maintaining separate submission controllers or nesting another dialog inside the calendar dialog. The event can still be browsed and shared at its existing canonical URL.

Before submission, show event/date, managing artist, current main-list signup count and limit, main-list versus waitlist guidance, the name/email/role fields, and who receives those details. Undecided is the initial valid role. The displayed count never reserves a place.

For collection-enabled artist events, the public event projection exposes collection availability but does not provide the direct payment link as its ordinary RSVP action. After a valid guest request is saved, the public signup operation returns the artist's external link. Existing unrelated events keep their current external RSVP behavior.

Use one generic receipt response for valid submissions and duplicate retries. It must not return existing guest details, acceptance marks, or whether a supplied email already appears in the roster. The page tells guests to check their email for main-list/waitlist status and states that artist acceptance is separate. The paid handoff includes the external link and the waitlist/contact-before-paying warning; no automatic redirect or payment claim.

The public count can change between page load and submission. The committed server result determines the actual receipt email; a stale displayed count must never overfill the list.

### Atomic placement and artist-only authority

Guest submission runs through a public Supabase Edge Function; the browser never directly inserts into the private RSVP table. Validate and bound the request, apply abuse controls, then call a restricted server operation to save it.

In one database transaction, lock the event's allocation boundary, verify it is published, active, open for signup and not past its start, deduplicate the normalized email, choose main-list or waitlist placement, and save the RSVP plus required notification instructions. Artist promotion, removal and capacity edits use the same allocation boundary. Failures leave no partial place assignment.

Require an active account, an active owning-artist listing and an active `entity_members` owner/manager row for private reads and mutations. Do not reuse `entity_workspace_require()` or attendance authorization unchanged: their existing editor/admin/organizer exceptions exceed the selected privacy rule.

The public summary operation returns aggregate signup availability/counts and public artist identity only. Repeated guest requests never overwrite an existing contact, role or artist decision.

### Durable transactional email

Save the notification instruction with the RSVP or artist/event change, not in a later browser request. A separate worker claims due instructions, builds messages from trusted stored facts, and sends them through the existing mail provider. Reuse `layout()`, `plainText()` and safe provider-failure categories from `_shared/emailLayout.ts`.

Follow the existing repository pattern for leased claims, provider idempotency, bounded attempts and an explicit end to ambiguous retries. A browser closing immediately after signup or confirmation must not lose the required message. Provider errors or throttling leave recoverable delivery state; they do not erase an RSVP or silently undo acceptance.

Message events are:

- Main-list RSVP receipt or capacity-full waitlist receipt to the guest.
- Artist capacity-full notice and new-waitlisted-signup notice.
- Artist acceptance email when an unconfirmed main-list attendee becomes Confirmed.
- Acceptance-withdrawal notice to the affected guest.
- Workshop date/time-change notice to existing main-list and waitlisted guests.

Promotion alone shows the artist a manual-contact reminder; it does not send an acceptance email. Rescheduling preserves records and existing acceptance unless explicitly withdrawn. Contact corrections and later reconfirmations must use versioned notification identities, not a single forever-used email key.

Reuse the operator-activated scheduler pattern from `supabase/manual/admin-analytics-phase6-scheduler.sql`: a dedicated secret protects the worker, Vault holds scheduler configuration, and activation is separate from migrations. The new scheduler invokes only the RSVP worker. Schema changes alone never start sending mail; release requires explicitly authorized worker/scheduler configuration and delivery proof.

### Publication responsibility checklist

Use one shared checklist component in artist and organizer creation/publish flows. Require all three acknowledgements before publication, allow private draft saves without them, and stamp the acknowledged wording version and actor on the event server-side. Do not accept client-supplied author identity or timestamp.

The existing organizer create and draft-publish server operations must enforce the same publication acknowledgement requirement. This is the only organizer-flow extension in this feature; it does not copy the new artist roster into organizer attendance.

### Data flow

```mermaid
flowchart TD
  G[Guest RSVP page] --> E[Public signup Edge Function]
  E --> S[Atomic signup operation]
  S --> R[Private artist RSVP records]
  S --> N[Saved notification instructions]
  A[Artist or designated manager] --> M[Artist-authorized roster operations]
  M --> R
  M --> N
  C[Authorized scheduler] --> W[Notification worker]
  N --> W
  W --> P[Existing email provider]
  P --> U[Guest or artist email]
  S --> H[Saved-request receipt and external link]
```

### Component and integration boundaries

- New `src/features/artist-rsvp/` owns artist event authoring, private RSVP APIs/hooks/pages and the public signup form/page.
- Existing `src/features/workspaces/model.ts`, `workspaceSections.ts` and `src/app/App.tsx` expose the new artist routes without broadening unrelated workspace roles.
- Existing event models/conversion and `public_events` carry collection availability; `EventDetailPage.tsx` and `EventModal.tsx` route enabled actions through capture-first signup. Cover the modal's primary and series-date link paths without changing unrelated external-link events.
- Existing `EventForm` and flyer/share helpers remain reusable. Add a shared event responsibility-checklist component; do not duplicate the organizer form or email design system.
- New timestamped migrations create artist ownership/settings, private RSVP and delivery records, narrow operations and constraints. Preserve existing public projection column order and access grants.
- New public-signup and worker Edge Functions remain separate trust boundaries. Add their explicit function configuration and an operator-only scheduler activation script. Exact function signatures, limits and file list belong in the Detailed Implementation section after this architecture is approved.


## Alternatives Considered

These decisions come from the aligned concept brief's Alternatives Weighed section and the author's later storage selection. They are author decisions, not claims about an upstream maintainer.

| Alternative | What it would provide | Why it was not selected |
| --- | --- | --- |
| Require a Salsa Segura account before RSVP | Stronger connection to an authenticated account and simpler ownership of later self-edits | Rejected by author: the selected workflow allows guest signup without an account. Abuse controls must preserve that experience rather than introduce a hidden sign-in requirement. |
| Keep informative counts without limits or a waitlist | Fewer placement rules and no overflow queue | Superseded by author: the later request explicitly adds optional signup limits, overflow waitlisting, guest/artist notices and a public signup tally. Counts alone omit required behavior. |
| Send artist-created events through moderation before publication | Reuse the public-submission review queue | Rejected by author: artists must publish directly, following organizer tools. Enforce artist ownership rather than substituting a moderation requirement or broader organizer role. |
| Restrict the private roster to the artist owner alone | Smaller access surface | Rejected by author: the artist's designated managers must also operate the list. The chosen boundary still excludes editors, unrelated teachers, organizer-only accounts and implicit platform-admin roster access. |
| Treat Confirmed as Paid, or add a separate Paid flag | A payment-looking status alongside attendance | Rejected by author: artists may verify, waive or arrange payment independently. The website reports artist acceptance and does not verify external payment. |
| Hide external payment links from waitlisted guests | Reduce the chance of a guest following the site's link before receiving a place | Not selected in the aligned flow: Salsa Segura assists and recommends while the artist controls external payment arrangements. Keep the post-signup link with an explicit waitlist warning; hiding it would not prevent payment through a separately shared external link. |
| Extend `event_attendees` for artist guest RSVPs | One record could later support the existing check-in relationship | Rejected by author after technical comparison: use separate artist RSVP records and leave organizer check-in unchanged. Shared storage would require changes to authenticated-creator assumptions and broader organizer/admin policies, increasing the privacy and regression surface. |
| Add native checkout or synchronize external payments now | Reduce manual reconciliation between signup and payment lists | Deferred by author: on-site ticket purchasing belongs to a later feature. This design must not imply that payments, refunds or external capacity are synchronized. |

The chosen design still requires new artist-private registration and delivery behavior. Existing event forms, canonical event records, sharing tools and email presentation/claim patterns remain reusable; no external-ticketing replacement or general notification framework is introduced.

## Detailed Implementation Plan

This section specifies implementation work; it does not authorize changing production files. The separate eval/mockup contract and final execution-plan approval remain required.

### Publication checklist: exact behavior

Show three separate, initially unchecked controls during both organizer and artist event creation, immediately before the publishing actions:

1. **Admission and payments:** “I am responsible for admission decisions and any externally handled payments for this event.”
2. **Signup counts:** “I understand that Salsa Segura signup counts do not verify payment or acceptance and do not include unknown external sales.”
3. **Guest notices:** “For website-managed RSVPs, I understand that confirming or withdrawing acceptance and changing the date/time sends guest notices. I will keep records and event details current.”

“For website-managed RSVPs” is conditional: this feature does not add artist-style RSVP collection or automated guest notices to ordinary organizer attendance.

Require all three checks for Create and publish and for publishing an existing draft. Keep Save draft available with an incomplete checklist. Put the same checklist in organizer bulk-flyer publication; one acknowledgement applies to the selected publish batch and is recorded separately on every successfully published event. Existing per-flyer review confirmation remains a separate requirement.

Send a versioned acknowledgement object containing the three booleans and version `2026-11-14`. The server requires literal `true` for each item and the supported version. It records the authenticated actor, version and server timestamp. Reject supplied actor/timestamp fields. Never infer acknowledgement from a disabled button, prechecked controls, a saved draft, or an existing membership.

Existing published events are not backfilled with fictional acknowledgements. Ordinary edits to an already published event do not require a new publishing action. A later draft-to-published transition requires the current checklist. Wording is operational guidance, not a liability waiver; qualified legal review remains a release dependency.

### Data and authorization contracts

Create `supabase/migrations/20261114235900_artist_workshop_rsvp.sql`. Apply it after the existing migrations; do not edit historical migrations.

| Record | Fields and constraints |
| --- | --- |
| Existing `events` | Add `artist_id` referencing the managing instructor listing, `rsvp_enabled boolean not null default false`, `rsvp_closed boolean not null default false`, nullable positive integer `rsvp_limit`, separate `rsvp_state_version` and `rsvp_schedule_version` bigint counters defaulting to zero, and nullable `publication_ack_by`, `publication_ack_version`, `publication_ack_at`. The schedule version changes only for guest-visible date/time changes; unrelated signups cannot supersede a date notice. Add `artist` to source provenance. Artist-owned events have no organizer owner and no recurring-series identity. Existing events retain their current ownership and collection-off default. |
| `artist_event_rsvps` | UUID identity; event reference; trimmed name; normalized email; role `leader`, `follower` or `undecided`; placement `main_list` or `waitlist`; separate Contacted and Confirmed booleans; positive row version; separate contact and acceptance version counters; created/updated timestamps. Unique normalized email per event. Confirmed requires main-list placement. Names contain 1–120 characters; email contains at most 254 characters and passes the shared email-shape rule. Contacted/name/role edits do not supersede an otherwise current acceptance instruction. |
| `artist_rsvp_notifications` | UUID identity; event identity; nullable RSVP reference; notification kind; relevant action/contact/schedule versions; recipient identity/address snapshot; bounded message facts; unique idempotency key; pending/leased/sent/failed/suppressed state; attempt count; next attempt; first attempt; lease token/expiry; provider message id; safe failure category; created/completed timestamps. Keep logical event identity and message facts available after an individual RSVP removal. Do not cascade-delete pending withdrawal instructions. |
| `artist_rsvp_abuse_counters` | Keyed-hash scope, fixed ten-minute window, count and expiry. No raw IP or contact address. Service-only access; expire counters after 24 hours. |

Guest contacts and notification payloads have RLS enabled and no direct anonymous or authenticated table grants. Grant only the narrow authenticated artist operations; grant service-only signup, counter and worker operations exclusively to the service role. Definer functions fix `search_path`, qualify objects, validate inputs and revoke default `PUBLIC` execution.

Use a feature-specific membership check against the actual owning artist's active owner/manager membership and active user/listing state. A generic workspace admin role is not sufficient. Apply the check inside every private read and mutation, even when the surrounding page already passed a route guard. Other public instructor credits confer no access.

Keep `event_attendees`, organizer check-in policies and their actor triggers unchanged. Existing moderation powers over canonical event fields do not imply access to the new contact tables.

### Atomic operations

Lock the canonical event row before every allocation, promotion, removal or limit change. Use the same lock order everywhere: event first, RSVP second. Recheck membership and current state after acquiring locks.

| Operation | Contract |
| --- | --- |
| `artist_event_list(p_artist_id uuid)` | Authorized event summaries for that managing artist, including drafts and RSVP availability. No generic-workspace roster payload. |
| `artist_event_get(p_artist_id uuid, p_event_id uuid)` | Authorized canonical edit fields, RSVP settings and acknowledgement metadata for one matching owned event. |
| `artist_event_create(p_artist_id uuid, p_payload jsonb, p_publish boolean)` | Reuse current canonical event validation and geography/flyer helpers. Derive actor, artist ownership and `artist` provenance server-side. Private draft is allowed without acknowledgement. Publication validates required fields and all three acknowledgement items, then creates the existing public instructor credit. Return the event id. |
| `artist_event_update(p_event_id uuid, p_payload jsonb)` | Allowlist editable canonical fields and RSVP settings. Reject ownership/source reassignment, organizer ownership and recurrence. Preserve unrelated settings on partial updates. Check the limit against the locked current main-list count. |
| `artist_event_publish(p_event_id uuid, p_ack jsonb)` | Require a valid draft, actual owning-artist authority, required event fields and the supported complete checklist. Stamp acknowledgement and publish atomically. |
| `artist_rsvp_summary(p_event_id uuid)` | Public published-event aggregate only: public artist identity, collection/open state, main-list count, optional limit and whether arrivals currently join the waitlist. No names, emails, role breakdown or manual marks. No private draft disclosure. |
| `artist_rsvp_submit(p_event_id uuid, p_name text, p_email text, p_role text, p_ip_key text, p_email_key text)` | Service-only. Accept keyed IP/email identities only from the Edge service boundary. Enforce counter limits and canonical availability, deduplicate normalized email, allocate placement, and save the RSVP plus required notification instructions in one transaction. Return the same public receipt shape for a valid new signup and an existing signup. |
| `artist_rsvp_list(p_event_id uuid)` | Artist-authorized private roster, main-list/waitlist and role totals, confirmed totals, row versions and bounded latest delivery states. No service credentials or unrestricted mail ledger. |
| `artist_rsvp_update(p_rsvp_id uuid, p_expected_version bigint, p_changes jsonb)` | Allowlist name, email, role, Contacted, Confirmed and explicit waitlist-to-main-list promotion. Refuse stale versions, conflicting emails, waitlist confirmation and promotion without space. Increment the version; queue required messages in the same transaction. |
| `artist_rsvp_remove(p_rsvp_id uuid, p_expected_version bigint)` | Authorized, version-checked removal. Persist an acceptance-withdrawal instruction first when the entry was Confirmed, then remove the RSVP. Free its place without automatically promoting another entry. Suppress obsolete unsent positive messages. |
| `artist_rsvp_notifications_due(p_limit integer)` | Service-only bounded due identities, with a hard maximum of 20; no caller-controlled recipients. |
| `artist_rsvp_notification_claim(p_id uuid)` | Service-only exclusive lease and immutable send facts/key, or no claim when another valid lease owns the instruction. |
| `artist_rsvp_notification_finish(p_id uuid, p_token uuid, p_status text, p_provider_id text, p_failure text)` | Service-only token-checked completion/retry transition using allowlisted statuses and safe failure categories. |

The guest operation rejects unpublished, closed, disabled, inactive or already-started events. Workshop detection checks every selected category. Collection-enabled events require explicit Free/Paid; Paid requires a parsed HTTP(S) external URL without credentials. The server does not fetch that URL.

A new distinct guest joins the main list only when space exists and no existing waitlisted guest has priority. Otherwise the guest joins the waitlist. Removing a limit does not automatically promote waiting guests. An artist may promote waiting guests manually when space exists. Repeated submissions do not overwrite a name, role or artist mark, allocate another place, or enqueue another receipt.

Once an ordinary event has RSVPs, use Close new signups rather than disabling collection and replacing the capture-first flow. Keep the existing roster editable. Reject a limit below the locked main-list count.

Contacted has no email side effect. A false-to-true Confirmed transition queues acceptance; true-to-false queues withdrawal. Promotion alone never confirms. Correcting a confirmed guest's email preserves the artist's decision, suppresses unsent messages targeting the old address, and queues the current acceptance to the corrected address with a fresh contact/action version. Warn that already delivered email cannot be recalled. Name/role corrections alone do not resend acceptance.

Canonical date/time changes enqueue update instructions for all current main-list and waitlisted guests, including when changed through existing authorized admin tools. Compare actual instants and effective time zones, not formatted labels. Preserve existing placements and Confirmed marks. Cancellation withdraws existing acceptances using the same withdrawal-notice path; it does not promise refunds. Refuse hard deletion of an artist event while RSVP rows remain; ordinary roster removals retain their required withdrawal work.

Return stable domain errors for invalid input, denied membership, stale row version, closed/past event, limit below current count, no promotion space, conflicting contact email and rate limiting. Map these to actionable UI states; never expose SQL text or private row contents.

### Public Edge boundary and abuse limits

Create `supabase/functions/artist-rsvp-submit/index.ts` and `_shared/artistRsvpSubmit.ts`. The endpoint accepts POST JSON only, with a streamed body limit of 4,096 bytes and an allowlist of event id, name, email and role. Bound and validate before invoking SQL. Use configured public-site origins for browser CORS; CORS is not authentication or bot protection.

Require `RSVP_RATE_LIMIT_SECRET` and derive keyed IP/email counter identities server-side. Never accept a client-supplied rate key. Do not log request bodies, contacts, raw IPs or provider responses.

Use these initial fixed-window ceilings, checked atomically before a write: 30 valid attempts per IP per ten minutes, three per normalized target email per ten minutes, 200 per event per ten minutes and 1,000 site-wide per ten minutes. Count duplicate attempts too, but never turn them into extra mail. Return 429 with the remaining window in `Retry-After`; missing required rate configuration returns 503 without saving anything.

The official Edge example reads the first `x-forwarded-for` value, but that example does not prove spoof resistance. Deployment verification must send forged forwarding headers and establish the actual trusted ingress behavior before relying on the IP key. Email/event/site ceilings remain mandatory regardless of IP behavior. Do not launch with an assumed trustworthy header.

After a committed new or duplicate valid request, return HTTP 200 with the same fields: `status: received`, public event identity and the optional artist external URL. Do not return RSVP id, placement, existing-record existence, contact details or acceptance state. Actual placement goes to the stored guest address. A successful page says to check email for placement and await artist acceptance. Every paid handoff includes the no-place-confirmed/contact-before-paying warning, because the generic response cannot safely distinguish an existing waitlisted address.

These controls bound activity; they do not prove a guest is human, owns the submitted address, or paid externally. Bogus reservations remain an artist-removal and operational-monitoring risk.

### Notification delivery

Create `supabase/functions/artist-rsvp-notifications/index.ts`, `_shared/artistRsvpWorker.ts` and `_shared/artistRsvpEmail.ts`. Reuse the existing provider client, `matchesSecret`, escaped email layout, plain-text conversion and classified failure handling.

Notification kinds are main-list receipt, waitlist receipt, artist capacity full, artist new waitlist, acceptance, acceptance withdrawal and date/time update. Main-list and waitlist receipts state that signup is not verified payment or artist acceptance. Acceptance describes the artist's decision without calling it Paid. Withdrawal/date notices avoid refund promises.

Notify current active owning-artist owner accounts about capacity/full and new waitlist entries; designated managers can manage the same event in the portal. Do not derive recipients from public teacher credits, request bodies or an organizer's contact field. Recheck artist-recipient authority immediately before delivery.

Queue capacity full when a locked mutation changes availability from below the configured limit to at the limit. Use event state version in that notice's identity so a genuinely later fill can produce a new notice. Each new waitlisted RSVP gets its own guest receipt and artist notice.

Use a unique key derived from notification kind, event/RSVP identity, action/contact version and recipient. Reclaims reuse exactly the same provider idempotency key and message payload. Later intentional acceptance or contact corrections get new keys. Never create a fresh key merely because a send timed out.

Service-only due/claim/finish operations lease a row for five minutes, use a unique claim token and refuse completion by an obsolete lease holder. Claim at most 20 messages per invocation and pace provider sends at no more than one request per second. Retry classified transient/ambiguous failures after 15 minutes, at most five attempts, stopping before 23 hours after the first attempt. Surface exhausted or ambiguous delivery for manual attention; do not silently call it Sent.

Before dispatch, suppress obsolete positive acceptance/withdrawal/date instructions when a newer action has superseded their facts. Use current registration/contact versions to prevent stale acceptance to a corrected address. A removal withdrawal has its own stored recipient/facts and remains deliverable after the RSVP row disappears. Keep delivery state independent of saved signup/acceptance.

The worker accepts POST only, verifies `x-rsvp-scheduler-secret` against a separate `RSVP_SCHEDULER_SECRET`, and ignores the request body. Callers cannot select recipients or substitute templates. Log notification identity and safe failure category only.

Create `supabase/manual/artist-rsvp-scheduler.sql` using the existing explicit `activate=true` operator pattern. Give the RSVP worker its own Vault URL/secret names and once-per-minute cron job. Use a 60-second HTTP timeout for the paced batch. Schema migrations do not install an active job or send messages. Rollback unschedules the job but preserves notification records and keys.

Before release, verify sender identity, actual provider quotas, scheduler invocation, forged-header behavior and receipt/acceptance delivery. These external checks have not run. Do not publish a delivery SLA or claim provider capacity from the local code.

### Target files to create or modify

Paths below are implementation targets, not files changed during this design workflow.

| Files | Change |
| --- | --- |
| `supabase/migrations/20261114235900_artist_workshop_rsvp.sql` — create | Schema, constraints, narrow grants/RLS, authorized artist operations, atomic signup/counters, durable intents, worker leases, canonical change hooks, acknowledgement enforcement and safe deletion boundary. Recreate the current public projection preserving existing column order/grants; append artist/collection metadata and mask the ordinary external RSVP action for enabled events. Preserve existing composed event/geography/flyer helpers. |
| `supabase/config.toml` — modify | Explicit function configuration: public guest endpoint without JWT requirement; worker protected by its dedicated scheduler secret rather than a browser identity. |
| `supabase/functions/artist-rsvp-submit/index.ts`, `supabase/functions/_shared/artistRsvpSubmit.ts` — create | Small runtime adapter and independently testable request/validation boundary. |
| `supabase/functions/artist-rsvp-notifications/index.ts`, `supabase/functions/_shared/artistRsvpWorker.ts`, `supabase/functions/_shared/artistRsvpEmail.ts` — create | Worker adapter, claims/provider handling and escaped templates; no general notification framework. |
| `supabase/manual/artist-rsvp-scheduler.sql` — create | Explicit activation, configuration checks and non-destructive unscheduling. |
| `src/features/artist-rsvp/model.ts`, `src/features/artist-rsvp/api.ts`, `src/features/artist-rsvp/hooks.ts` — create | Feature types, validation/mapping, RPC/Edge calls and session-aware private query keys. Keep service calls server-side. Invalidate roster, summary and owning event queries after successful mutations. |
| `src/features/artist-rsvp/components/ArtistRsvpSettings.tsx` — create | Collection toggle, enforced Workshop state, optional main-list limit, manual closure and artist-link guidance. Reuse shared form controls and feedback patterns. |
| `src/features/artist-rsvp/pages/ArtistEventsPage.tsx`, `ArtistEventEditorPage.tsx`, `ArtistRsvpRosterPage.tsx`, `PublicArtistRsvpPage.tsx` — create in that pages directory | Owned draft/published list; one create/edit editor; private main-list/waitlist management; one public guest form and generic saved state. Reuse current form, flyer upload and share helpers. Preserve created drafts if later flyer attachment fails, as organizer creation already does. |
| `src/features/artist-rsvp/artist-rsvp.css` — create | Scoped additions only, using existing public/admin tokens. Desktop roster becomes readable stacked rows on narrow screens; no global theme replacement. |
| `src/features/events/components/EventResponsibilityChecklist.tsx`, `src/features/events/model/eventResponsibility.ts` — create | Shared three-item controlled fieldset, exact wording/version and acknowledgement value type. No client-trusted actor/time. |
| `src/features/events/components/EventForm/EventForm.tsx`, `src/features/events/components/EventForm/types.ts` — modify | Add an optional RSVP-field render slot and optional recurrence capability defaulting to current behavior. Artist editor replaces only the RSVP area and hides recurrence; other callers retain their existing fields and defaults. |
| `src/features/host/api/organizerAccessRepo.ts` — modify | Extend organizer create payload with acknowledgement for publication; change `publishOrganizerEvent` to require the acknowledgement argument. Draft-only CSV creation remains valid without it. |
| `src/pages/host/HostCreateEventPage.tsx`, `src/pages/host/HostEditEventPage.tsx`, `src/pages/BulkFlyerImportPage.tsx` — modify | Add shared checklist to organizer create/draft-publish and host bulk-publish. Pass acknowledgement through every publish caller. Preserve admin bulk mode, draft saves, unsaved-change protection and per-row retry behavior. |
| `src/features/workspaces/model.ts`, `src/features/workspaces/workspaceSections.ts`, `src/features/admin/components/shell/AdminSidebar.tsx`, `src/layouts/AdminLayout.tsx`, `src/app/App.tsx` — modify | Artist Events section, icon/labels, nested route labels and four authorized private routes; public RSVP route under MainLayout. Do not broaden the generic workspace guard or place contacts in workspace data. |
| `src/features/events/model/types.ts`, `src/features/events/model/convert.ts`, `src/features/events/api/eventsRepo.ts` — modify | Artist provenance and public collection metadata; preserve canonical date conversion and existing public fetches. Do not expose private contacts or acknowledgements in public projection. |
| `src/features/admin/model/eventsQuery.ts`, `src/features/admin/components/events/AdminEventsFilterDrawer.tsx`, `src/features/admin/components/events/AdminEventsTable.tsx` — modify | Complete the existing source-label/filter/icon mappings for `artist`. No provenance bypass or moderator behavior change. |
| `src/pages/EventDetailPage.tsx`, `src/features/events/components/event-modal/EventModal.tsx` — modify | Enabled artist actions, including modal primary and series-date paths, go to `/events/:id/rsvp`; use honest signup/acceptance wording. Other events retain external actions. |
| `src/features/artist-rsvp/model.test.ts`, `src/features/artist-rsvp/pages/ArtistEventEditorPage.test.tsx`, `ArtistRsvpRosterPage.test.tsx`, `PublicArtistRsvpPage.test.tsx` — create in matching directories | Consumer-visible validation, authoring, persisted/error states, privacy denial, stale edits, closed-but-editable roster, no-sign-in signup and capture-before-link assertions. |
| `supabase/functions/_shared/artistRsvpSubmit.test.ts`, `artistRsvpWorker.test.ts`, `artistRsvpEmail.test.ts` — create in that shared directory | Deno tests for bounded/malformed input, generic new/duplicate responses, secret/body isolation, provider failure/lease behavior, obsolete messages, idempotency and escaped factual email content. |
| `scripts/artist-rsvp-acceptance/verify.sql`, `scripts/artist-rsvp-acceptance/verify.mjs` — create | Real local database/API assertions with isolated fixtures and cleanup. Test grants/membership, atomic race allocation, counters, durable intents and acknowledgement bypass attempts. Never substitute the existing fake storage server for PostgreSQL or authorization proof. |
| Existing `organizerAccessRepo.test.ts`, `HostCreateEventPage.test.tsx`, `HostEditEventPage.test.tsx`, `BulkFlyerImportPage.test.tsx`, `EventDetailPage.test.tsx`, `EventModal.test.tsx`, `convert.test.ts`, `eventsRepo.test.ts`, `eventsQuery.test.ts`, `AdminSidebar.test.tsx`, `AdminLayout.test.tsx`, `EventForm.test.tsx` — modify at their existing matching paths | Update changed publication/API contracts and add narrow regression coverage for actual affected behavior. Do not repin source text, duplicate every fixture, or add tests of implementation wiring. |

Cleanly replace the organizer draft-publish SQL signature with the acknowledgement-bearing signature and remove the old overload. Update every known caller and contract test together. The new create payload remains optional only for private draft creation. Do not leave an acknowledgement-free publication shim.

### UI states and journeys

- **Artist authoring:** existing workspace shell; clear private-draft versus public status; required Workshop collection; pricing/link validation; incomplete checklist keeps Publish unavailable but Save draft available. Server rejection remains visible even if a stale client bypassed the disabled action.
- **Private roster:** distinct main-list/waitlist views, signup and confirmed role counts, independent Contacted/Confirmed controls, delivery state and manual-promotion reminder. Confirm removal. On stale version, keep unsaved input and require refresh/review rather than overwriting another manager's changes.
- **Public form:** event and managing artist identity, current signup count/limit, explicit data-sharing notice, required name/email/role, Undecided initially selected. Do not display a payment link before successful persistence. Provide loading, invalid, closed, unavailable, throttled, submit-failed and saved/check-email states without exposing an existing signup.
- **Paid handoff:** saved-request message, acceptance-pending wording, check-email guidance and external-link action with no-place-confirmed/contact-before-paying warning. Never redirect automatically or show payment success.
- **Accessibility:** real labels/fieldsets, keyboard-operable controls, focus on first invalid field, announced mutation results, no color-only statuses, and no nested calendar/signup dialog. Mobile keeps counts, form errors, checklist text and roster actions readable without horizontal page scrolling.

### Verification plan and implementation order

No commands in this section run before explicit build authorization.

1. Finish the separate `eval.md` and rendered `mockup.html` review bundle next to `rd.md`; obtain the required eval/mockup approval. Reconcile this design with the aligned brief, then submit the decision-complete canonical execution plan for approval.
2. Implement schema/RPCs and service boundaries first, including acknowledgement enforcement and all server-side invariants. Prove the database paths against disposable local PostgreSQL/API fixtures before relying on UI tests.
3. Add the shared checklist and update organizer create/publish/bulk callers with the clean SQL/API cutover. Add artist workspace authoring, the public capture-first page and private roster.
4. Add the notification worker/templates and inactive operator scheduler script. Run focused checks once after integration, not build/test loops while independent slices remain in flight.
5. Run Vitest on the changed frontend/API suites; run `deno test` on the three new shared function suites. Database assertions must cover owner/manager success and editor/unrelated artist/organizer-only/platform-admin denial, direct table denial, 31 concurrent requests against limit 30, duplicate email, waitlist priority, racing promotions, lower-limit rejection, post-close editing, acknowledgement-free publication denial, and state-plus-notification atomicity.
6. Database verification must also cover confirmed-email correction, acceptance withdrawal/removal, date changes through both artist and existing admin updates, stale row conflicts, expired claims, old-token completion and stable provider keys. Test counter limits concurrently; do not infer atomicity from sequential requests.
7. Run `npm run build` once for the integrated change. Use the eval contract's regression commands rather than inventing extra repo-wide audits. Open the actual app in a browser at desktop and phone widths and exercise the public, artist and organizer checklist surfaces, including loading/error/empty/success states.
8. Deploy/configure workers and activate the scheduler only with explicit operational authorization. Prove the live ingress/header assumptions and one receipt/acceptance path before release. Do not send test messages to real guest lists.

The existing Docker daemon is unavailable. Do not rerun that failure as a confirmation step. The database acceptance runner must support a disposable local PostgreSQL/PostgREST setup rather than relying solely on `supabase start`; bootstrap only the required local auth/storage roles and baseline schema, then apply real migrations. Test fixtures use real database authorization and HTTP/JWT boundaries. If required local binaries or hosted ingress/provider configuration remain unavailable, report that missing proof and do not call the feature release-ready.

Rollback first closes new artist signups and unschedules only the dedicated worker. Preserve RSVPs, acknowledgement stamps and notification keys; do not drop populated tables or undo an organizer acknowledgement requirement to make an old client publish. Restore a compatible frontend or fix forward. Pending delivery remains visible until an authorized operator resumes or resolves it.

*Drafted with EGM*
