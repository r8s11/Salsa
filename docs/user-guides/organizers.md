# Organizers

Use this guide to create and manage events for an organizer, review submissions, and work in the Host desk. Last checked locally November 9, 2026. Release requires the listed migrations before rollout.

## Get organizer access

1. Create your personal Salsa Segura account and finish any requested profile setup. [Account instructions](dancers.md#create-an-account-or-sign-in).
2. [Contact Salsa Segura](https://www.salsasegura.com/contact) to request access to the organizer you represent. Include its name, city, public website, your account email, and your relationship to it.
3. After access is granted, open the [Host desk](https://www.salsasegura.com/host).
4. Check **Your organizers** and your role. If you represent several organizers, make sure you select the correct one before creating or importing events.

Claiming a school, venue, DJ, or artist does not grant organizer membership. Someone can have listing-workspace access without being able to create organizer events.

### What each organizer role can do

| Role on an active organizer | Event and organizer capabilities |
| --- | --- |
| Owner or Manager | Create and edit that organizer's events, use imports, and edit its organization details. |
| Editor | View organizer information and available event listings; the event/organization editing screens are read-only. |
| No active membership | You can use public submission when open, but cannot create or edit events for that organizer. |

A role label alone is not enough: access must belong to the organizer attached to the event. Contact Salsa Segura for organizer membership changes. The listing-team instructions for schools, venues, artists, and DJs do not manage organizer membership.

## Choose the right event workflow

| Your task | Use | What happens |
| --- | --- | --- |
| Suggest an event | [Submit an event](https://www.salsasegura.com/submit) | Signed in with a confirmed email, a single event goes live straight away as a member submission (up to 3 in 24 hours). Guest, repeating, and over-limit submissions wait for review. |
| Create an event for an organizer you actively own or manage | [Create event](https://www.salsasegura.com/host/events/new) | You choose Save Draft or Publish Event. |
| Add a batch from a spreadsheet | [Import CSV](https://www.salsasegura.com/host/events/import) | Valid selected rows create drafts. |
| Add a batch from flyers | [Import Flyers](https://www.salsasegura.com/host/events/import-flyers) | Review and confirm each flyer, then save drafts or publish. |

The public submission form can say **Submit for review** for an organizer account. An event that goes live from that form is a member submission: it is not attached to your organizer and does not appear among your organizer's events. Use **Publish Event** in the organizer creation screen for events your organizer owns.

Artists managing events owned by their own listing use [Artist workspace → Events](artists.md#create-and-publish-an-artist-event), not organizer membership. Organizer attendance/check-in and artist website-managed RSVPs remain separate.

## Create an event

### From your first poster to a draft

1. Pick a legible JPEG, PNG, or WebP, up to 5 MB per file. Have the actual event date, local start time, and full venue address handy. Verify anything the poster leaves out with the host.
2. From [My Events](https://www.salsasegura.com/host/events), choose **Create event** for one listing, even if it has several poster images. For several distinct events with one poster each, use [Import Flyers](#import-flyers).
3. Check **Creating event for**. If you manage more than one organizer, select the one hosting this event.
4. Enter the title, city, date, start time, venue name and street address. Double-check the day, time, and venue against the poster, including the borough or neighborhood where applicable.
5. Choose the event types and dance styles. The first event type controls the calendar color. Add accurate prices and the actual ticket or RSVP link. Use weekly recurrence only if the event repeats weekly.
6. Add the poster under **Event flyers**. Put the main image first if you add more than one. If a file is rejected, use the message to correct the format or size and select it again; you can save without a flyer.
7. Select **Save Draft**. Check the saved event in **My Events**: a **Draft** is private. When you're ready to go live, follow [Publish a saved draft](#publish-a-saved-draft) and check the public listing.

If the event saves but the flyer fails, open the saved event, select **Edit Event**, add the corrected file, and select **Save Changes**. Do not create a second event to retry the flyer.

### Before you publish

Artist and organizer publication use the same three individually checked acknowledgements:

- “I am responsible for admission decisions and any externally handled payments for this event.”
- “I understand that Salsa Segura signup counts do not verify payment or acceptance and do not include unknown external sales.”
- “For website-managed RSVPs, I understand that confirming or withdrawing acceptance and changing the date/time sends guest notices. I will keep records and event details current.”

All start unchecked. Check each before publishing a new event or saved draft. You can save a private draft without checking them. In flyer import, the acknowledgement applies to the publish batch, while each flyer still requires its own review. Successful rows remain saved when you retry failed rows.

These checks do not turn organizer attendees into artist RSVPs, verify external payments or replace event terms. Existing published-event edits do not invent a new publication acknowledgement. If an older browser cannot publish after the API update, refresh the page and complete the current checklist.

The checklist requires the corresponding server update before release. If publication fails from an older browser, refresh and complete the current checks; contact Salsa Segura if it still fails.

### Publish a saved draft

Saving or importing a draft does not publish it, and **Save Changes** never publishes. When a draft is ready:

1. Open [My Events](https://www.salsasegura.com/host/events) and open the draft.
2. Select **Edit Event**.
3. If you changed anything, select **Save Changes** first. Publishing is blocked while the form has unsaved changes.
4. Complete all three **Before you publish** acknowledgements, then select **Publish Event**.
5. Check that the event is **Approved** in [My Events](https://www.salsasegura.com/host/events). On the event detail page, use **View public event** to check that the listing opens and shows the right poster, date, time, and venue.

**Publish Event** appears only on drafts, and only for active Owners or Managers of the event's organizer. If the app cannot confirm publication, open the existing event from **My Events** and check its status and public link. If it is still a draft, resolve the error and retry on that draft. Do not create a duplicate.

## Find and edit your events

1. Open [My Events](https://www.salsasegura.com/host/events).
2. Search by event and use the organizer selector or status filters as needed.
3. Select **Manage Event** when available. Events you cannot manage may instead offer **View Event**.
4. On the event page, select **Edit Event**.
5. Correct the details, then select **Save Changes**.
6. Check the saved event and, if it is published, its public page.

Only active Owner or Manager members of that event's organizer can edit it. A listing-owner role on its venue does not satisfy this requirement. The Host event editor does not transfer an event to another organizer. The only status change it offers is **Publish Event** on a draft.

### Read event and submission states

| State | Meaning |
| --- | --- |
| Draft | Saved, but not public. |
| Pending | Waiting for review. |
| Approved | Published and available through the public event listing. |
| Rejected | Not approved; follow any review information and revise where offered. |
| Cancelled or archived | Not an ordinary active public event. Ask Salsa Segura about changes not offered in your workspace. |

For your public-form submissions, check **My submissions** on [your profile](https://www.salsasegura.com/profile). Pending or rejected entries can offer **Edit**; some Host detail pages offer **Edit event** or **Revise event** instead. Follow that action rather than creating a new copy.

## Import a spreadsheet

Owner or Manager access to an active organizer is required.

1. Open [Import CSV](https://www.salsasegura.com/host/events/import).
2. Select **Import to:** if shown, before uploading the file.
3. Select **Download CSV Template**, then fill it with one event per row.
4. Keep the required columns: `title`, `event_type`, `event_date`, and `city`.
5. Use dates like `2026-11-20` and 24-hour times like `20:00`. Separate multiple values with semicolons where the template calls for them. Set `recurrence` to `weekly` only for a weekly event.
6. Upload a CSV containing no more than 100 event rows.
7. Review valid rows, warnings, and errors. Use **Download error rows as CSV** to correct invalid data outside the app and upload the corrected file.
8. Inspect possible duplicates. They are excluded unless you explicitly choose **Import anyway**; use that only after confirming the event is genuinely different.
9. Select **Import Valid Events** and review **Import Complete**, including created and failed counts.
10. Check My Events. Imported events are drafts, not published listings; publish each one when it is ready (see [Publish a saved draft](#publish-a-saved-draft)).

If only some rows fail, keep a record of the successful ones before retrying. Do not blindly re-import the original batch.

## Import flyers

1. Open [Import Flyers](https://www.salsasegura.com/host/events/import-flyers), choose the organizer, and select **Choose flyer images**. Add one JPEG, PNG, or WebP up to 5 MB per event.
2. Open each flyer after analysis. Verify the exact date, local start time, city, venue name, and full address against the poster. Review price, recurrence, contact details, and any suggested listing matches. Correct anything wrong or missing.
3. If a file is rejected, correct its format or size and add it again. If analysis fails, choose **Retry analysis** or **Continue manually** when offered.
4. Select **Confirm details against flyer** for each reviewed flyer. Confirm it again after changing any details. Choose **Skip this flyer** for anything you do not want to save.
5. Check the count and choose **Save 1 as draft** or **Save N as drafts**, depending on how many you confirmed. To publish directly instead, complete [the publication acknowledgements](#before-you-publish) and choose **Publish 1 event** or **Publish N events**.
6. Check **Save results**. Use **Open draft** to check a private draft or **View event** to verify a published listing.

If a batch has mixed results, leave **Draft saved** and **Published** rows alone. For **Save failed**, choose **Review**, correct the problem, and select **Retry save** on that row. For **Not confirmed**, choose **Check events list** first. Only select **Not in the list: save again** if the event is absent. Then review any remaining posters the batch did not send.

## Maintain organizer details

1. Open [Organization](https://www.salsasegura.com/host/organization).
2. Select the organizer when you have more than one.
3. With Owner or Manager access, select its edit action.
4. Update **Organization name**, **About**, **Organization type**, **Primary city**, **Website**, **Instagram handle**, and **Logo URL** as needed.
5. Select **Save Changes** and check the result.

Use this screen for the organizer's public/business information, not the personal email used to sign in. The current page is not a team-invitation interface.

## Attendees and the door

Welcoming guests is easier when the roster is current. These tools apply to event records you are authorized to manage. They do not automatically import customers from the external ticket/RSVP link.

### Add to the roster

1. Open the event in Host and select **Attendees**.
2. Under **Add Attendee**, enter the required name and any optional email, category, notes, and party size. Party size is 1–20.
3. Select **Add Attendee** and confirm the entry appears.
4. Check both the entry count and total headcount; one entry can represent a party.

To correct an entry, select **Edit** on its row, change the name, email, category, party size, or notes, then select **Save changes**. You return to the roster, and the entry keeps its check-in history. **Cancel** returns without saving. Do not remove and re-add someone to fix a detail.

Use **Remove** only when the attendance record should be deleted, and read the confirmation.

Keep attendee details private and do not put payment details or sensitive personal information in Notes.

### Check people in

1. From the event page, open **Check-in**.
2. Search the roster by name or email.
3. Check the attendee and party information, then select **Check In** on the correct row.
4. Confirm that **Checked in** appears and the counts update. The page counts roster entries and party headcount separately.

Checking in records arrival; it does not collect money or verify an external ticket.

If you check in the wrong person, select **Undo check-in** on that row. The mistake moves to **Recent Reversals**, where it stays as history. If that person does arrive later, select **Re-check-in** there, or **Check In** on their row. One attendee can have only one active check-in at a time.

### Take free registrations

For an approved event with a future date you can open a public registration form, and people can put themselves on the guest list without an account.

1. Open the event in Host and find **Free registration** under **Event Operations**.
2. Select **Open registration**. The public form is at `salsasegura.com/events/<event>/register`, and **View the public form** opens it.
3. Each confirmed registration appears on **Attendees** as a `registered` entry, so check-in works the same way for them.
4. Select **Close registration** when you want no new names. Existing entries stay.

What the organizer sees and what the attendee gets:

- The form asks for a name and email, plus any optional questions you add to the event.
- A person is registered once per email; a second attempt gets "already registered" instead of a duplicate roster entry.
- The attendee receives a confirmation email that also carries a cancellation link. Cancelling removes them from the roster only if they were never checked in; a checked-in attendee stays as history.
- Registration is free: no payment is collected, and the page is not a ticket or a payment record.

Keep the roster and these contact details private, and do not ask for sensitive personal information in your questions.

## Share, cancel, or remove an event

Sharing your event helps it reach dancers. For a published event, use its public link and sharing controls to send it to dancers. [The dancer guide](dancers.md#tickets-calendars-and-sharing) explains posters, links, and calendars.

For a cancellation or status change not offered in Host, contact Salsa Segura promptly with the event link and the cancellation details. **Cancel** beside a form normally leaves that form; it is not an event-cancellation action.

**Delete Event** is destructive. Its confirmation states that it permanently removes the event and attendee records. Do not use deletion as a substitute for recording a cancellation or keeping historical information.

## If you are blocked

If something is stopping you, these checks can help.

- **No Create event or Import action:** check your active organizer membership and role. A personal account, listing claim, or organizer label alone is not enough.
- **An event cannot be edited:** confirm it belongs to an organizer you actively own or manage.
- **A newly saved draft is not on the calendar:** drafts are not public. Open the draft, select **Edit Event**, then **Publish Event**.
- **The event saved but the flyer did not:** edit the saved event and retry the flyer, rather than re-creating the event.
- **A batch partly succeeded:** review the result before retrying; avoid duplicates.
- **A page or control fails:** send the link, exact message, and the organizer you represent to [Contact Salsa Segura](https://www.salsasegura.com/contact). Never send passwords or sign-in links.

[All guides](README.md) · [Your personal account](dancers.md) · [School workspaces](schools.md) · [Listing access and teams](listing-access.md)
