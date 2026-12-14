# Metric dictionary extension for foundation surfaces

Which counts may be shown, to whom, with what denominator and start date, so a
new Scene, Journey or recognition surface reuses the existing metric rules
instead of inventing a number. This extends the dictionary in
[instructor-metrics.md](instructor-metrics.md); it adds no pipeline and
changes no tracking call.

## Every metric names its store and reader

| Metric | Store | Reader |
| --- | --- | --- |
| instructor profile visits, appearances, Book clicks, saves, traffic sources | `instructor_metric_daily` (written by `instructor_track` / `instructor_track_batch`) | `instructor_owner_stats`, `admin_instructor_stats` → `InstructorStatsPage`, `AdminAnalyticsPage` |
| instructor inquiries, replies, two-way, accepted, completed, requested styles/services | inquiry and thread records (104/106) | `instructor_owner_stats`, `admin_instructor_stats` |
| DJ metrics | `dj_metric_daily` (written by `trackDj`) | DJ stats RPCs → `DjStatsPage` |
| event views, RSVP clicks, ticket clicks, shares, directions clicks | `event_touches` (written by `record_event_touch`) | `admin_event_engagement` → `analyticsRepo.ts` → admin analytics |
| member engagement and digest delivery | `member_engagement_notifications`, `member_digest_deliveries` | their worker functions |
| first-touch acquisition source | `profiles.first_touch`, `event_submissions.first_touch` | PostHog `first_utm_*` properties |

A metric with no reader is not shown; a metric with no store is not a metric.

## Visibility table

| Audience | What is shown |
| --- | --- |
| public | Nothing personal. Public event and entity pages show listing content, never metric counts. |
| owner | An entity's own metrics through owner RPCs (instructor or DJ controller), with state words. |
| admin | Platform aggregates through `admin_*` RPCs; no per-listing segments or unsupported totals. |
| hidden | Suppressed small counts, other people's rows, raw tables (revoked from anon/authenticated). |

The read path returns only the caller's rows (owner) or the platform aggregate
(admin). Raw tables are never readable directly by the public roles.

## The zero, unknown-start and suppressed rule

- **measured zero:** shown as 0 only when tracking was running for that subject and period; it carries its counting start (`since`).
- **unknown start:** "Not tracked yet", value null. Never 0, never a guess from the first observed record.
- **suppressed:** under the approved threshold, value null with the suppressed state. Never a rounded small number.
- **no denominator:** a rate with nothing to measure shows in words, never 0% or 100%.

Every displayed number is accompanied by a counting start or a denominator;
a number without either is not shown.

## Metrics collected but never shown

- `event_touches` rows beyond the admin engagement view (per-event raw rows have no public or owner reader).
- `member_engagement_notifications` delivery outcomes beyond the worker's own status.
- first-touch `referrer_host` beyond its PostHog property (the AI-referral classifier of session 347 is not yet wired into a report surface).
- saved-instructor counts shown only in the owner-facing feed UI, not on the public listing.

## Product analytics, first-party counters and admin aggregates

- **Product analytics** (PostHog, Umami) answer where visitors come from and what they do; they are not identity-linked to a member and are dropped under a privacy signal.
- **First-party counters** (`instructor_metric_daily`, `dj_metric_daily`, `event_touches`) answer how much a subject was seen or acted on; they store no identity and are approximate.
- **Admin aggregates** (`admin_*` RPCs) read the counters for operators with denominators and start dates.

The three are reported separately and never summed into one "engagement" number.
