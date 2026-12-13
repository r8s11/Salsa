# Journey verification

## Purpose

State how a multi-step user journey is proven. Use it before you report that a
flow works end to end.

## Scope

Covers the journeys that cross more than one screen or one role, and the evidence
each step needs. It does not replace the test catalog; see
[test-scenario-catalog.md](test-scenario-catalog.md).

## Rules

1. A journey is proven step by step. Name the actor, the action, the expected
   result and the observed result for each step.
2. Every step carries a command, its exit status or output, the date and the tested
   state (commit or working tree). For a UI step, add a screenshot path.
3. No screenshot means the UI step is unverified. Say so. Do not write "looks
   right" without one.
4. Use a disposable database for a database step. Never prove a journey against
   production.
5. A journey that needs two roles needs two sessions or two signed-in accounts.
   Do not prove a two-sided flow with one actor.
6. State what was not exercised: live email, payment, external provider, mobile
   width, slow network.
7. Record the journey in the session evidence folder, not in this contract.

### Journey list

| Journey | Steps | Default proof |
| --- | --- | --- |
| Submit to publish | Submit, moderator approves, event appears in calendar and detail page | SQL plus screenshots |
| Member self-publish | Enable, submit, auto-publish, public read | RPC plus screenshot |
| Claim to workspace | Claim, review, accept, open workspace, edit a section | RPC plus screenshots |
| Invite to credit | Invite, accept, credit appears, remove, credit hidden | RPC plus screenshots |
| Inquiry to close | Send, view, respond, accept, complete, cancel | RPC plus screenshots |
| RSVP to check-in | RSVP, host checks in, reverse, attendee list | RPC plus screenshots |
| Report to action | Report, moderator action, content hidden | SQL plus screenshots |
| Shop to checkout | Collection, product, cart, checkout handoff | Manual provider steps |
| Instructor profile | Sign in, edit, save, public profile shows the change | Screenshots |

## Existing implementation references

| Topic | Source |
| --- | --- |
| Acceptance runner used for RPC journeys | `scripts/artist-rsvp-acceptance/verify.mjs` |
| Evidence format for a handoff | `docs/plans/phases-rules.md`; `scripts/check-acceptance-evidence.mjs` |
| Scenario data for each journey | `docs/operations/test-scenario-catalog.md` |
| Shop steps | `docs/operations/shopify-storefront.md` |
| Auth steps | `docs/operations/account-security-sessions-verification.md` |

## Verification status

No journey was run for this contract. The list maps each journey to existing
scenarios and runbooks.

## Related sessions

413 owns this contract. Consumers: 136–142, 208–263, 404, 409, 414.

## Ownership

Session 413. A new journey adds a row to the list.

## Known gaps

- No journey checklist file exists yet. Session 413 writes one per journey when it
  runs it.
- No browser automation exists. Every UI step is manual.
- Live email, payment and third-party delivery are not proven by any automated
  step.
- A two-role journey has no reusable two-session fixture.

## Last verification date

2026-12-12.

## Session 413 verification (2026-12-13)

Routes verified in `src/app/App.tsx`: `/onboarding`, `/signin`, `/host`; `RequireOnboarding` referenced across the app shell. No journey was executed in a browser this pass, so no success is claimed beyond route existence. Per-journey checklists remain to be written when each journey is actually run; two-role fixture still missing.
