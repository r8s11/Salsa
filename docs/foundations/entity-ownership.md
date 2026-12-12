# Entity ownership

## Purpose

State who controls a listing, an organizer profile or a DJ page. Use it before you
add a team role, a claim or an ownership check.

## Scope

Covers the ownership relations and the seams that read them. Affiliation consent
and credit permission are separate contracts:
[consent-and-revocation.md](consent-and-revocation.md) and
[workflow-lifecycle.md](workflow-lifecycle.md).

## Ownership model

Four different relations exist. Do not merge them.

| Relation | Row | Who it grants |
| --- | --- | --- |
| Entity team | `entity_members` | Owner, manager or editor of one DJ, artist, school or venue |
| Organizer team | `organizer_members` | Owner, manager or editor of one organizer profile |
| Event editor | event editor row | Edit rights on one event |
| DJ page control | `dj_owner_id(dj_id)` | The account that controls one DJ page |

Rules:

1. Membership is scoped by kind and ID. A membership on one school grants nothing
   on another school, on an event, or on the platform.
2. Platform role, entity membership and account state are independent. Read
   [authorization-contract.md](authorization-contract.md) before combining them.
3. A claim is a request. An accepted claim may create or extend membership. A
   submitted claim grants nothing.
4. Name matching never creates ownership. Canonical links use entity IDs and
   explicit join rows.
5. One active owner per listing is enforced by a partial unique index, not by a
   screen check.
6. Notices and in-app rows belong to the person they were sent to. They do not
   move when a DJ page changes owner. This is stated in the header of
   `20261201160000_notifications.sql`.

## Existing implementation references

| Topic | Source |
| --- | --- |
| Entity kinds and team gate | `20261008000000_entity_workspaces.sql` (`entity_members:29`, `entity_workspace_require:181`); `dj` added at `20261017000000_dj_profiles.sql:62` |
| Restore branches for a workspace | `20261203020000_entity_workspace_restore_branches.sql` |
| Organizer team | `20260830000001_phase6_host_organizer_access.sql:109` |
| Host edit rule | `docs/operations/integrity-verification.md` → **Audit and authority** |
| Single owner per claim | `20261201050000_entity_claims_single_owner.sql` |
| Event editors | `20261202010000_event_editors.sql` |
| DJ page owner resolver | `public.dj_owner_id(uuid)`, used in `20261201160000_notifications.sql` |
| Artist–DJ identity link | `20261202070000_dj_artist_profile_links.sql`; `artists.dj_id` |
| School–instructor affiliation | `20261205120100_school_instructor_relationships.sql` |
| Workspace UI seams | [workspace-components.md](workspace-components.md) |

## Verification status

Table names and the referenced migrations were read or listed on 2026-12-12. The
exact policy text of the entity workspaces migration was not read in full. No
membership change was executed.

## Related sessions

399 owns this contract. Consumers: 128, 215, 216, 252, 400, 401, 409, 410.

## Ownership

Session 399. A change to a membership rule updates this table.

## Known gaps

- No documented rule covers transfer of an entity between two owners. Confirm
  whether a transfer path exists before you build one.
- The DJ page ownership comment implies an owner change path without naming it.
  Find the writer before you rely on it.
- `entity_members` roles are `owner`, `manager` and `editor` for every kind,
  `dj` included. No `viewer` role exists. The check constraint is in
  `20261008000000_entity_workspaces.sql:31`, extended at `20261017000000:62`.
- No SQL test covers school–instructor affiliation ownership. See
  [test-scenario-catalog.md](test-scenario-catalog.md).

## Last verification date

2026-12-12.
