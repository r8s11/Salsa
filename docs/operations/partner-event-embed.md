# Embeddable city events widget

A read-only, script-free embed of a city's approved upcoming events for partner
websites, plus copyable iframe instructions.

## What it is

`scripts/public-routes/generate-embed.mjs` runs in `postbuild` after the sitemap and
`llms.txt`. For every metro in `public_active_metros` it writes
`dist/embed/<metro>.html`, and it writes `dist/embed/index.txt`, a plain-text list
of each metro's URL and iframe snippet. Each widget is one self-contained HTML page
for an `<iframe>`:

- approved, upcoming events only, from the `public_events` projection, via the
  publishable key. Pending, rejected, archived and cancelled rows and private
  records cannot appear;
- up to six events, soonest first, with date and time, title, type, place and
  "Free" when the listing is free;
- every event links to its absolute Salsa Segura page, and the footer links the
  metro's full calendar;
- inline CSS only: no scripts, no third-party requests, no cookies, no tracking;
- dark palette, `lang`, a labelled `main`, a real `h1`, visible focus rings,
  `prefers-reduced-motion` handled, and text contrast of at least 7:1.

## Partner instructions

1. Open `https://www.salsasegura.com/embed/index.txt` and find your city.
2. Copy the `<iframe>` line into your page HTML where the widget should appear.
3. Keep the `title` attribute: screen readers announce it for the frame.
4. The embed is fixed-height by default (`height="420"`). Change `height` if your
   layout needs more or less room, and keep `width="100%"`.

There is no installation step and no account: the iframe loads a static page.

## Headers and security

`staticwebapp.config.json` gives `/embed/*` its own response headers:
`X-Robots-Tag: noindex, follow` and
`Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; frame-ancestors *`.
The page needs no script or network request, so the strict policy fits it, and
`frame-ancestors *` lets a partner frame it. The rest of the app keeps its existing
headers, and no other route is made framable. The page also carries
`<meta name="robots" content="noindex, nofollow">`.

## Data boundary

- The build reads the same public contracts as the sitemap. It never reads a private
  table or an unapproved row.
- `selectEmbedEvents` drops any row with an explicit non-approved status even if a
  caller's query returned it, drops other cities, drops past events, and drops rows
  without a title or a routable page.
- Event text is HTML-escaped. Links must be http(s).

## Verify

```bash
npx vitest run scripts/public-routes/generate-embed.test.mjs   # 15 cases
node scripts/public-routes/generate-embed.mjs                  # writes dist/embed/
```

The test covers empty and populated data, private exclusion (pending, rejected,
archived, cancelled), city isolation, past and invalid rows, the cap, escaping,
the accessible structure, no scripts or third-party hosts, the snippet, and the
index.

## Staleness

The widget is a build-time snapshot. An event added or removed after the build
appears after the next build. The existing scheduled rebuild bounds that, and
`index.txt` names the generation date in the build log.

## Measure later

Partner referral visits to salsasegura.com from iframe clicks, and citations of the
metro pages. No traffic or ranking is claimed here.
