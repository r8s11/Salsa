# Search baseline: branded vs nonbranded (session 346)

Repeatable baseline report. No impressions, clicks or rankings are invented: this session had no Search Console or analytics export, so the only real evidence is dated public search observations, and every metric slot that needs an export is marked unmeasured.

## Method (repeat the same way)

1. Date and engine: record the date and the search tool used. A general web search is not Google rankings, and it is labeled as such.
2. Query set: the same queries each run.
   - Branded: `Salsa Segura`, `salsasegura`, `salsasegura.com`.
   - Nonbranded, NYC: `salsa bachata events New York`; nonbranded, Boston: `salsa classes Boston beginner`.
3. For each query, record whether `salsasegura.com` appears in the first 10 results, and at which position. Do not record a position you did not see.
4. Denominators: results checked per query (10), queries per run (5), and whether the export existed (yes/no).
5. Keep each run as one dated block; never overwrite an older run.

## Run 1: 2026-12-14

| Query | Kind | salsasegura.com in top 10? | Position | Notes |
| --- | --- | --- | --- | --- |
| salsa bachata events New York | nonbranded | no | — | Top results: salsanewyork.com, salsavida.com, golatindance.com, danceus.org, Instagram, Eventbrite, Salsamania, joelsalsa.com |
| salsa classes Boston beginner | nonbranded | no | — | Top results: havanaclubsalsa.com, bachataroomboston.com, salsaycontrol.com, r/boston, lili.dance, Instagram, rumbaytimbal.com, Yelp, bostonsalsacentral.com, dantessalsaboston.com |
| Salsa Segura | branded | no | — | Top results were YouTube salsa music playlists and the artist Nino Segarra; the site did not appear in the first 10 |
| salsasegura.com, checked as `site:salsasegura.com` | branded | yes | 1 | The homepage is the first result and the domain is indexed (10 results returned, including /events/, /discover, /shop, /about, /privacy, /calendar, /founders, /contact, /signin) |

Honest reading: the nonbranded SERPs are crowded with established calendars and studios. The bare phrase `Salsa Segura` reads first as the music genre plus the artist Nino Segarra, while the domain query (`site:salsasegura.com`) puts the homepage first, so the site is indexed and the brand phrase is the ambiguous one. These are public observations from one engine on one day, not Google rankings.

## What is unavailable and must not be filled in

- Impressions, clicks, average position, and CTR per query: **Not tracked here** (needs an authorized Search Console export).
- Branded vs nonbranded split from analytics: **Not tracked here** (needs the owner's export).
- Any month-over-month change: **Not tracked here**; one run has no trend.

## Proposed use

Re-run monthly with the same queries and engine, append a dated block, and read the trend only when at least three runs exist. If an authorized export arrives, add its period, query classification and denominators beside the public observations, and keep the two kinds of evidence separate.

## Limits

- A single search tool's ranking is a snapshot, personalized and changing.
- Absence from the top 10 says nothing about impressions or about Google specifically.
