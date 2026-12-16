# How Salsa Segura checks and updates listings

Salsa Segura is a public event and entity directory built on information hosts and organizers share. This page explains what "approved" means here and what it does not mean.

## What can appear publicly

The public calendar and directory expose only approved or public-safe records. Event reads use the `public_events` projection, which includes only event rows with `status = 'approved'`. Pending, draft, rejected, cancelled, archived and private rows are not public event listings.

An approved listing means the event passed the site's publication workflow or was published through an authorized server-side writer. It does not independently prove that every detail will remain unchanged or that the host will provide every service named by a dancer.

## How events enter the public calendar

Guests and members can submit event details. A submission starts as a pending record and remains private until a moderator approves it or an authorized writer makes it public.

Eligible signed-in members can publish a suitable single event directly when the server's auto-publish rules permit it. The server checks the account, publication switch, confirmation state, event date, recurring status and publishing limit. Repeating events, past-dated events and events with certain listing links stay in review. Guest submissions also stay in review.

When a moderator approves a submission, the effective submission snapshot creates or approves an event. An authorized organizer or artist worker can also create or publish event data through its server-side workflow.

These paths differ:

- **Moderator approval**: a person reviews the submission before publication.
- **Member publication**: an eligible signed-in member publishes a suitable single event under server rules.
- **Organizer or artist publication**: an authorized member or team creates an event through its existing management workflow.

No submission or draft becomes public merely because a form was opened or a flyer was uploaded.

## What gets checked

The review available in the app is based on the information submitted or uploaded:

- event name, date, start and end details;
- city, borough or neighborhood;
- venue, organizer, artist, school or DJ links;
- event type and dance-style terms;
- price and practical facts when provided;
- whether the flyer or extracted details match the form.

Review does not create evidence that was not supplied. A missing price stays unknown rather than free, a missing level stays unlabelled rather than beginner-friendly, and a missing venue policy stays unknown.

Flyer extraction can be wrong. The submitter or reviewer must verify extracted text before publication. Suggested venue or lineup matches are candidates, not owner claims or confirmed relationships.

## Public listings and verification dates

A public event can have a database `updated_at` timestamp. That timestamp records a change in the event record. It does not mean that every detail was independently confirmed on that date.

Salsa Segura does not publish a separate "last checked" claim unless a real checked date is recorded in a source or review process. Do not interpret a changed timestamp as external verification.

Public entities may be claimed or added through separate reviewed workflows. A claim or missing-listing request grants no automatic owner or manager access. Approval creates the listing or relationship according to the request type; a separate role or claim workflow controls later editing access.

## Corrections and updates

Your correction helps keep the directory useful. Use the path that fits the record:

- **You posted an event:** use [Edit your event](dancers.md) from the confirmation or account tools. The authorized poster or named editor may correct it.
- **You manage an organizer or artist event:** use the existing Host or artist workspace. Venue ownership does not grant control of another promoter's event.
- **A public listing has the wrong name or city:** use the listing's claim or correction workflow, or [contact Salsa Segura](https://www.salsasegura.com/contact).
- **A missing school, venue, artist or DJ is not in the directory:** check the [directory](https://www.salsasegura.com/discover), then use [Request a listing](https://www.salsasegura.com/request-listing) if signed in.
- **An event is cancelled or changed:** open the event and confirm the current details with the host. If you have an account role that controls the event, update it through the existing editor.

Correction requests are reviewed. A request is not a promise that a change will be approved, and a request does not grant editing access.

## Moderation and takedowns

Moderators can reject submissions, approve eligible submissions and take down or archive public events that break the site's rules. A takedown hides the event from public reads. The poster cannot republish a takedown by editing the event.

Submitting the same event more than once does not create a second public event. The workflow preserves a submission or publication identity and should return or reconcile the existing event where supported.

## What this method cannot promise

An approved listing is not a reservation, ticket, proof of admission or live confirmation. It does not guarantee:

- that a price has not changed;
- that a room is open;
- that the advertised lesson is included in admission;
- that a level is beginner-friendly;
- that a walk-in is available;
- that an external ticket or RSVP link is current;
- that a venue policy or staff response matches another venue.

Confirm date, time, address, entry and host instructions before travelling. When a detail is missing or contradictory, ask the host or consult the listing's official contact link.

## Browse public information

Everyone is welcome to browse public listings. Open the [Salsa Segura event calendar](https://www.salsasegura.com/calendar), public [venue directory](https://www.salsasegura.com/venues), or [contact page](https://www.salsasegura.com/contact) for an existing correction. No contact or personal data is required to browse public listings.
