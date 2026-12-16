# Dependency cleanup — 2026-12-11

Point-in-time audit of every `needs` edge in the open backlog (96 tasks, 187 edges).
`backlog.yaml` is the authority; playbook `**Needs:**` and tracker `Needs` are mirrors.
No dependency was removed to raise the ready count. No task status, hold, model
restriction or acceptance criterion changed.

## Classification legend

- required-implementation / required-db-api-contract / required-security / required-verification — preserved.
- administrative / owner-approval / historical/obsolete / incorrectly-grouped-independent — removal candidates.

## Removed edges

| Dependent | Removed need | Class | Justification |
| --- | --- | --- | --- |
| 164 | 62 | historical/obsolete | 62 was member-posting verification and a shipped copy fix (`sessions/062-*.md:17`). 164 re-walks live artist/DJ behavior and never consumes 62's output. A residual DJ `entity_workspace` bug is a separate finding, not a prerequisite. |
| 79 | 69, 72, 77 | historical/obsolete | No playbooks remain; 79's handoff records the guide shipped in `549b446` (`sessions/completed/079-organizer-poster-quickstart.md:17`). Historical same-phase grouping only. |
| 79 | 157 | administrative | 157 is `done` in tracker (`phases.md:184`) and 79's handoff states so (`079:17`). Stale satisfied edge; its public flyer review contract remains described in the guide. |
| 80 | 66, 74, 75, 76, 78 | historical/obsolete | 80's handoff verifies all five guides, links and anchors against shipped screens (`080:15-22`). 66/76 are already done; 74/75 have no remaining playbook. Historical grouping, not required output. |
| 91 | 82 | incorrectly-grouped-independent | 82 owns partner-kit copy and activation definition; 91 drafts a QR kit with its own CTA, parameters and scan evidence (`091:6-7,13`). Same phase, no consumed output. |
| 96 | 93 | incorrectly-grouped-independent | 96 names `AdminAnalyticsPage`, analytics docs and 94's capture inbox as sources (`096:5`); the 93 desk sweep is not named. Grouped only because 95 also drops 93. |
| 124 | 123 | administrative | 123 is read "for the closing report" only (`124:11,30`); reminder build consumes 122 and 115. Report input, not implementation dependency. |
| 124 | 129 | administrative | Playbook states "Neither session depends on the other" (`129:15`); 129 is read only for the closing report (`124:11,30`). |
| 204 | 203 | owner-approval | 203 is an owner-held consented-interview task (`203:6`). 204 selects a city from available stewards/responders, sourced from the 202 inventory and existing desks (`204:4-7`, `195:7,34`, `202:52`, `218:4`); no interview output is named. Keep 206. |
| 232 | 231 | incorrectly-grouped-independent | 232 proves revocation, deletion and unauthorized playback (`232:7`); 231 defines the three-part feedback format and optional timestamp (`231:7`). No acceptance case consumes that format. Keep 229, which owns the revocation window contract. |
| 237 | 226 | historical/obsolete | 237 is a continue/pause/expand decision from measured loop results (`237:7`); 226 is a sequencing placeholder for the text pilot. The clip gate is owned by 229/232, not 226. Keep 236. |
| 268 | 267 | owner-approval | 267 is blocked on owner approval of spend/refund rules (`267:8`). 268's atomic earned/reserved/spent/returned ledger can be built and tested from 266's rules; activation of spending stays gated by 267 (`195:142,148`). |
| 271 | 270 | historical/obsolete | 271 compares spend rules with the informal prompt and requires its own owner approval (`271:6`); 270's fair reviewer queue is not an input to that comparison (`195:146`). Keep 226 as the free-text baseline. |

## Retained edges (examples where removal would have been wrong)

- `126 → 169`: 169 supplies the auditable participation source; without it 126 cannot decide whether a review write path exists (`126:16`, `118:43-47`, `169:6`). Parked, but a genuine proof gate.
- `127 → 126`, `128 → 127`: moderation status and audit are the publish gate (`127:14-20`, `128:15,25`).
- `133 → 131,132`, `113 → 112`, `124 → 115`, `129 → 121,122,113`: named RPC/column contracts.
- `209,211,215,216 → 208`, `211 → 215,216`, `227 → 226`, `229 → 227,228`, `232 → 229`: server-enforced membership, denial, moderation and revocation contracts (`205:23`, `195:153`, `208 eval:37-63`).
- `139 → 136,137,138`, `141 → 139,140`, `142 → 141`, `110 → 139,140,141,142`: verification evidence chains, not administrative ordering.
- `164 → 57,58,59,66,76,80,150`, `165 → 164`, `87 → 84`, `88 → 43`, `89 → 83`, `91 → 84`, `92 → 83,84,85,86,87,88,89,90,91`, `95 → 93,94`, `96 → 94`, `97 → 95,96`: concrete implementation or conditional journey inputs.
- `264 → 226`, `265 → 264`, `266 → 265`, `267 → 266`, `269 → 268`, `270 → 269`: credit rules depend on a useful, safely moderated text feedback loop (`195:148`).
- `250,251,252,253 → ...`, `254,255,256,260,261 → ...`: consent and authority gates own those pilots.

## Human-dependent work still present

Owner approval / consent still blocks 203, 226, 229, 234, 241, 247, 250, 253, 255, 260,
267 and 271 by their own status. Removing the edges above does not activate them;
each still needs its recorded decision. Tasks 90 and 94 remain `awaiting verification`
on their own missing acceptance captures, not on prerequisites.

## Verification

Applied to `backlog.yaml`, the 11 named playbook `**Needs:**` lines and the matching
`phases.md` tracker rows. Edge count 187 → 170 (17 edges removed, 11 tasks changed).
No status, hold, assignment, acceptance criterion or model restriction changed.

- `npm run check:plan` — "Plan records are consistent: 96 open tasks." Pass.
- Graph check — no cycles, no duplicate `needs` entries. Pass.
- `npm run plan:ready` — ready 3 → 4; **204** newly eligible (needs only 206, done with evidence).
- `npm run plan:blocked` — still 93 blocked; owner-held and verification-gated chains remain.
- `npx vitest run scripts/check-plan.test.mjs scripts/plan-claim.test.mjs scripts/plan-approvals.test.mjs` — 3 files, 113 passed, 1 skipped. Pass.
- `npm run check:docs` — "Documentation checks passed." Pass.
- `npm run check:evidence -- --session 204` — no handoff yet; 204 remains pending implementation, not falsely complete.

Timestamp: 2026-12-11. Working-tree state: uncommitted patch on `main`, no claims held.
