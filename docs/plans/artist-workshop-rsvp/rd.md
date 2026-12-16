# Artist events and workshop RSVPs

## Original request

> Okay, so plan for this is going to be in the admin portal for the artists themselves. They can promote and  create workshops. They can create events and  workshop events. In this event, people will be able to RSVP, and then we have two groups: as 1)leaders and 2)followers or they can stay undecided. Those will help out with keeping a good balance for the workshop. In the future, the dancers will have the ability to buy tickets on site, but for right now, in order to RSVP, if the workshop is not free, the user, the visitor, will have to enter their  information first, then will be provided the artist sign-up page/link to pay for it.

## User decisions

- Guests may RSVP without an account.
- Required fields: name, email, dance role. Roles are Leader, Follower, Undecided. No phone field.
- Artists may optionally set attendee limits. Main-list RSVPs consume capacity before confirmation; overflow signups are waitlisted. This supersedes the earlier no-cap/no-waitlist choice.
- Artist owners and managers may see attendee details and make manual marks. Attendee information is not public or shared with other artists or organizer-only accounts.
- Artists may publish directly, as existing organizer tools do.
- Ordinary artist events optionally collect RSVPs. Workshop events require collection. The user's wording: “Buff will be able to collect our SVPs, but it's more of an optional thing. In regular events, it's more kind of informative, but it is necessary as part of the system for the artist event, for the workshop event.” Interpret “Buff” as “Both.”
- Manual roster marks are Contacted and Confirmed. Checking Confirmed triggers the website's attendee confirmation email. Acceptance is at the artist's discretion, whether payment was made, waived, or handled another way; Confirmed is not a Paid status.
- No native ticket checkout in this release.
- The artist closes new RSVPs while retaining an editable existing list. The user clarified closure handling: “This should be able to edit the RSVP list.” Do not automatically delete or confirm unpaid entries.
- Send an initial RSVP receipt explaining that the artist may have their own payment-confirmation method, then an artist-triggered confirmation email when accepted. Both explain Salsa Segura's role and the artist's responsibility for admission and externally handled payments.
- Notify the artist when capacity fills and later people enter the waitlist. Send waitlisted guests a capacity-full email. Show the current signup count before submission, labeled as signups rather than confirmed attendees. Only artists and their designated managers see private attendee details; editor-role access is not granted.

## Observable requirements

1. Active artist owners/managers create, edit, save draft, publish, and promote their own events from their existing artist workspace. They do not need an organizer membership or a platform role change. Drafts are private; published events appear in calendar and artist profile.
2. Workshop detection matches any selected category, not only the first. Workshop RSVP collection cannot be switched off. Ordinary events default to RSVP off and can enable it.
3. Enabled RSVP requires explicit Free or Paid pricing. Paid RSVP requires a valid artist HTTP(S) registration/payment URL. Free RSVP needs no payment URL.
4. Visitors opening an enabled event from the detail page or calendar modal receive the same name/email/role form without sign-in. Undecided is the initial role; it is a real stored choice, not an error.
5. Store the registration successfully before showing payment handoff. Paid success says “RSVP saved. Complete payment on the artist’s site.” and offers “Continue to artist payment.” Free success says “RSVP saved.” No automatic redirect or claim that a ticket/payment is confirmed.
6. Roster lists name, email, role, signup time, Contacted and Confirmed. Owners/managers can edit attendee information and marks after RSVP closes. Changing an unconfirmed attendee to Confirmed triggers a confirmation email reporting the artist's acceptance, not verified payment.
7. Show raw RSVPs separately from artist-confirmed Leader/Follower/Undecided counts. An unverified signup must not appear as paid/confirmed attendance. Keep existing unpaid entries editable when new RSVP submissions close.
8. Retries and concurrent submissions for the same event and normalized email create at most one registration and never overwrite existing contact/role/artist marks without proof of ownership. Public responses do not disclose whether that email already registered.
9. Reject registrations for drafts, cancelled/archived events, past starts, inactive artists, or disabled RSVP. Enforce permissions and validation server-side; no public contact enumeration or client-only authorization.
10. Preserve existing organizer attendance/check-in workflows, ordinary external RSVP links, public submission moderation, event taxonomy/geography/time handling, flyer tools, share links, and public artist profiles.
11. Use current admin light/dark tokens and public Ritmo Vivo tokens. Supply accessible responsive states: normal, pending, empty, error, success, mobile. Never use color alone for role/status.
12. Support an optional Salsa Segura main-list signup limit, not a guarantee about externally sold tickets or physical event capacity. With limit 30 and 30 main-list RSVPs, even if unconfirmed, person 31 enters the waitlist. Display signup count and limit before submission, separately from confirmed attendance. Enforce placement and promotion atomically on the server.
13. Send an RSVP receipt after persistence and a separate confirmation email when the artist accepts the attendee. Include responsibility information about admission and external payments. Record required notification work with the committed action, recover failed or interrupted delivery, avoid duplicate mail, and expose delivery status without losing the RSVP or acceptance.
14. Notify the artist when capacity fills and overflow signups join the waitlist. Notify the guest that capacity is full and their signup is waitlisted. Salsa Segura assists and recommends while artists own admission and external-payment decisions. Recommend contacting the artist before paying, keep the external link available with a no-place-confirmed warning, and let artists/designated managers manually promote waitlisted entries only when a place is available. Private roster access remains artist/designated-manager-only.
15. Before submission, name the managing artist and disclose that the artist and designated managers receive the entered name, email and role. Enforce that same membership rule on private reads, edits and acceptance-email requests; do not inherit broader generic-workspace or attendance permissions.
16. Bound anonymous registration abuse and email sending without requiring an account. Artist removal must allow recovery from bogus entries. Preserve saved state during provider throttling; provider limits and launch delivery readiness require verification.
17. Send post-RSVP email notices to affected guests when artist acceptance is withdrawn and to existing main-list/waitlisted guests when the workshop date/time changes. Record delivery work with the change; do not imply payment verification or automatic refunds.
18. Add a creation-time responsibility checklist for both organizer and artist authors. Require acknowledgements before publishing, allow incomplete private drafts, and record the author and acknowledged wording version. Cover admission/external-payment responsibility, signup-count limits, and guest notices triggered by confirmation, withdrawal and date changes. This does not expand organizer access to artist-private rosters.

## Aligned scope decisions

- “Promote” means reuse existing published event links, poster sharing and artist-profile discovery, not paid boosts or a marketing campaign builder.
- The owning artist is a single explicit instructor listing per event. Other linked teachers are public credits, not automatic roster owners.
- Contacted and Confirmed are stored separately. Withdrawing acceptance triggers a guest notice; rescheduling triggers event-update notices after RSVP. An edit cannot recall delivered email. Rescheduling preserves records and existing acceptance unless explicitly withdrawn.
- The artist manually closes new RSVPs. No scheduled automatic cutoff, automatic removal, or automatic confirmation. Artist edits cover attendee details, role, and marks; removing an entry requires confirmation.
- Registration is one person per email per event. No guest self-edit/cancellation or email-address verification service is proposed. Send the required initial RSVP receipt and artist-triggered acceptance email; these are not proof of email ownership.
- Platform admins retain existing event-moderation access, but new roster RPCs require actual artist owner/manager membership. Database operators/service credentials remain privileged; “private” is an application authorization promise, not protection against database administrators.
- A paid artist's external link is a post-registration handoff, not a secret/paywall. The app does not promise that the external provider will complete checkout or that payment changes will sync back.
- Existing waitlisted guests take precedence over newcomers for released places; refuse a signup-limit reduction below the current main-list count. Promotion alone requires artist communication and does not send acceptance until Confirmed. One RSVP covers one explicitly dated event, not every recurring session.

## Responsibility notice boundary

Describe the product's actual role: Salsa Segura records RSVPs and delivers website messages; the artist decides acceptance and manages externally handled payment arrangements. Do not claim a disclaimer transfers every legal responsibility or guarantees refunds. Final legal terms require qualified review.

## Latest authoring requirement

The user requested: “Also make those things something to have be organizer, artist, checked off as they are creating the event, being aware of things like that.” Apply the operational-awareness checklist to both creation surfaces. Do not describe those acknowledgements as a complete legal transfer of responsibility.

## Alignment record

On 2026-11-14, the user selected “Yes, concept aligned” after reviewing the revised brief and listed defaults. This is concept alignment, not approval to build or approval of legal wording. Eval and mockup review remain pending.
