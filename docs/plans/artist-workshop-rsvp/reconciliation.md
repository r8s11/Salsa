# Design reconciliation

**Predecessor:** [Aligned concept brief](concepts_brief.md)  
**Draft:** [Approved design sections](design_draft.md)  
**Scope:** Compare settled product decisions and identify architectural, external-interface or dependency additions. This is not a fresh independent design review.

## Contradictions

No contradiction with the brief's settled product decisions was found. Guest access, optional ordinary-event versus required Workshop capture, main-list capacity, waitlist priority, artist-team privacy, manual acceptance, capture-before-payment-link, update notices and both author checklists remain intact.

The separate RSVP storage decision was made by the author after the brief. It is recorded in the approved architecture and alternatives, not attributed retroactively to the brief.

## Additions made during design

The author approved the four design sections. The following implementation decisions were not specified by the predecessor brief; retain them in the final design only with finalization consent.

| Addition | Mechanism and effect | Boundary or risk |
| --- | --- | --- |
| Separate artist-private storage and server operations | New RSVP, notification and abuse-counter records; canonical events retain artist ownership/settings. Event-row locks serialize allocation and promotion. | Adds schema/RPC surface, not organizer check-in permissions. Actual owner/manager membership remains mandatory. |
| One public signup route and generic response | Detail/modal actions use `/events/:id/rsvp`; public aggregate RPC supplies counts. Valid new and duplicate submissions return the same receipt; email carries actual placement. | The browser does not disclose whether an email already appears or its placement. The handoff uses a general no-place-confirmed warning rather than claiming a specific waitlist state. |
| Acknowledgement-bearing publish API | One shared three-control checklist; organizer create, draft-publish and host bulk-publish enforce it server-side. Version, actor and time are recorded. | Removes the old acknowledgement-free draft-publish signature. Stale clients fail closed until refreshed. Existing published events receive no fabricated acknowledgement. Ordinary organizer attendance gains no new RSVP/email machinery. |
| Narrow event settings and deletion rules | Existing RSVPs prevent switching collection off; Close new signups remains available. Hard deletion is refused while RSVPs remain. | Preserves the existing roster and required notices. This is a new constraint on edits/deletion of artist-owned events only. |
| Contact correction and canonical change hooks | Confirmed-email correction preserves acceptance and queues the current acceptance to the corrected address with a fresh version. Artist/admin date changes notify existing registrants. Cancellation withdraws existing acceptances. | Already delivered messages cannot be recalled. No payment verification or refund promise is added. |
| Artist-notice recipient selection | Capacity/waitlist email goes to current active owners of the managing artist. Designated managers retain portal roster access. | Manager inbox notification is not promised by this design; public credits and organizer contacts are not mail recipients. |
| Dedicated worker and scheduler | Existing email provider/layout, new secret-protected worker, own Vault names and explicitly activated once-per-minute scheduler. Versioned intents, five-minute leases and stable provider keys govern retries. | Adds operational secrets/job configuration, not a new mail provider. Activation and live delivery require separate authorization; migrations do not send mail. |
| Fixed anonymous ceilings | Ten-minute limits: 30/IP, three/target email, 200/event and 1,000/site. Keyed hashes avoid raw contact/IP counters. | Shared networks may be throttled. Limits do not prove identity. Deployment must establish trusted forwarding-header behavior; provider quotas remain unverified. |
| Disposable database verification fallback | Real local PostgreSQL/PostgREST fixtures exercise grants, RPCs and HTTP/JWT boundaries when Docker is unavailable. | Test infrastructure only. Do not substitute fake storage or mocked SQL for authorization/concurrency proof. Local dependency readiness remains unverified. |

## Finalization boundary

Proposed final design location: `local://artist-workshop-rsvp/artist-workshop-rsvp.md`, beside the existing brief and draft. Keep every artifact outside the working tree while plan mode remains active.

Final-save consent retains the additions above and saves the design only. It does not approve the still-unwritten eval/mockup contract, production implementation, migrations, mail delivery, scheduler activation or release. The canonical execution plan remains `local://artist-workshop-rsvp-plan.md` and still requires its separate proposal gate.
