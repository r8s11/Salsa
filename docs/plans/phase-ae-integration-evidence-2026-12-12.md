# Phase AE integration evidence — 2026-12-12

## Scope and state

Appended sessions 382–396 to `backlog.yaml` and `phases.md`, with 15 new individual playbooks under `sessions/`. Added the reuse matrix and optional waves at `/Volumes/SANDISK USB/work/marketing/Salsasegura/docs/growth/phase-ae-reuse-matrix.md` and linked it from that workspace's README. No existing task was edited, reordered, renumbered, or assigned a new dependency. No application code, migration, deployment, commit or push was performed.

The growth workspace was available. The working-tree `AGENTS.md` already points to its canonical absolute path and routes sessions 272–396; this integration did not edit that pre-existing uncommitted instruction. The pointer is absent from HEAD. `docs/plans/` is locally gitignored, including the backlog, tracker, playbooks and this evidence. Their presence on this machine is not evidence they will be included in a normal commit or available on another machine. The external growth workspace is not a Git worktree.

## Inventory anchors

- Public event and entity reads: `src/features/events/api/eventsRepo.ts`, `src/features/entities/api/entitiesRepo.ts`, approved `public_events` and other public projection views; event datetime conversion in `src/features/events/model/convert.ts`.
- Public routes and metadata: `src/shared/seo/routeMeta.json`, `publicPaths.mjs`, `useDocumentMeta.ts`, `src/utils/seo.ts`, and `scripts/public-routes/` sitemap, prerender and SEO smoke check.
- Existing publication: canonical help Markdown under `docs/user-guides/` and its help renderer; this is not evidence of a general-purpose content CMS.
- Analytics and attribution: `src/shared/analytics/posthog.ts`, `attribution.ts`, `privacySignal.ts` and event-touch instrumentation. Existing flags/settings must be checked per session; a dedicated experimentation platform is not assumed.
- Discovery and sharing: `EventCard`, `RelatedEventsStrip`, `VenueMapCard`, `MetroExplorer`, `EventShareControls`, `InstagramStoryShare`, `eventSharing.ts` and existing calendar/ICS utilities.
- Email/notification functions include `send-submission-email`, `send-member-digest`, `send-member-engagement` and inquiry notification functions. Their existence is not permission for outreach.
- External source verification, contracts, research and city profiles already exist under the growth workspace; the integration linked them rather than duplicating the knowledge base.

## Validation

2026-12-12: `npm run check:plan` passed: 207 open tasks, versus 192 before the append. `npm run check:docs` passed. A Node assertion parsed both backlog snapshots and verified that all 192 previous open records were identical and in the same order, both original backlog and tracker files remained byte-for-byte prefixes, exactly IDs 382–396 were appended with stage `AE`, status `todo` and `needs: []`, all 15 referenced playbooks exist and contain the required execution sections, and the matrix covers every ID. The current historical plan scan found no phase AE or ID 382–396 task collisions. `npm run --silent plan:ready -- --json` exposes eligible IDs without mutating priority; `plan:next` with available non-account capabilities still selected 287, not an AE task.

## Limitations and coordination

No live production or marketing data was researched and no growth implementation session was executed. The historical collision scan covers the plan files available on this machine; ignored or unavailable historical material cannot be verified. Claims are per task, not file locks: shared external documents require agents to inspect `npm run plan:claims`, coordinate, read the latest version and avoid concurrent writes. In particular, 382/396 overlap on `architecture.md`, 383/389 on `public-data-contract.md`, 390/395 on `distribution-channels.md`, and 384/393 in `templates/`. Unavailable or occupied surfaces require a bounded evidence-backed fallback.
