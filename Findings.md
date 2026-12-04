## 2026-12-01 — Triage

Every finding recorded before this entry, from 2026-11-27 to 2026-12-01, was checked against the code and moved into sessions in [docs/plans/phases.md](docs/plans/phases.md) (sessions 1–15). The original entries remain in git history. Append new findings below.

## 2026-12-01 — Triage (second)

The impeccable polish run and the critique + audit run on `src/features/entities/components/` (both 2026-12-01) were checked against the code and moved into [docs/plans/phases.md](docs/plans/phases.md): new sessions 35–39 (stage A), 40 (B), 44 (C), 41–43 and 45–48 (new stage J, directory and profile usability), and 49 (parked: apply DJ migrations to the dev database); session 8 widened to cover the entity-component type sizes and profile card radius. The original entries remain in git history. Append new findings below.

## 2026-12-03 — Triage

Checked the post-cutoff findings and both proposal lists against current source and existing handoffs. [Phases](docs/plans/phases.md) now assigns sessions 143–151 to DJ profiles, Discover filters, Desk review and time, account controls, tokens, chrome and DJ vinyl previews. Sessions 152–154 are parked for manual proof, owner decisions and rollout gates. Widened 62, 73, 76, 109 and 111; [the sessions 1–100 index](docs/plans/phases-through-100.md#proposal-triage--2026-12-03) records earlier proposal dispositions.

Closed implemented or superseded work rather than duplicating it. No production change or push was approved. Previous tracked entries remain in git history; recent critique evidence remains in `.impeccable/critique/`. Append new findings below.

## 2026-12-03 — `impeccable detect` (session 149)

### Recommended actions

- Decide whether to formalize the existing 20px workspace denied-title step or change it. Session 8's app ramp already includes 20px; DESIGN.md's named detector steps do not.
- Decide whether the public shop popover shadow and shared portrait elevation/corners need new design tokens. Preserve photo fallback art and the documented DJ sleeve values. Leave unrelated Discover heading ramps to their own pass.

## 2026-12-03 — session 70 (flyer suggestion review)

- `AdminEventEditor.applyExtraction` restores fields the admin edited after `applyExtractionToDraft`, but the "Filled …" banner still lists them (e.g. a deliberately cleared title is reported as filled). Report only fields that actually changed.
- The submit page (`SubmitEventPage`) renders `FlyerExtractionPanel` without `imageUrl` or `entered`, so public submitters get the "Needs review" label but no flyer-beside-suggestions view and no missing/conflicting date, time or venue flags. Decide whether to pass them there.

## 2026-12-03 — session 71 (bulk flyer review flow)

- `html { scroll-behavior: smooth; }` in `src/styles/global.css` has no `prefers-reduced-motion` guard. Every programmatic `scrollIntoView()` without an explicit `behavior` inherits it, including callers that pass `behavior: "auto"` for reduced motion (8 files call `scrollIntoView`). Gate the rule behind `prefers-reduced-motion: no-preference`.
- A skipped flyer in the bulk import cannot be brought back; its upload is removed. If skipping by mistake is common, offer "Undo skip" while the batch is open.

## 2026-12-03 — session 72 (bulk flyer save outcomes)

- `organizer_create_event` and `save_event_with_entities` take no idempotency key, so a lost response cannot be retried safely. They now throw `UncertainWriteError`, but the single-event create pages (`HostCreateEventPage`, the admin editor via `useAdminEvents`) only show the message and still let the person resubmit. Add a client request id the RPC deduplicates on, or give those pages the bulk import's "check first" state.
- An uncertain row's flyer upload is no longer cleaned up on leave, because the event may use it. If the event was never created, that file stays in storage.

## 2026-12-03 · Session 76 (workspace profile preview)

- Dev DB (parrot) lags the repo: `djs.image_position` does not exist, and the only dev DJ (`dj-test-segura`) has no photo; dev also has no storage service. The DJ crop acceptance (framing picker vs public portrait at 390/1280) cannot run on dev until migrations are applied (`salsa-devdb-migration-catchup`, needs approval) or it runs on the local `verify.mjs --serve` stack with a seeded photo.
- Instructor `organization` reaches the public page only through `public_entity_detail`'s `coalesce(description, organization)` fallback, so the workspace cannot honestly label it public or private. Decide whether Organization should be its own public field or management-only.

## 2026-12-04 · Session 78 (help task finder, mobile-native pass)

- Site-wide mobile baseline is missing: `index.html` has no `viewport-fit=cover`, one `theme-color` for both schemes, and no global `-webkit-tap-highlight-color: transparent` or `touch-action: manipulation` on controls. Session 78 scoped `touch-action` and coarse-pointer 44px targets to help navigation only; a site-wide baseline needs its own session and a real-phone check.
- Headless WebKit here does not emulate `(pointer: coarse)`, so coarse-pointer target sizes cannot be measured in the browser tool; confirm the help navigation's 44px targets on a phone.
