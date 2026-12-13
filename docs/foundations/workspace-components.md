# Workspace components

## Purpose

Name the shared UI pieces for a workspace, the operator desk and a profile. Use it
before you build a form, a panel or a status line in those areas.

## Scope

Covers structure, state display and shared fields. It does not cover visual
tokens; `DESIGN.md` is the authority for Ritmo Vivo, Listings Desk and The Sleeve.

## Rules

1. Import the canonical source from `src/`. Never import from `design/`. That folder
   holds snapshots and is outside the build.
2. Use `WorkspaceFrame` for the page shell, `WorkspaceQueryState` for load, empty
   and error states, and `WorkspaceMutationStatus` for a save result. Do not write
   a fourth variant.
3. Use `WorkspaceField` for a labelled control. Use `OrderedOfferings` and
   `OfferingFormShell` for a repeatable list of offerings.
4. Keep one mutation per action. Disable the control while it runs and show the
   result in `WorkspaceMutationStatus`.
5. A role that may view but not edit sees the same frame with disabled controls and
   a stated reason. Do not hide the page.
6. Reuse the existing fixture kit in tests: `workspaceTestKit.tsx`. Do not hand-build
   a workspace per test.
7. Before you copy a component into `design/components/`, read its README rules. The
   catalog is small on purpose.

### Component map

| Component | Purpose |
| --- | --- |
| `WorkspaceFrame.tsx` | Page shell for a workspace section |
| `WorkspaceQueryState.tsx` | Loading, empty and failed states |
| `WorkspaceMutationStatus.tsx` | Saved, failed and pending feedback |
| `WorkspaceField.tsx` | Labelled field wrapper |
| `OfferingFormShell.tsx`, `OfferingActions.tsx`, `OrderedOfferings.tsx` | Repeatable offerings and their actions |
| `SchoolOfferingFields.tsx`, `InstructorTeachingEditor.tsx`, `ClassDates.tsx` | School and instructor editing |
| `SchoolRoster.tsx`, `EventJoinRequests.tsx`, `EventAssociationsPanel.tsx` | Roster and request panels |
| `DjModerationRow.tsx`, `DjDraftPreview.tsx`, `DjTopSevenEditor.tsx` | DJ workspace rows |
| `ImagePositionPicker.tsx`, `PostingStart.tsx` | Image framing and posting time |
| `src/components/desk/Desk.tsx`, `OperatorDesk.tsx`, `Galley.tsx`, `MarginMark.tsx` | Operator desk |

## Existing implementation references

| Topic | Source |
| --- | --- |
| Workspace components | `src/features/workspaces/components/` |
| Workspace tests | `workspaceSections.test.ts`; `claimInbox.test.ts`; `offeringForm.test.ts` |
| Test kit | `src/features/workspaces/pages/workspaceTestKit.tsx` |
| Desk shell | `src/components/desk/` |
| Component snapshot catalog | `design/components/README.md` |
| Visual authority | `DESIGN.md` |
| Shared primitives | `src/components/ui/` |

## Verification status

The folder contents were listed on 2026-12-12 and the snapshot catalog was read.
No component was rendered. Individual prop contracts were not read.

## Related sessions

410 owns this contract. Consumers: 208–263, 399, 410, 413.

## Ownership

Session 410. A new shared component adds a row to the map.

## Known gaps

- Only `VenueMapCard` has a snapshot README with props and call sites. The other
  components above have no documented prop contract.
- No test proves a viewer-role page renders disabled controls rather than hiding
  them.
- The desk components have no written rule for which page uses which one.
- `design/` snapshots can drift. Compare before you copy one.

## Last verification date

2026-12-12.

## Session 410 verification (2026-12-13)

Call-site-bearing components verified present: `WorkspaceFrame`, `WorkspaceField`, `WorkspaceQueryState`, `WorkspaceMutationStatus` under `src/features/workspaces/components/`; profile kit under `src/components/profile/` (e.g. `ActionGrid`, `Breadcrumbs`, `CardLabel`, `ChipList`); desk under `src/components/desk/` (`Desk`, `OperatorDesk`, `Galley`). No component was rendered this pass and prop contracts were not re-read; duplicates/drift risk and the missing desk-usage rule remain as listed in Known gaps.
