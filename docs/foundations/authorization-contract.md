# Authorization contract

## Purpose

State how the server decides who may act. Use it before you add a policy, an RPC
guard or a UI permission check.

## Scope

Covers role predicates, membership gates, account state and entity state. It does
not cover one workflow's transitions; that is
[workflow-lifecycle.md](workflow-lifecycle.md).

## Rules

1. Resolve the actor from `auth.uid()` and stored membership. Never trust a role
   parameter from the client.
2. Check three things together: the account is active, the entity is active and
   not archived, and the caller holds the exact membership for the action.
3. Use the narrowest existing seam. The seams are role predicates, entity
   membership, organizer membership and event editors.
4. Keep platform role, resource membership and account state independent. An
   administrator override for one RPC does not apply to another.
5. Revoke table access from `public`, `anon` and `authenticated`. Grant execute
   on the RPC to the exact role. This is the pattern in
   `20261201160000_notifications.sql` and `20261201150000_content_reports.sql`.
6. For a hidden row, return the same not-found answer as for a missing row.
   `instructor_inquiry_not_found` is the reference.
7. Do not derive permission from a status word. An `approved` claim grants
   membership. An `approved` listing request only records a decision.

### Error codes

| Code | Use |
| --- | --- |
| `42501` | Missing role, inactive account, or a target the caller may not see |
| `P0002` | Row absent, or hidden from this caller |
| `22023` | Malformed argument, including an unknown role list |
| `23505` | A duplicate active request |
| `55000` | An invalid transition, or a second decision |
| `40001` | A stale revision |
| `23514` | A legacy refusal, kept for compatibility |

## Existing implementation references

| Predicate or seam | Source |
| --- | --- |
| `is_admin()` | `20260830000001_phase6_host_organizer_access.sql:148` |
| `is_moderator()` | `20260817000000_event_submissions.sql:25` — reads JWT `app_metadata.role` in `('admin','moderator')`; execute granted to `authenticated` |
| `is_platform_admin()` | `20260901235959_platform_admin_function.sql:9` |
| `account_is_active(uuid)` | used in policies, for example `20260817000000_event_submissions.sql:144` |
| `entity_workspace_require(kind, id, allowed[])` | `20261008000000_entity_workspaces.sql:181` |
| `organizer_members` | `20260830000001_phase6_host_organizer_access.sql:109` |
| `event_credit_require_manager` | named in `docs/operations/workflow-lifecycle-contract.md` §3 |
| `instructor_inquiry_provider_lock` | `20261202080000_instructor_inquiries.sql` |
| `can_manage_event_attendance` | `20260831000000_phase5_host_attendance.sql` |
| Authority audit table | `docs/operations/integrity-verification.md` → **Audit and authority** |

## Verification status

Predicate names, signatures and two definitions were read on 2026-12-12. The
`is_admin()` and `is_platform_admin()` bodies were not read. No policy was
executed and no database was queried.

## Related sessions

398 owns this contract. Consumers: 215, 216, 252, 399, 400, 402, 404, 409.

## Ownership

Session 398. A change to a predicate updates this contract in the same change.

## Known gaps

- Two admin predicates exist and their difference is not written down. Read both
  bodies before you copy a guard. Sessions 398 and 215–216 must reconcile them.
- `account_is_active()` is call-site specific. Do not assume it checks for a
  profile row.
- No test proves that a suspended or deleted account is refused on every RPC.
- The UI permission helpers (`src/features/host/hooks/useHostCapabilities.ts`)
  are not mapped to their server guards.

## Last verification date

2026-12-12.
