# Artist events and workshop RSVPs

* **Author:** R8S
* **Date:** 2026-11-14
* **Status:** Concept aligned by the user on 2026-11-14 after seven-lens review and subsequent clarifications. No implementation or legal approval.

## Overview

Artists create and publish events from their existing artist workspace. Workshops collect guest RSVPs with name, email, and Leader, Follower, or Undecided; ordinary events may optionally collect the same information. For paid workshops, the site saves the RSVP before showing the artist's external signup/payment link.

Artist owners and assigned managers privately view signups, edit the RSVP list, and mark Contacted and Confirmed. Checking an attendee as Confirmed triggers a website confirmation email. The artist decides how to verify or accept a registration, including whether payment is required or waived; Salsa Segura does not make that decision or verify external payment.

Artists may optionally set an attendee limit. Main-list RSVPs consume the limit before artist confirmation; overflow signups enter a waitlist. The signup screen shows the current main-list signup count, explicitly not the confirmed-attendance count. Artists receive capacity and waitlist notifications, and the waitlisted guest receives an email saying capacity is full. Guests otherwise receive the initial RSVP receipt and the later artist-triggered confirmation, with responsibility information about admission and external payment.

Organizers and artists receive a creation-time responsibility checklist. Before publishing, authors acknowledge the admission/external-payment boundary, the meaning of signup counts, and the guest notices triggered by their actions. Drafts can still be saved without completing the checklist; checking it is not a claim that every legal responsibility transfers away from Salsa Segura.

## Analysis

### One signup list, not a second ticketing system

The main-list limit counts Salsa Segura signups, including people not yet accepted by the artist. Overflow signups enter the waitlist. The public tally must say “signed up,” not paid or confirmed attendance. The artist must reconcile any separate external registration list; Salsa Segura cannot count people who bought elsewhere without signing up here.

The strongest counterargument is that dancers may still read a full list as a sold-out event. Keep the signup limit distinct from physical event capacity, and put the artist's actual admission decision beside every payment handoff. The smallest complete solution keeps external payment manual rather than introducing payment synchronization.

### Placement, acceptance and payment stay separate

A main-list RSVP occupies signup capacity but does not mean the artist accepted the attendee. A waitlisted guest has no main-list place. Only the artist or designated manager can mark Confirmed, triggering an acceptance email; the artist can accept someone who paid, received a waiver, or made another arrangement.

Apply the same explanation before submission, after saving, and in email. Existing “Get Tickets,” “Reserve,” and “free entry” labels in the public modal must not silently carry into this flow. Waitlisted guests keep the artist's link after submitting, with the guidance: “You are on the waitlist; your place is not confirmed. Contact the artist before paying.” Shared external links can bypass that guidance; no notice guarantees control over external payment.

An attendee must obtain a main-list place before being confirmed. Promotion and confirmation must use the same server-enforced capacity rule, including simultaneous last-place requests. The displayed tally is informational, not a guarantee that a place will remain available until submission.

### Private means actual artist-team membership

Only the managing artist's owners and designated managers see names, emails, roles and manual marks. Other credited teachers, editor-role users, organizer-only members, and platform-admin screens do not receive this roster by default. Database operators and service credentials remain privileged; this is an application access rule.

Existing generic workspace and attendance guards grant broader editor/admin/organizer access. Hiding navigation does not fix that mismatch. Require actual artist-team membership for roster reads, edits and acceptance-email requests. Before signup, name the managing artist and disclose designated-manager access to the collected details.

### Guest access and notifications need bounded failure handling

Guest signup is deliberate, but unverified email addresses can fill places or generate unwanted mail. Duplicate prevention does not stop distinct fabricated addresses. Preserve no-account signup while adding server-side abuse controls, limits on message sending, and artist tools to remove bogus entries and recover places.

Capacity does not bound waitlist or email volume. Check mail-provider limits before launch. Every saved action that must trigger mail must leave durable delivery work, including when the browser closes immediately afterward. Retries must not duplicate messages, and failed delivery must not erase the RSVP or silently undo acceptance. Expose queued/failed/sent delivery separately and avoid logging guest contact details.

The strongest counterargument is the feature's likely small initial traffic. The minimum safeguard is bounded registration and recoverable transactional delivery, not a generic notification platform or new bulk messaging system.

### Changes after RSVP trigger guest email notices

The user confirmed that guests must receive an email notice after RSVP when acceptance is withdrawn or the workshop date changes. Notify the affected guest about an acceptance withdrawal; notify all existing main-list and waitlisted guests about a workshop date/time change. Keep the notice distinct from payment verification or a refund promise.

An edit cannot recall the old message, so the new notice must clearly say what changed. Persist the required notice with the saved change and expose delivery failure without silently losing the event/roster update. Rescheduling preserves RSVP records and existing acceptance marks unless the artist explicitly withdraws acceptance; the notice states the new date and directs questions to the artist.

### Capacity and dates need explicit, small rules

Preserve existing entries and refuse limits below the current main-list count. Send newcomers to the waitlist while an existing waitlist awaits artist action, so released places do not bypass the people already waiting. Artists choose whom to promote when a place exists; no FIFO or dance-role ratio is promised.

Moving a guest onto the main list does not itself imply acceptance. The portal tells the artist to contact that guest with next steps, while the separate Confirmed action sends the website acceptance. No extra automatic promotion campaign is included.

One RSVP covers one explicitly dated event, not every recurring date. An artist runs another workshop date as another dated listing; existing unrelated organizer recurrence remains unchanged. Date changes after signup require the guest-notice policy above.

### Reuse current parts without importing their permissions

Reuse `EventForm` for authoring, the existing public event/share surfaces for promotion, and shared transactional email layout/failure helpers. Keep artist ownership distinct from public instructor credits. Do not create organizer memberships merely to reuse organizer APIs, and do not clone the entire organizer stack.

Current sources checked: `src/features/workspaces/model.ts`, `workspaceSections.ts`, `src/features/host/api/organizerAccessRepo.ts`, `attendanceRepo.ts`, `src/pages/EventDetailPage.tsx`, `src/features/events/components/event-modal/EventModal.tsx`, and `supabase/functions/_shared/emailLayout.ts`. The historical attendance migration establishes a repository baseline, not deployed database state.

The smallest shared email pattern already claims delivery before sending, uses provider idempotency, and records failure separately from the committed business action. New RSVP delivery must also record intent with the state change so a missing browser follow-up cannot lose a required message.

### Review evidence

All seven direct reviewers completed and explicitly reported reading their persona, the full review target, and their supplied standard. The nested synthesizer could not launch children, so the parent used the documented direct parallel route. See `goldfish-review.md` for actual statuses, objections and evidence boundaries. The user's later automatic-update-notice and author-checklist requirements were incorporated after that review; those additions have not had a separate seven-lens review.

### Authors acknowledge responsibilities before publication

The user asked for organizers and artists to check off these responsibilities while creating an event. Include clear, individually labeled acknowledgements beside the publishing action:

- I manage admission decisions and externally handled payment arrangements for this event.
- I understand that Salsa Segura signup counts do not include unknown external sales and do not prove payment or confirmed attendance.
- I understand that my confirmation, acceptance-withdrawal and event-date changes trigger guest email notices, and I will keep event and RSVP information current.

Require acknowledgement before direct publication, not before saving a private draft. Record the author and acknowledged version with the event. This is operational awareness, not a blanket liability waiver. Applying the checklist to organizer creation does not grant organizer-only accounts access to artist-private rosters.

## Goals vs. Non-Goals

* **In-Scope Goals:** Artist event creation and publication; optional ordinary-event RSVP; required workshop RSVP; guest name/email/role capture; optional artist-set signup limits and overflow waitlist; public signup tally; private raw and artist-confirmed role counts; private Contacted/Confirmed marks; editable rosters after signup closure; external payment handoff; RSVP/waitlist receipts and artist-triggered acceptance; capacity notices; guest emails for acceptance withdrawals and date changes; admission/payment responsibility information; organizer and artist creation-time responsibility acknowledgements.
* **Out-of-Scope Non-Goals:** On-site ticket sales, payment-provider synchronization, enforced role ratios, or a new bulk messaging system.

## Alternatives Weighed

- Guest signup instead of mandatory accounts: explicitly chosen by the user. It lowers signup friction but leaves identity and intent unverified; abuse controls must not silently become an account requirement.
- Optional signup limits and overflow waitlists instead of counts alone: the user's later request supersedes the initial no-cap/no-waitlist choice. It provides queue handling, not proof of payment or control over an external registration list.
- Direct artist publication instead of moderation: explicitly chosen to follow organizer tools. Keep artist ownership checks; do not grant broader organizer/platform rights.
- Artist owners and designated managers instead of owner-only access: explicitly chosen. The artist can delegate operations without exposing contacts to every credited teacher or editor.
- Artist acceptance instead of a Paid flag: explicitly chosen because the artist may verify, waive, or arrange payment independently. The website reports the artist's decision, not verified payment.
- Keep the external link for waitlisted guests with guidance instead of pretending to block external payment: included in the reviewed hypothesis. The trade-off is that a guest can still pay without a place; the artist handles reconciliation.

## Key Decisions & Staging for Next Steps

1. Preserve the selected capture-first guest flow, raw-signup capacity, overflow waitlist, public tally, artist/designated-manager-only roster, two-stage receipt/acceptance messaging, and external payment responsibility boundary.
2. Incorporate the review's implementation safeguards: atomic capacity allocation, server-side membership enforcement, pre-submit data-sharing disclosure, bounded guest/email abuse controls, durable notification intent, idempotent retries and visible delivery state.
3. The user aligned on existing-waitlist priority, refusing lower-than-current signup limits, manual promotion communication, one-dated-event scope, preserved RSVP/acceptance marks on rescheduling, and the pre-publication checklist. Guest withdrawal/date-change notices are explicit requirements.
4. The next specification stage must produce a decision-complete execution plan and an eval/mockup review bundle. Concept alignment and completed reviews do not authorize implementation.
5. Final responsibility wording needs qualified legal review. Do not claim a notice transfers every legal responsibility or guarantees a refund.

## Readiness record

The user selected “Review with Goldfishes” after reading the revised hypothesis. The review includes manual signup closure, manual waitlist promotion when capacity is available, and post-signup external-link guidance for waitlisted guests. Readiness authorizes independent concept review, not implementation or a claim of legal approval.

The user subsequently selected “Yes, concept aligned” on the final revised brief, including the organizer/artist checklist and post-RSVP update notices. This completes concept alignment only. The execution plan and eval/mockup build contract still require their own review gates.
