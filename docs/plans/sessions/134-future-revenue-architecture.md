# Session 134: Design future revenue records without building any, and close Phase 11

**Phase:** 11 · Future business (design only; not a release prerequisite)
**Runner:** Luna
**Needs:** 118

Documentation only. No runtime change of any kind: no payment integration, table, column, flag, route, UI or Shopify configuration, and no change to ranking, eligibility or inbox access. The single deliverable is `docs/plans/instructor-future-revenue-design.md`. It is a design for a later, separately approved feature, and its absence blocks no release.

## Read

- [Session rules](../phases-rules.md), the Phase 11 row of the [roadmap extension design](../../superpowers/specs/2026-12-02-instructor-roadmap-extension-design.md) and "Boundaries and future opportunities" of the [pilot design](../../superpowers/specs/2026-12-02-instructor-ecosystem-design.md).
- Handoff of 118 and the release evidence it points to; the 110 report `docs/plans/instructor-release-report.md` and the Phase 12 report `docs/plans/instructor-phase-12-analytics-report.md` if they exist. Record whether useful connections have been demonstrated. If not, the design still proceeds and says that nothing commercial may start.
- Canonical identities to reference, read-only: `instructors` and `public_instructors` (`20260929000000_flyer_entity_foundation.sql`), schools and `school_classes`, `school_private_offers` (`20261008000000_entity_workspaces.sql`), the offer IDs from 102, events and `event_credits`, DJ pages (`djs`).
- Read `docs/operations/shopify-storefront.md` and current `src/features/shopify/` product, cart and checkout boundaries. Distinguish verified limits from historical readiness reports. Do not change the shop.

## Do

1. **Audit.** In the design, one short table of what exists and what a commercial record could reference, with reuse and gap. No inference that a Shopify product relates to any instructor.
2. **Describe all ten items**, one block each, in this order: optional instructor subscriptions; clearly labeled featured profiles; online lesson payments; commissions; lesson packages; gift certificates; school memberships; paid instructional content; corporate leads; shop merchandise. Every block states: what it is in one sentence; who owns the commercial record (platform, instructor, school or the Shopify merchant store); which existing IDs it may reference (instructor, school, event, offer, DJ, or an existing Shopify product or variant ID, as applicable) and that the reference is one way; what it must never change (eligibility, organic ranking, ownership, inbox authorization, public profile visibility); what evidence and approvals must exist before it starts; and which owner decisions are open, each with a named owner and a blocking condition.
3. **Cross-cutting rules**, in one section, each testable by a later reviewer:
   - A commercial record never gates or reorders organic discovery. No mandatory fee or paid eligibility. No paid placement of any kind in the initial release.
   - A future featured or sponsored profile appears only in a separate, clearly labeled placement. Organic results retain the 117 ranking contract tested by 109.
   - Private inquiry data, messages, email addresses and analytics are never sold, shared with a seller or used to target a commercial offer. Corporate leads share contact details only with the lead's explicit consent for that purpose.
   - Price shown on an offer stays display-only until a separate feature approves payment; unknown price is never free.
   - Shop merchandise stays in the existing Shopify feature: instructors, schools and offers may link to a product by its existing ID, and the shop receives no instructor or inquiry data. The shop keeps its own cart, checkout and readiness blockers.
   - Payments, refunds, tax, chargebacks, gift-certificate liability, memberships and subscription cancellation need legal and finance review before any build. State that review as a gate, not a decision.
   - Describe records by owner and references only. Do not draw table layouts or columns.
4. **Entry gate.** List what must be true before any item may be proposed: documented evidence of useful connections (118's evidence and 133's observed baseline), the owner's written approval of the specific feature, and a fresh session plan. Nothing in this design is scheduled.
5. **Phase 11 report**, as the closing section, with the contract's nine parts: existing-infrastructure audit; implementation summary (design only); files changed (this document and nothing else); database changes (none); security considerations; tests run (`not run`, design only, with the reason); outstanding issues and owner decisions; acceptance criteria; recommended next phase (14 pilot migration is independent; revisit this design only after the gate). Mark it design only.

## Done when

Mandatory checks: ten-options, no-integration, scope, docs

- `docs/plans/instructor-future-revenue-design.md` has a block for each of the ten items, with owner, references, never-change list, gate and open decisions all filled. Check by counting the ten headings.
- `rg -n -i "create table|alter table|stripe\.|checkout session|price_id|apiKey|secret" docs/plans/instructor-future-revenue-design.md` finds nothing that reads as a table definition, credential or integration step.
- `git status` shows only the new design page: no change under `src`, `supabase`, `api`, `scripts` or Shopify config. No fee, flag or payment setting was created.
- `npm run check:docs` passes and relative links resolve.

## Handoff

Three lines. (1) The design path and whether the useful-connection gate is met. (2) Open owner decisions and legal or finance gates with owners. (3) Checks run (docs check, grep, git status). State that this phase is design only and not a release prerequisite.

- Files: `docs/plans/instructor-future-revenue-design.md` maps ten revenue options to existing IDs and documents guardrails and approvals. No runtime change.
- Verification: `rg -c '^### [0-9]+\.' docs/plans/instructor-future-revenue-design.md` (10 headings); `rg -n -i 'create table|alter table|stripe\.|checkout session|price_id|apiKey|secret' docs/plans/instructor-future-revenue-design.md` (no matches); `npm run check:docs` (passed); before/after `git status --porcelain=v1` (only the design artifact added by this task before closeout).
- Checks: `npm run check:docs` passed; ten headings present; forbidden patterns absent; scoped status verified.
- Check ten-options: passed — 10 option headings with owners, references, guardrails and decisions.
- Check no-integration: passed — forbidden patterns had no matches.
- Check scope: passed — only the design artifact added before closeout; no runtime changes.
- Check docs: passed — `npm run check:docs`.
- Result: PASS.
- Tested state: working tree on `9e5e7939`.
- Timestamp: 2026-12-13T22:34:58Z.
- Limitations: useful-connection gate not met; no runtime tests needed or run. Design only, not a release prerequisite.
