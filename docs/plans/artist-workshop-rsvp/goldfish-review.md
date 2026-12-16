# Artist workshop RSVP — Goldfish review

## Review status

The user explicitly authorized concept review. The intermediate synthesizer completed its own reading but could not launch reviewers or write an artifact because nested task/write tools were unavailable. Its observations are not independent Goldfish findings.

All seven independent lenses completed through direct parallel dispatch using `openai-codex/gpt-6.1-sol:auto`. Each report explicitly confirmed reading its persona, the full immutable concept brief, and its supplied standard. The intermediate synthesizer's lack of nested tools was bypassed through the documented direct-dispatch route; no lens was simulated or counted as clean after failure.

| Lens | Direct reviewer | Status |
| --- | --- | --- |
| Architecture, cost and operations | WorkshopDesign | Completed; persona, brief and supplied standard read |
| Existing code and permission seams | WorkshopCodebase | Completed; persona, brief and supplied standard read |
| Minimum complete solution and maintenance | WorkshopMinimal | Completed; persona, brief and supplied standard read |
| Guest and artist understanding | WorkshopComprehension | Completed; persona, brief and supplied standard read |
| Consumer-visible workflow readiness | WorkshopReadiness | Completed; persona, brief and supplied standard read |
| Scope and contract consistency | WorkshopStructure | Completed; persona, brief and supplied standard read |
| Contradiction elimination | WorkshopInventive | Completed; persona, brief and supplied standard read |

Seven lenses completed. No build, runtime acceptance, deployed-policy check, provider-quota check, or legal review formed part of this concept review.

## Provisional synthesizer observations

These observations came from the intermediate synthesizer, not an independent lens. Guest abuse and stale acceptance were subsequently corroborated by independent reviewers. The recurring-session question remains a parent-level product concern grounded in the modal's shared series-date external link, not a separate completed lens.

- Guest RSVPs can fill limited capacity without verified intent. Duplicate prevention alone does not stop fabricated signups.
- Editing or removing an already-confirmed attendee cannot recall a previously delivered acceptance email. The guest-facing consequence needs an explicit rule.
- A recurring event must make clear whether RSVP covers one dated workshop or an entire series. The existing modal reuses one external RSVP link across its displayed series dates.

## Consolidated independent findings

### Major — Guest abuse and authoritative capacity

Architecture lens: anonymous fabricated signups can occupy all main-list places and generate unsolicited guest/artist mail. Preserve guest access, but require bounded server-side submission and mail abuse controls plus artist recovery. Submissions and promotions need the same atomic server-enforced capacity rule; the displayed count is informational, not permission to claim a place.

### Major — Notification load is not bounded by attendee capacity

Architecture lens: overflow signups can keep creating new emails after the main list fills. Existing database/provider idempotency prevents duplicate attempts, not distinct-signup amplification. Check provider quotas before release, bound sending concurrency, retain recoverable pending messages, and never erase committed RSVPs because mail fails. Do not silently replace individually requested notifications with a digest.

### Major — Guest promises must match before submission

Comprehension and inventive lenses: the current modal uses “Get Tickets,” “Reserve,” and “free entry” wording for external links. Use one status-aware handoff contract across the detail page, primary modal actions, and recurring-date links. Main-list signup consumes a place in Salsa Segura's signup list but is not artist acceptance; payment changes neither placement nor acceptance automatically. Keep the chosen external link available with status/waitlist warnings.

### Major — Promotion needs a guest-facing next step

Comprehension and structural lenses: promotion and acceptance currently look like independent actions without a defined connection. A waitlisted attendee must obtain a main-list place before an acceptance email can be sent; both actions share capacity enforcement. Decide who tells a promoted but not-yet-accepted guest their next step. Manual artist contact can meet that need without a new campaign system.

### Major — Name the recipient of guest data

Comprehension lens: before submission, disclose the managing artist and that designated managers can view name, email and dance role. Public teaching credits must not imply that every credited teacher receives roster access.

### Major — Acceptance changes cannot recall sent email

Readiness lens: clearing Confirmed, removing a confirmed attendee, or changing their email can make an old acceptance misleading. Define whether acceptance is withdrawn, who tells the guest, and when a later confirmation sends mail again. Artist-managed communication remains a viable minimal policy; do not silently treat a checkbox as recalling an email.

### Major — Released places and lower limits need a policy

Readiness lens: a removal or higher limit can open places that new arrivals take before existing waitlisted guests. Lowering a limit could imply unexpected displacement. State vacancy priority and whether a below-current-count limit change is refused or preserves existing entries. Do not promise FIFO priority unless chosen.

### Major — Event date changes affect the accepted commitment

Readiness lens: the existing organizer update payload accepts date/time changes. Define whether artist rescheduling preserves RSVPs and Confirmed marks, and who tells guests. The synthesizer also raised whether one RSVP covers one dated workshop or a whole recurring series; that remains provisional until the codebase lens returns.

### Major — The cap cannot include unknown external registrations

Minimum-solution lens: Salsa Segura cannot enforce physical event capacity when external buyers may bypass this signup list. Name it a Salsa Segura main-list signup limit and make artist reconciliation explicit. Keep the chosen manual/external workflow; do not add checkout synchronization, automatic expiry, or a Paid flag.

### Major — Reuse UI and mail patterns, not organizer authority

Minimum-solution lens: the historical attendance schema grants organizer/admin access and requires an authenticated creator. It is not the requested guest/artist-private boundary. Reuse `EventForm` and shared email layout/delivery patterns, not organizer memberships or broad attendance permissions. No universal registration or notification framework is needed.

### Major — Keep a durable decision record

Structural lens: final brief should distinguish user decisions, reviewer proposals, and implementation approval. Record each deliberate trade-off without inventing user rationale or external issue references. Earlier no-cap/no-waitlist choices are explicitly superseded, not remaining contradictions.



## Evidence boundary

No product code, database state, or working-tree files changed. All seven review reports have been received and reconciled. Findings establish repository and concept risks, not deployed incidents. After the review, the user required guest email notices for acceptance withdrawals/date changes and a creation-time checklist for organizers and artists; these additions are recorded in the revised brief but were not separately reviewed by all seven lenses.

## Additional codebase findings

### Major — Generic workspace guards also exceed promised privacy

The codebase lens checked repository definitions: `entity_workspace_require()` exempts platform admins, and the current generic workspace payload admits editors. New private RSVP reads, edits and mail-trigger requests must require actual owning-artist owner/manager membership on the server. Do not put private RSVP contacts inside a generic editor/admin-readable workspace payload. Existing unrelated workspace/admin event permissions remain unchanged.

### Major — A committed change must leave a durable notification intent

The codebase lens found that the existing mail handler only records an attempt when invoked. If the browser saves acceptance and closes before requesting mail, no failed attempt necessarily exists. Every committed notification-triggering change must leave inspectable delivery work; recover pending delivery without another guest submit or another acceptance change. Reuse claims and provider idempotency, and correlate record/type/attempt/provider IDs without logging names or email addresses.


## User disposition after review

- Guest-facing stale-acceptance risk: the website must email guests after RSVP when acceptance is withdrawn or the event date changes.
- Author awareness: both organizer and artist creation flows include responsibility acknowledgements before publishing; private draft saving remains available.
- The user aligned on the final concept and capacity/date defaults. This does not authorize implementation or approve legal terms.

## Concept alignment

The user selected “Yes, concept aligned” on 2026-11-14 after the revised brief incorporated review findings and later notification/checklist requirements. Aligned capacity/date defaults appear in `concepts_brief.md`. No implementation, deployed behavior or legal terms were approved by this alignment.
