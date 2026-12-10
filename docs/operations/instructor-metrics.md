# Instructor metrics and privacy limits

Reference page for sessions 131, 132 and 133. Session 110 consumes the results.
This page defines what is counted, how each figure is displayed, and what is
never counted. It names no table, column, function or RPC as final: those names
belong to sessions 131 (instructor-facing read) and 132 (aggregation write).
No migration, component, function or flag change is made here.

## Audit of what exists

| Existing item | What it does | Reuse / gap / conflict for instructor metrics |
|---|---|---|
| `dj_metric_daily` (dj_id, day, metric, count) | Daily per-DJ counts of visit/music_play/share/event_click, RLS on, no client grant. | Reuse as the counting table shape: one row per instructor-day-metric, count > 0. Not reused as-is: instructor keys differ and session 131 creates its own table. |
| `dj_metric_salt` (day, salt) | Per-day random salt, purged daily by the notification job. | Reuse as the per-day salt pattern for hashed visitor keys. |
| `dj_visit_seen` (dj_id, day, visitor_hash, calls, visited) | Hashed visitor per DJ per day, calls capped at 50, first visit flag. | Reuse as the distinct-visitor pattern; instructor listing replaces the DJ. |
| `dj_track(p_slug, p_metric, p_client_id)` RPC | SECURITY DEFINER, granted to anon and authenticated. | Reuse as the RPC pattern; new instructor RPC name and parameters belong to 131. |
| `trackDj` client function | Checks `hasPrivacySignal()`, keeps a `localStorage` browser ID `salsa.dj-visitor`, calls `dj_track`; errors are swallowed so metrics never block actions. | Reuse as the client pattern: privacy check first, no exceptions surfaced, cookie-less ID. |
| `dj_stats(p_dj_id)` RPC | Returns `{tracking_since, days_7, days_30, followers, inquiries}`; windows are last 7 and 30 UTC days; `tracking_since` is `min(day)` from `dj_metric_daily`, never invented. | Reuse as the aggregate-read shape and the `tracking_since` rule. |
| `dj_visit_count(p_slug)` RPC | Public visit tally; null when hidden/inactive/counter off; zero is honest. | Reuse as the public-read pattern for instructor aggregates. |
| Umami in `index.html` | Cookieless visit source for event pages; per-event/day session dedupe. | Gap for instructors: no instructor-page Umami events exist yet. Do not add query strings to Umami views. |
| PostHog events (`event_viewed`, `event_rsvp_clicked`, …) | SPA pageviews and named product events with `event_id`, `city`, `organizer_id`; memory-only persistence; DNT/GPC skips PostHog entirely. | Gap for instructors: no instructor-page PostHog events exist yet. Never send search text, referrer URLs or message text. |
| `privacySignal.ts` (`hasPrivacySignal`) | True when `doNotTrack === "1"` or `globalPrivacyControl === true`. | Reuse: clients that send DNT or GPC are not counted. |
| `attribution.ts` (`captureFirstTouch`) | Holds UTM keys, referrer host and landing path in memory for the tab; persisted server-side only on signup or event submission. | Gap: not used for instructor metrics. Query strings and fragments are never read for instructor metrics. |
| `analytics.md` | Documents Umami, PostHog, first-touch attribution, repeat-dancers script, admin coverage score. | Reuse as the operations doc pattern; add a one-line pointer here to this page. |

Query string on `/instructors?...`: neither Umami nor PostHog page views of the instructor directory or profile carry the query string into a stored metric. Query strings and fragments are never read for instructor metrics (step 6 below). No conflict; the existing behavior already matches the rule.

## Metrics

One row per metric. Windows are the last 7 and 30 UTC days; day buckets are UTC. Cohorts are by week of inquiry creation. Counts are approximate, never exact.

| id | label shown to users | meaning | what it does not mean | source | counting unit | window | denominator | audience | first measurable date rule | owner session |
|---|---|---|---|---|---|---|---|---|---|---|
| instructor_profile_visits | Profile visits | Distinct eligible visitors to this instructor's public listing per day. | Not inquiries, not saves, not bookings. | counter written by 131 | distinct visitor per day | last 7 and 30 days | none | instructor owner; saved-instructor feed UI | day the metric was armed for this instructor | 131 |
| instructor_inquiries | Inquiries | New inquiry records created in the window. | Not replies, not acceptances, not completed lessons. | stored inquiry records (104) | inquiry record | last 7 and 30 days | none | instructor owner | day the metric was armed for this instructor | 131 |
| instructor_replied | Replied | Inquiries with a first provider reply in the window. Count each qualifying inquiry once. | Not all inquiries; not two-way conversations. | private thread records (104/106), not email delivery | inquiry record | last 7 and 30 days | none | instructor owner | day the metric was armed for this instructor | 131 |
| instructor_two_way_conversations | Two-way conversations | Inquiries whose student first replied after a provider reply in the window. Count each qualifying inquiry once. | Not all inquiries; not replies alone; not accepted lessons. | private thread records (104/106), not email delivery | inquiry record | last 7 and 30 days | none | instructor owner | day the metric was armed for this instructor | 131 |
| instructor_search_appearances | Search appearances | Times this instructor's listing appeared in directory results in the window. | Not clicks, not visits, not inquiries. | counter written by 131 | appearance per listing per search | last 7 and 30 days | none | instructor owner | day the metric was armed for this instructor | 131 |
| instructor_book_instructor_clicks | Book Instructor clicks | Clicks on the Book Instructor action that open the inquiry form in the window. | Not inquiries started, not inquiries submitted, not messages sent. | counter written by 131 | click action | last 7 and 30 days | none | instructor owner | day the metric was armed for this instructor | 131 |
| instructor_saves | Saves | Accounts that currently have this instructor saved (private saves, 120). | Not followers, not inquiries, not bookings. | 120's private saves table | saved account | current snapshot | none | instructor owner | day the metric was armed for this instructor | 131 |
| instructor_traffic_sources | Traffic sources | Profile visits grouped by coarse source category in the window. | Not referrer URLs, not hosts, not UTM values. | counter written by 131 | visit by source category | last 7 and 30 days | none | instructor owner | day the metric was armed for this instructor | 131 |
| instructor_response_rate | Response rate by weekly cohort | Replied ÷ inquiries created, by week of inquiry creation. Mature cohorts only; immature cohorts read "so far". | Not all inquiries; not two-way conversations; not accepted lessons. | stored inquiry records + thread records (104/106) | inquiry record | weekly cohort | inquiries created that cohort | instructor owner | day the metric was armed for this instructor | 132 |
| instructor_accepted | Accepted | Inquiries the provider marked Accepted in the window. | Not confirmed time, not reservation, not attendance. | private thread records (104/106) | inquiry record | last 7 and 30 days | none | instructor owner | day the metric was armed for this instructor | 131 |
| instructor_marked_completed | Marked completed | Inquiries the instructor marked Completed in the window. | Not lessons taken, not verified attendance. | private thread records (104/106) | inquiry record | last 7 and 30 days | none | instructor owner | day the metric was armed for this instructor | 131 |
| instructor_requested_styles | Most requested styles | Styles requested in inquiries in the window, by count. | Not styles taught, not styles the instructor lists. | stored inquiry records (104) | inquiry record | last 7 and 30 days | none | instructor owner | day the metric was armed for this instructor | 132 |
| instructor_requested_services | Most requested services | Services requested in inquiries in the window, by count. | Not services offered, not bookings. | stored inquiry records (104) | inquiry record | last 7 and 30 days | none | instructor owner | day the metric was armed for this instructor | 132 |

### Not measured in this phase

Verified attendance, lessons taken, reservations, email opens, and revenue are not measured. `Accepted` means the instructor is willing to proceed — it is not a confirmed time or reservation and is never called a booking. `Marked completed` is the instructor's own statement — it is not attendance and is never called a booking.

## Response shape

Every aggregate read returns:

```json
{ "state": "measured", "value": <number>, "since": "YYYY-MM-DD" }
```

Numbers and dates only. `state` is one of:

| state | meaning | example |
|---|---|---|
| measured | Tracking was running for that instructor and period; zero is a real 0. | `"state": "measured", "value": 0, "since": "2027-01-05"` |
| Not tracked yet | Instrumentation was not live for that instructor or period. Never 0. | `"state": "Not tracked yet", "value": null, "since": null` |
| no denominator | A rate with no inquiries to measure; shown in words, never as 0% or 100%. | `"state": "no denominator", "value": null, "since": null` |
| suppressed | Hidden to protect privacy under the approved threshold (owner decision, see decisions table). | `"state": "suppressed", "value": null, "since": null` |

First measurable date is the day the metric was armed for the instructor — never the migration date. A metric with no reliable start reads `Not tracked yet`.

## Privacy limits

### What is stored

- Closed lists of categories only (source category, style, service, format).
- Daily counts per instructor per metric.
- A per-day salted hash of the visitor key (distinct-visitor pattern, reused from the DJ counter).
- Visitor identifiers are purged daily, matching the DJ salt rotation.
- No join across days or across instructors.

### What is never stored or returned

- Search text and filters.
- Result ranks.
- Referrer URLs or hosts.
- UTM values.
- IP addresses.
- User agents.
- Email addresses.
- Message text.
- Visitor lists.
- Who saved an instructor.
- Per-person trails.

### Additional guards

- Clients that send Do Not Track or Global Privacy Control are not counted.
- The instructor's own team, previews and unclaimed listings are not counted.
- Per-visitor daily cap: a visitor is counted once per day per metric.
- Counts are approximate; "cookieless" is not a claim of anonymity.
- The controlling owner sees own aggregates; the admin sees platform aggregates only, with no per-instructor breakdown beyond what the owner already sees.

## Click to inquiry rule

Anonymous Book Instructor clicks and stored inquiries are two separate counts. No click, source or visitor key is stored on an inquiry. No conversion rate, funnel or attribution is computed between them, because one visitor may click without writing, write without a counted click (direct link, privacy signal) or click several times. Show both side by side with a sentence saying they are not matched.

## Source categories

A closed list for profile-visit sources:

- direct or unknown
- directory
- school page
- search engine
- social
- other site

The client derives the category once and discards the referrer; only the category is sent. Query strings and fragments are never read.

## Open decisions

Every row below needs an owner decision. No value is filled in here.

| decision | owner | blocking condition |
|---|---|---|
| retention period for daily counts | site owner | blocks 131 from arming |
| minimum count and minimum number of instructors for any segment or admin figure | site owner | blocks 133 from showing segments |
| response window after which a cohort counts as mature | site owner | until set, cohorts read "so far" |
| visitor-identifier storage | site owner | changing it changes the unit's name |
| response-rate denominator exclusions | site owner | affects 132's cohort output |

Default where not yet decided: the visitor identifier follows the DJ pattern's random browser ID hashed per day, which keeps "distinct visitors per day". Response-rate denominator exclusions default to excluding inquiries the requester cancelled before any provider reply.
