# SEO and itinerary previews

Run commands from the repository root. [Project setup](../../README.md).

## Public route prerendering

The site publishes `https://www.salsasegura.com` as its canonical host. After Vite
builds, `scripts/public-routes/generate-sitemap.mjs` and
`scripts/public-routes/prerender-routes.mjs` both take their route list from
`scripts/public-routes/public-routes.mjs`: the stable routes in
`src/shared/seo/routeMeta.json` plus approved events (`public_events`) and public
entities (`public_entity_directory`), read with the Supabase URL and publishable
key. The sitemap warns and falls back to stable URLs if public reads fail; the
prerender fails the build instead, and writes only stable routes when no Supabase
credentials are configured. Azure Static Web Apps route
rules are path-based, so redirecting the non-`www` hostname requires domain or
edge configuration outside this repository.
The production build copies `staticwebapp.config.json` into `dist/` alongside the
sitemap and prerendered pages. The quality gate validates that artifact and uses
the same browser-visible build settings as deployment. GitHub Actions transfers
the artifact to the deploy job, verifies its source commit and `index.html`
digest, then Azure deploys it with `skip_app_build: true`. Azure still builds
`api/` separately; API runtime settings remain separate from frontend build
inputs. To roll back, restore the previous workflow revision with
`git revert <artifact-deployment-commit>` and push to `main`; Azure then
rebuilds through its previous workflow and deploys the prior source revision.


Every public route is prerendered to `dist/<path>/index.html` with its own title,
description, canonical, robots and social tags and real content in `#app` (event
and entity pages also list their public details; event and supported entity pages
add JSON-LD). React replaces that markup when JavaScript starts. The public homepage
in `dist/index.html` also remains the SPA fallback; it contains no private data.
Hosts must serve a directory's `index.html` for `/path` (nginx `try_files $uri $uri/index.html`, Azure Static Web Apps).
The pages are a build-time snapshot, so rebuild on a schedule or when events are
approved to keep crawlable content fresh.
For a no-JavaScript check, use the production nginx routing or request
`/path/index.html` explicitly in `vite preview`; its SPA fallback does not
resolve extensionless directory routes the same way as the production hosts.

The Boston and NYC metro snapshots include the same visitor guidance as the live pages and link to `/calendar?city=<metro>`. The client uses that query to scope the calendar without saving the metro. Itinerary links appear in the live section only when the current published week has an upcoming weekend pick. Metro pages keep `/events/<metro>` as their canonical; the calendar keeps `/calendar`.

Route metadata retains the branded social image when no page artwork is supplied.
Robots directives are created even when absent from the HTML shell and restored
on navigation. Event JSON-LD includes every available flyer, including a single
flyer; events without artwork do not receive invented event images.
SEO regression checks:
`npx vitest run src/shared/seo/useDocumentMeta.test.tsx src/utils/seo.test.ts scripts/public-routes/generate-sitemap.test.mjs scripts/public-routes/prerender-routes.test.mjs src/pages/EventsParamRoute.test.tsx src/pages/EventDetailPage.test.tsx`.

DJ profile links get a 1200×630 vinyl-sleeve JPEG at `/dj/<slug>/share.jpg`
in the same prerender build. The sleeve uses the public DJ name and a processed
public Salsa Segura portrait or cover when available. External or unavailable
photos use the illustrated sleeve. Sharing still sends `/dj/<slug>`; apps can
cache the preview independently of the site's rebuild.

### Weekly itinerary link previews

`/itineraries/<metro>/<date>` is served dynamically by the anonymous Node 22
Azure Functions v4 handler in `api/`, not by the build-time prerender. It resolves
metro aliases and the week's Monday, then reads only `public_itineraries` using
the anon key. Published responses contain the immutable 1200×630 JPEG card;
`Cache-Control: no-cache` makes publishes and updates visible on the next request.
Missing/draft/invalid routes return noindex 404s without an image and with
`Cache-Control: no-store`; upstream failures return no-store 503s, not misleading
successful cards. External messaging apps can still keep their own preview caches.

Install API dependencies separately with `npm ci --prefix api`. Handler behavior
and metadata regression checks: `npx vitest run api`. For a local routing smoke,
build the SPA, then start the SWA CLI with Azure Functions Core Tools installed:

```sh
npm run build
ITINERARY_SITE_ORIGIN=http://localhost:4280 \
SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_ANON_KEY='<local anon key>' \
  npx @azure/static-web-apps-cli start dist --api-location api
curl -i http://localhost:4280/itineraries/new-york-city/<published-Monday>
curl -i -A 'WhatsApp/2' http://localhost:4280/itineraries/new-york-city/<published-Monday>
```

Use an existing published fixture: both requests should return 200, one `og:image`,
its 1200×630 dimensions, and the canonical itinerary URL. Also request an invalid
date and an unpublished week: both must return 404, `no-store`, `noindex`, and no
social image. Publish/update that week and request again to confirm immediate
metadata changes. These are operator smoke steps, not performed by the build.

Before deployment, set **runtime application settings** on the Azure Static Web
App: `SUPABASE_URL` and `SUPABASE_ANON_KEY`. Do not use a service-role key or rely
on the frontend's `VITE_*` build settings for the function. The shell is fetched
only from `https://www.salsasegura.com/index.html` and memoized per function
instance; request hosts never choose its origin. Optional
`ITINERARY_SITE_ORIGIN` explicitly overrides that trusted origin for local or
staging verification (including canonical URLs); omit it in production.

Optional `POSTHOG_PROJECT_TOKEN` (the `phc_` project token, never a `phx_`/`phs_`
key) sends function failures to [PostHog Logs](https://posthog.com/docs/logs/installation/nodejs)
over OTLP as service `salsa-segura-api`; `POSTHOG_HOST` defaults to
`https://us.i.posthog.com`. Unset → no log export.

After the smoke, deploy frontend and `api/` together through the existing Azure
Static Web Apps workflow (`api_location: "api"`); the first itinerary route rule
rewrites requests to `/api/itinerary-page`. Azure preserves the original path in
[`x-ms-original-url`](https://github.com/Azure/static-web-apps/issues/580#issuecomment-957971855).
The local SWA CLI can omit that header; the handler also accepts `request.url`
when it already contains the itinerary route, never a client-supplied query path.

Entity routes, migration prerequisites, privacy boundaries, local verification,
and production acceptance steps are recorded in
[`docs/entity-accessibility-completion.md`](../entity-accessibility-completion.md).
Run `node scripts/entity-accessibility/verify.mjs` against the local Supabase
stack for real anonymous/admin JWT and RLS checks. The verifier refuses hosted
URLs; `--keep-fixtures` retains isolated browser fixtures, and
`--cleanup <artifact-path>` removes only those recorded fixtures.

## Search engine ownership verification

Both engines verify `https://www.salsasegura.com/` as a **URL-prefix property** with
the HTML tag method (session 285):

| Engine | Property | Meta tag | Value lives in |
|---|---|---|---|
| Google Search Console | `https://www.salsasegura.com/` (URL prefix) | `google-site-verification` | `index.html` |
| Bing Webmaster Tools | `https://www.salsasegura.com/` (URL prefix) | `msvalidate.01` | `index.html` |

The tag values are public site metadata, not credentials; never move them into
`.env`, and never record account passwords or recovery details in the repository.
The canonical sitemap submitted to both consoles is
`https://www.salsasegura.com/sitemap.xml`, generated by
`scripts/public-routes/generate-sitemap.mjs` (see Public route prerendering).

Verification completes only after the deploy that carries the tags is live on the
apex host. DNS-based verification is not used; the apex TXT records hold SPF, Apple
and one service record only. The session 285 handoff records the verification date,
the owning account and each submission result.

## Weekly SEO smoke check

Run `npm run check:seo -- https://www.salsasegura.com` weekly to check the public sitemap without writing to production. For a built preview, run `npm run build`, start `npm run preview`, then run `npm run check:seo -- http://localhost:4173` (use the preview's actual origin if different). The check reads `/sitemap.xml` from that origin and requests each listed route there; canonical links must still point to `https://www.salsasegura.com`. It reports route-specific non-200 responses, missing or multiple title elements, duplicate titles across routes, missing, multiple or off-host canonicals, and invalid JSON-LD. Pages without JSON-LD are allowed. A failed sitemap, invalid sitemap route, or empty route list fails the check. Vite preview can serve the SPA shell for extensionless prerendered paths; the check reports the resulting duplicate titles instead of treating that fallback as a successful prerender.

## Community calendar feed

`/feeds/<metro>.ics` serves a read-only iCalendar feed of a metro's approved,
upcoming events from the same anonymous Node 22 Azure Functions bundle. The
`/feeds/*` rule in `staticwebapp.config.json` rewrites to `/api/ics-feed`; the
handler resolves metro aliases (`nyc` → `new-york-city`), confirms the metro is
active in `metros`, then reads only allowlisted `public_events` columns
(`id, slug, title, description, event_type, event_date, location, address,
updated_at`) filtered to `status = approved` with an upcoming floor.

Feed contract:

- Times are rendered in the metro's display zone (the shared map in
  `api/src/lib/metroTimeZones.json`, the same rung-4 fallback the site uses)
  with a `VTIMEZONE` block; each event spans the site's default four hours.
- `UID:<event-uuid>@salsasegura.com` is stable across rebuilds, so a calendar
  client updates an event in place instead of duplicating it.
- Draft, pending, rejected, cancelled and archived rows cannot appear (the
  projection exposes only `approved`), and host, contact, organizer, artist,
  gallery and submitter fields are never selected.
- `200` responses are `text/calendar; charset=utf-8` with
  `Cache-Control: public, max-age=300`; unknown metros and malformed paths are
  plain-text `404`, and missing settings or upstream failures are plain-text
  `503`, both `Cache-Control: no-store`.

To subscribe, paste `https://www.salsasegura.com/feeds/<metro>.ics` into any
client that accepts a remote calendar URL:

- Google Calendar: Settings → **Add calendar** → **Subscribe to calendar**.
- Apple Calendar: **File** → **New Calendar Subscription…**.
- Outlook.com: Settings → **Calendar** → **Subscribe from web**.

Clients poll on their own schedule (typically every few hours to daily), so a
cancelled or newly approved event shows up on the client's next refresh.

Local smoke (after `npm ci --prefix api`, with runtime settings `SUPABASE_URL`
and `SUPABASE_ANON_KEY`):

```sh
npx @azure/static-web-apps-cli start dist --api-location api
curl -i http://localhost:4280/feeds/new-york-city.ics
curl -i http://localhost:4280/feeds/nowhere.ics
```

The first response must be `text/calendar` containing `BEGIN:VCALENDAR` and at
least one `BEGIN:VEVENT`; the second must be a plain-text `404`. Handler
regression checks: `npx vitest run api/src/lib/icsFeed.test.mjs`.

## Weekly itinerary database verification

Weekly itinerary database behavior checks (after applying
`supabase/migrations/20261103120000_weekly_itineraries.sql` to a disposable
local/staging database):

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/weekly_itineraries.sql
```

Run as `postgres` or an equivalent migration owner able to `SET ROLE anon`
and `authenticated`. No pgTAP needed: the script asserts SQL behavior,
catches exact expected SQLSTATEs, and rolls back its real auth, metro,
event and itinerary fixtures. It covers public visibility, active-moderator
RPC authority, validation, transitions, dance-night/DST boundaries, stale
render rejection and cover suppression. Do not reset or seed the hosted project
for this check. Cover registration accepts the exact in-memory header and every
selected item's public render facts (`set_itinerary_cover`'s `p_snapshot`), not
an upload-completion timestamp. A changed/deleted event or changed header/item
requires reloading and regenerating; publication rejects an obsolete source.
Fresh public reads compare the retained source with current canonical public
event facts, also closing concurrent edits after registration validation. This
comparison excludes private event fields and ignores derived flyer-cache warming
when its original artwork source is unchanged. Unavailable, cancelled, moved or
deleted picks disappear from fresh public reads; stale card URLs are suppressed
until regeneration. Already-shared JPEGs or messaging-app caches cannot be recalled.

## Event publishing readiness (SEO + AEO)

One rule set decides whether an event may be published and what its public page
may say: `src/shared/seo/eventReadiness.mjs` (`evaluateEventReadiness`). It reads
the event's canonical public facts and returns findings with a stable code, a
severity, the field to fix, a plain explanation and a suggested correction.

| Severity | Meaning | Examples |
|---|---|---|
| `blocking` | The listing cannot be published honestly. | `title_missing`, `date_invalid`, `city_missing`, `place_missing`, `canonical_path_missing`, `time_zone_invalid` |
| `advisory` | The listing can publish; the fix improves it. | `image_missing`, `price_missing`, `description_weak`, `end_time_unknown`, `organizer_missing`, `venue_link_missing` |

An unknown optional fact is never a blocker. The event has no end-time column,
so the page shows the platform's four-hour display default and the readiness
list reports `end_time_unknown` as advisory. No currency, partner rule,
beginner claim or accessibility fact is ever inferred: an offer is emitted only
when the row records both an amount and a currency.

Where each part is used:

- **Organizer checklist:** `publishingReadiness` (`src/features/admin/model/publishingReadiness.ts`) on the submit page reads the form quality model; the readiness list adds the public-page view of the same record.
- **Moderator panel:** `AdminSubmissionReadinessPanel` on `/admin/submissions/:id` recomputes from the latest saved submission data (submitted plus moderator edits) on every render. It is informational and has no control that approves, rejects, publishes or rewrites an event.
- **Server enforcement:** `public.event_payload_readiness_errors(jsonb)` and `public.enforce_event_payload_readiness(jsonb)` are called inside `materialize_event_submission()`, so `approve_event_submission` (moderator) and `publish_own_event_submission` (member self-publish) refuse a blocking defect with SQLSTATE `22023` and the codes in the message. Role checks, audit rows, ownership and the lifecycle are unchanged. Advisory findings never block a server approval.

### Public page, metadata and structured data

- `eventPageHead` (`src/shared/seo/eventPageMeta.mjs`) builds one head for the client page and the prerenderer: title, description, canonical URL, robots directive, social image and answer summary. The display zone is the event's own (event, series, venue, metro), so a non-Eastern event is titled with its own local date. A non-approved event has no canonical, is `noindex, follow`, and gets no public Event graph.
- `buildEventAnswers` (`src/shared/seo/eventAnswers.mjs`) answers what, when (with the zone), where, cost only when known, type, styles, organizer and access details only when recorded. Unknown answers are omitted, never guessed.
- `buildEventStructuredData` (`src/shared/seo/eventStructuredData.mjs`) is the one Event JSON-LD builder for both render paths. It emits `offers` only with a known amount and currency, never an inferred end date, attendance mode, performer or image.

### Commands

```sh
npx vitest run src/shared/seo scripts/public-routes/distribution.test.mjs \
  scripts/public-routes/publication-freshness.test.mjs scripts/public-routes/seo-smoke.test.mjs
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/event_publishing_readiness_gate.sql
npm run check:seo -- http://localhost:4173   # after npm run build && npm run preview
```

`npm run check:seo` stays the single operational SEO entry point: on top of status, title, canonical and JSON-LD parse checks it now also checks that every Event graph has a name, a parseable `startDate`, an `endDate` not before it, and an offer with both `price` and `priceCurrency`, and that the sitemap lists no private route. It needs no network beyond the site under test and makes no ranking claim.

### Indexing freshness and troubleshooting

The public pages are a build-time snapshot: sitemap, `llms.txt` and route HTML are written by `postbuild`, and the deploy workflow rebuilds on every push to `main`. There is no separate scheduler: an approval, edit, cancellation or reschedule appears after the next build, and the app's live data is current immediately. A cancelled event leaves `public_events` (only approved rows are projected), so it disappears from every output instead of being labelled. If an event is missing from search:

1. Confirm it is `approved`, not past (a one-off is dropped 12 hours after its start), and has a routable slug or id.
2. Run the distribution regressions above; they use the real sitemap, prerender table, `llms.txt` and graph builders.
3. Run `npm run check:seo` against the deployed origin.
4. Re-request indexing in Search Console after the deploy that contains the event. Nothing in this repository proves indexing or ranking.

## AI crawlers and llms.txt

`public/robots.txt` states the crawler policy: named search and AI answer
crawlers (GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot,
PerplexityBot, Perplexity-User, Googlebot, Bingbot) and every other crawler
may read public pages, and no crawler may read the private areas (`/admin/`,
`/host/`, `/signin`, `/auth/`, `/founders`).

The postbuild step also writes `dist/llms.txt`
(`scripts/public-routes/generate-llms-summary.mjs`, wired in `package.json`
after the sitemap step): a plain-format summary generated only from the
public projections — approved upcoming events from `public_events`, metros
from `public_active_metros`, and active directory counts from the
`public_entity_directory` RPC. It lists each active metro with its upcoming
approved-event count and up to five next events (public URL, date, venue when
present), then directory counts per kind. Non-approved, past, or unroutable
rows never appear, and no private route is listed. When Supabase is not
configured the summary still writes its stable frame (calendar, directory and
sitemap links) with a warning, matching the sitemap fallback.
