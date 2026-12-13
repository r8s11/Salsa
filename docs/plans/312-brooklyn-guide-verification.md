# Session 312 — Brooklyn guide verification

**Result:** Ready-to-review draft only. No page published or submitted for indexing. Canonical artifact in the external growth workspace: `docs/growth/market-intelligence/brooklyn-dance-guide-draft-2026-12-12.md`.

**Verification (2026-12-13 UTC):** Reviewed the existing draft against the session's thin-supply fallback. The [MTA G line](https://www.mta.info/maps/subway-line-maps/g-line) explicitly lists the L transfer at Metropolitan Av, no transfer at Fulton St, and A/C transfers at Hoyt-Schermerhorn (C except late nights). All three are in its Brooklyn station table. The [Brooklyn calendar](https://www.salsasegura.com/calendar?city=new-york-city&borough=brooklyn) and [Discover](https://www.salsasegura.com/discover) returned HTTP 200; this verifies reachability, not inventory. `src/features/events/api/eventsRepo.ts` filters on approved status and scopes by borough and neighborhood. The NYC Planning PDF returned HTTP 403 to a direct request, so its boundary details were not independently reverified in this run.

The draft retains its dated five-listing observation and two source discrepancies (admission and/or times) without presenting either as a current fact. Approved event-detail links and adequate current supply remain unverified. No private records were used and no listing, authorization, task record, or playbook changed.

**Measurement after approved publication:** Record the canonical page's nonbrand Search Console clicks and impressions for the Brooklyn intent, with a dated baseline and comparison window. No page or baseline exists yet; no traffic or ranking claim.
