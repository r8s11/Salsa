# Growth analytics event taxonomy

The events Salsa Segura sends, what triggers each, its properties, its privacy
and deduplication, the metric it feeds, and whether it is implemented. This is
an inventory and contract; no tracking call was added or changed.

All events go through `src/shared/analytics/posthog.ts`, which drops every send
when the browser sends Do Not Track or Global Privacy Control
(`privacySignal.ts`). No event carries an email, name, or free-text message.
First-touch properties (`first_utm_*`, `first_referrer_host`) come from
`attribution.ts` and are attached by the callers below.

| Event | Trigger | Properties | Privacy / dedupe | Metric | Status |
| --- | --- | --- | --- | --- | --- |
| `$pageview` | PostHog automatic page load | path, referrer (PostHog default), metro (registered) | no identity; dropped under a privacy signal | sessions, landing path | implemented (automatic) |
| `event_viewed` | event detail opens (`useEventViewTouch`) | event id, city, type, organizer id | once per session/day per event, matching the first-party `view` touch | view → RSVP funnel | implemented |
| `event_rsvp_clicked` | RSVP/ticket action on the detail page | event id, city, type, `attendance_type` | each activation; no purchase assumed | RSVP intent | implemented |
| `event_shared` | share or copy of an event link (`EventModal`, `EventDetailPage`) | event id, city, `method` (copy_link, native, whatsapp, story, poster) | each activation; link carries UTM tags from the sharing convention | referral clicks | implemented |
| `event_calendar_downloaded` | "Add to calendar" on the detail page | event id, city, type | each activation | calendar export | implemented |
| `event_submitted` | event submission succeeds | submission id, event type, city | no payload text | supply growth | implemented |
| `event_submission_updated` / `_withdrawn` / `_approved` / `_rejected` | submission lifecycle changes | submission id, status | no payload text | moderation throughput | implemented |
| `event_published` | a member publishes an event | event id, city | request-id idempotent server side | self-publish | implemented |
| `host_event_created` | host creates an event | event id | request-id idempotent | host activity | implemented |
| `attendee_checked_in` | host checks in an attendee | event id, attendee count class | no attendee identity | attendance operations | implemented |
| `onboarding_completed` | onboarding finishes or is skipped | chosen city, whether bio/avatar set | no name or username | activation | implemented |
| `product_added_to_cart` / `checkout_started` | shop actions | product id, price (when known) | no payment data | shop funnel | implemented |
| `directions-click` (Umami) + `directions_click` touch (first-party) | directions link activation (session 345) | metro | per activation; approved events with a location only | intent | implemented (Umami mirror plus DB) |
| `event-view`, `rsvp-click`, `ticket-click`, `event-share` (Umami) | first-party touch mirror (`recordEventTouch`) | metro in the event name | the DB touch dedupes views per day | intent by metro | implemented |
| AI referral class | derived from `first_referrer_host` at read time (`classifyReferrerHost`, session 347) | none stored | uses the stored host only | AI referral sessions vs citations | implemented as a function; no report surface yet |
| Search entry (Google/Bing) | derived from `first_referrer_host` | none stored | stored host only | nonbrand entry | classified, no dedicated event |

## Consent and exposure

- The only consent switch is the browser privacy signal; there is no cookie banner because no cookie is set for analytics.
- Member notification preferences (`member_notification_preferences`) cover email, not analytics.
- Exposure: event names and coarse properties go to PostHog and Umeko (Umami); counts go to first-party tables. No free-text, email or full referrer URL leaves the browser.

## Gaps

- Directions intent is recorded per activation with no event-level breakdown beyond the touch row.
- AI-referral classification has no dashboard consumer yet.
- No event marks a repeated visit explicitly; it is inferred from a new session with a stored first touch.
