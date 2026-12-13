# Application foundations

## Purpose

Shared technical contracts for Salsa Segura. An agent reads the contract before it
changes a shared mechanism. A contract names the existing code. It does not replace it.

## Scope

This folder is the index. It covers the mechanisms that more than one feature
depends on. It does not hold runbooks, plans, audits or marketing guidance.

## Validating the matrix

The reuse matrix holds one record per capability. Each record has a status, its
implementation paths, its consumers, its foundation session and a reuse policy.

Before you add a record, check these rules:

- The status is one of `verified`, `partial`, `missing` or `unverified`.
- Every path in `implementation_paths`, `documentation_references` and
  `test_coverage` exists.
- Every session ID has a playbook in `docs/plans/sessions/`.
- The capability ID is unique.
- The three reuse-policy flags stay `true`.

Parse the file after an edit:

```bash
python3 -c "import yaml; m=yaml.safe_load(open('docs/foundations/capability-reuse-matrix.yaml')); print(len(m['capabilities']), 'capabilities')"
```

Session IDs are plain integers. Do not zero-pad them, because YAML reads `067` as
octal.

## Existing implementation references

The authoritative sources stay where they are:

- `AGENTS.md` for repository rules, commands and layouts.
- `docs/operations/` for maintained runbooks.
- `docs/plans/` for tasks and playbooks.
- `src/` and `supabase/migrations/` for the implementation.

## How to use this folder

1. Find the capability in the table below.
2. Read its contract.
3. Edit the implementation the contract names. Do not add a second mechanism.
4. If the contract is wrong, correct it in the same change.

Every contract states: purpose, scope, implementation references, verification
status, related sessions, ownership, known gaps and its last verification date.
"Verified" means the source was read on the stated date. It never means a runtime
test passed.

## Capability locator

| Capability | Contract | Start reading here |
| --- | --- | --- |
| What exists, and where | [capability-inventory.md](capability-inventory.md) | `src/features/*/api/`, `supabase/migrations/` |
| Which mechanism to reuse | [capability-reuse-matrix.yaml](capability-reuse-matrix.yaml) | the canonical seam named per capability |
| Roles, membership, account state | [authorization-contract.md](authorization-contract.md) | `is_admin()`, `is_moderator()`, `entity_workspace_require()` |
| Member username ownership and public addresses | [member-usernames.md](member-usernames.md) | `change_member_username()`, `public_member_profile()` |
| Who owns a listing or is affiliated with one | [entity-ownership.md](entity-ownership.md) | `entity_members`, `organizer_members`, `dj_owner_id()`, `school_instructor_relationships` |
| Request and review states | [workflow-lifecycle.md](workflow-lifecycle.md) | `docs/operations/workflow-lifecycle-contract.md` |
| Consent, opt-out, removal, expiry | [consent-and-revocation.md](consent-and-revocation.md) | `event_credit_removals`, `dj_blocks`, notification categories |
| Who did what, when | [audit-contract.md](audit-contract.md) | `audit_logs`, `log_event_change()`, history tables |
| Email, in-app notice, reminder | [notification-contract.md](notification-contract.md) | `notifications`, outbox tables, `my_notifications()` |
| Reports, hiding, review decisions | [moderation-contract.md](moderation-contract.md) | `content_reports`, `event_submissions`, guestbook |
| Proof and eligibility rules | [eligibility-and-evidence.md](eligibility-and-evidence.md) | submissions, check-in, coverage score |
| Retry, duplicate, undo | [idempotency-and-reversals.md](idempotency-and-reversals.md) | `client_key`, revisions, removal rows |
| Dates, time zones, recurring rows | [occurrence-and-timezone.md](occurrence-and-timezone.md) | `src/features/events/model/convert.ts` |
| Public visibility and cache | [visibility-and-cache.md](visibility-and-cache.md) | `public_events`, `public_active_locations` |
| Images, uploads, bucket access | [media-access-contract.md](media-access-contract.md) | `storage.buckets`, `storage.objects` policies |
| Workspace and desk UI pieces | [workspace-components.md](workspace-components.md) | `src/features/workspaces/components/` |
| Metrics without exposing people | [analytics-privacy.md](analytics-privacy.md) | `docs/operations/analytics.md` |
| Test fixtures and scenarios | [test-scenario-catalog.md](test-scenario-catalog.md) | `docs/operations/test-scenario-catalog.md` |
| End-to-end journey proof | [journey-verification.md](journey-verification.md) | session evidence folders |
| Regression, migration, release gates | [release-validation.md](release-validation.md) | `package.json`, `.github/workflows/` |
| Dispatch order for foundation work | [execution-waves.md](execution-waves.md) | `docs/plans/backlog.yaml`, `plan:next`, `plan:claim` |

## Boundaries

- Growth, marketing, SEO strategy and audience research live outside this
  repository at `/Volumes/SANDISK USB/work/marketing/Salsasegura/docs/growth`.
  Do not copy them here. Do not link this folder from there as a source of
  strategy.
- This repository is authoritative for implementation, security, permissions,
  migrations and tests.
- Plans and audits are dated evidence. Read the code before you follow them.

## Verification status

Source read on 2026-12-12. No database was queried. No test or build was run for
these documents.

## Related sessions

397–414 (Stage AF: core application foundations). Each contract names its owner.

## Ownership

Session 397 owns this index. The owner of a contract updates its index row.

## Known gaps

- The two admin predicates are not reconciled. See
  [authorization-contract.md](authorization-contract.md#known-gaps).
- Reviews, community requests, feedback requests and recognition have no schema.
  Their contracts are policy only.
- `npm run check:docs` checks the Markdown in this folder. It does not check the
  YAML reuse matrix.

## Last verification date

2026-12-12.
