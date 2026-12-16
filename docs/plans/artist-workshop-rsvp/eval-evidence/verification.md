# Local browser evidence

Automated case results are recorded separately in `../eval.results.json`. These observations use the actual Vite application, real disposable PostgreSQL migration chain, JWT/PostgREST RPCs and the local Deno guest handler. All actors and contacts are fictional. No cloud Supabase request, live email, deployment or scheduler activation was used. The fixture auth gateway is not GoTrue, storage or Realtime proof.

## D1 — Public form

`D1-public.png` and `D1-reference.png` show the application and approved reference. The application preserves navy/rose/gold, Epilogue headings, Be Vietnam Pro body, artist/date context, 28/30 raw signup count, labeled fields, Undecided default and named-team disclosure. No payment action appears before save.

Intentional differences: real site navigation/footer replace the reference's simplified frame; deterministic fixture dates use 2099; venue details remain available through the canonical event-details link. The form heading now matches the reference's general “Join the signup list,” including ordinary events. A nested main landmark discovered during browser verification was removed; the actual page exposes one main landmark.

## D2 — Author checklists

`D2-author/` contains actual artist and organizer create/edit states and light/dark unchecked/ready states. All three controls start unchecked. Keyboard Space and Tab toggled each control. Artist creation saved a private draft with no acknowledgements, then published after all three checks. Organizer draft editing likewise saved without checks, then published after checking all three. `D2-author/publication-ack.json` contains the actual private RPC's server actor/version/time stamp for the browser-created artist event.

Bulk screenshots show the same independently labeled checklist in light/dark themes. The local stack deliberately lacks real flyer storage/extraction, so the uploaded fictional screenshot reached “Analysis failed.” Checking responsibilities did not bypass the independent per-flyer review gate; Publish remained disabled. Successful bulk creation/retry behavior is covered by automated U4, not claimed as live storage/OCR proof.

## D3 — Roster

`D3-roster/light-initial-failed-mail.png` shows one main signup, one waiting signup and one artist-confirmed guest, with an ambiguous failed acceptance delivery. Contacted and role edits persisted while new signups were closed; the failed delivery did not clear Confirmed. Totals changed to Leader 1 in both raw and confirmed main-list totals, while waitlist Undecided 1 stayed separate.

`remove-confirmation.png` shows the explicit removal warning and initially focused Cancel action. Removal freed the place without automatic promotion. `promoted-not-confirmed.png` shows one main signup, zero waiting and zero confirmed after manual promotion. The manual-contact reminder remains visible. `confirmed-pending-mail.png` then shows independent acceptance saved: one main, zero waiting, one confirmed Undecided, and pending email. No Paid field exists.

## D4 — Loading and empty states

`D4-states/` includes actual public loading, pending-save, roster-loading and empty-roster states at desktop and phone sizes. Chrome response interception paused real database/guest responses, captured the existing loading UI, then released the unchanged response. No business response or DOM was fabricated. Pending save displayed “Saving RSVP…,” disabled submission and exposed no payment action. Empty state offered the existing public-event/share path, not a false attendance total. Public loading exposes `role=status`.

Native screen-reader speech output remains unverified; D4 is not recorded as a complete manual pass.

## D5 — Handoff

`D5-handoff/paid.png` and `free.png` follow actual committed guest requests. The page remained on the local RSVP URL without automatic external navigation. Paid success said “RSVP saved. Complete payment on the artist’s site.” Free success said “RSVP saved.” Both retained check-email and separate-acceptance guidance. The paid action appeared only after receipt, with no-place-confirmed/contact-before-paying warnings. `waitlist-email.png` renders the real email builder; only email states waitlist placement.

## D6 — Recovery

`D6-errors/` records invalid name/email, closed signups, actual browser-offline failure, a real 429, stale manager conflict and an unrelated account's denied private route. Invalid name/email focused the corresponding input. Network failure preserved “Retained browser input.” Four UI submissions with the same normalized email reached the real three-per-email boundary; the fourth showed Retry-After, retained fields, disabled retry during the window and exposed no payment action.

Two real browser snapshots caused an optimistic-version conflict. “Unsaved browser edit” remained intact; explicit Refresh and review loaded “Other manager update.” Switching the already-loaded second manager tab to an unrelated fictional account removed all contact inputs and both former contact addresses. Denial did not render cached roster contacts.

## D7 — Accessibility

See `D7-accessibility/observations.md` and `D7-phone/measurements.json`. Widths, touch targets, keyboard order and semantic labels were measured on real routes. Native screen-reader speech and a true browser 200% text-zoom pass remain unverified; D7 is not recorded as a complete manual pass.

## D8 — Email

`D8-email/` contains real HTML/plain-text output for all seven notification kinds plus escaped-input output and browser screenshots. The rendering script was removed after producing evidence. No provider was called. Main-list receipt, waitlist, artist acceptance, withdrawal and current date/time have distinct factual wording. HTML-like event text renders literally, and ampersands are escaped. Shared transactional email layout intentionally replaces the public-page visual treatment. Live inbox compatibility/delivery is not claimed.

## Release boundaries

F12 remains unverified. Trusted ingress/forged-header behavior, sender/quota, real provider delivery and idempotency, and scheduler activation/unscheduling require separate operational authorization and an owned inbox. Final responsibility wording still needs qualified review. Native screen-reader/200% text zoom and a fresh independent implementation review remain outstanding. Earlier requested implementation agents failed with a model usage limit and produced no edits; no substitute reviewer or independent approval is claimed.
