# Workspace and interaction component inventory

Props, call sites and gaps for the shared profile and workspace components.
This is an audit; no component was redesigned, renamed or deleted.

## Inventory

| Component | Source | Purpose | Call sites | Design reference |
| --- | --- | --- | --- | --- |
| Profile shell and sections | `src/components/profile/ProfileHero.tsx`, `ProfileCard.tsx`, `ProfileSection.tsx`, `sections/` | one profile frame shared by every public entity page | entity profile pages (`src/features/entities/components/profiles/*`) | `DESIGN.md` Ritmo Vivo |
| Profile tiles and rows | `ProfileTile.tsx`, `RowList.tsx`, `TileGrid.tsx`, `ActionGrid.tsx` | repeated card and row layouts | profile sections | `DESIGN.md` |
| Empty states | `EmptyBlock.tsx`, `EmptyNote.tsx` | no-data state inside a profile or desk | profile sections, desk pages | `DESIGN.md` |
| Trust labels | `TrustLabels.tsx` | control / affiliation / credential labels | instructor profile | `instructor-metrics.md`, `eligibility-and-evidence.md` |
| Desk shell | `src/components/desk/Desk.tsx`, `OperatorDesk.tsx`, `Galley.tsx` | layout shell for the Listings Desk | admin and host pages | `DESIGN.md` Listings Desk |
| Desk metric list | `InstructorMetricList.tsx` | state-word metric rows | instructor stats | `instructor-metrics.md` |
| Buttons and links | `src/components/ui/Button.tsx`, `ButtonLink.tsx`, `IconButton.tsx`, `RubberSegment.tsx` | actions | everywhere | `DESIGN.md` |
| Dialogs | `AdminConfirmDialog.tsx`, `AdminFilterDrawer.tsx`, `AdminDuplicateEventDialog.tsx`, `ComposerEntitySelect.tsx`, `ComposerPreview.tsx`, `EventModal.tsx`, `AccountDeletionDialog.tsx` | modal surfaces | admin, public event, account | `DESIGN.md` |

## Reuse rule

A new workspace or profile surface reuses the profile shell and section components
for public pages and the Desk shell for operator pages. A new button is
`Button`/`ButtonLink`/`IconButton`, never a styled `<a>` or `<button>`. A new
dialog reuses the focus-trap, Escape, background `inert` and body-lock mechanics
already proven in `EventModal` rather than re-implementing them.

## Duplicates and the smallest consolidation

- Dialog focus-trap and Escape logic is repeated: `EventModal` (full mechanics with
  `inert` and body lock), `AccountDeletionDialog` and `AccountPage` (each a local
  `trapFocus` handler), and the admin dialogs (each a `role="dialog" aria-modal`
  block). Smallest consolidation: one `useModalFocus` hook (initial focus, trap,
  Escape, restore) adopted by the admin dialogs first, since they share the simplest
  shape; `EventModal` keeps its extra `inert`/body-lock behavior.
- Button-like link styles repeat between `ButtonLink` and hand-styled anchors in the
  Desk; the rule above (always `ButtonLink`) is the fix, not a new component.
- No component is deleted: each has a live call site.

## Accessibility contract

- **Focus:** a dialog moves focus in on open (to the always-visible Close or the
  first field), traps Tab inside, restores focus to the opener on close, and closes
  on Escape. A drawer or menu does the same.
- **Status text:** loading, empty and error states are announced (`role="status"`
  for progress and empty, `role="alert"` for errors) and never rely on color alone.
- **Touch targets:** interactive controls are at least 44px in the touch dimension
  (`Button.css` `min-height: 44px`). The compact button is 36px tall and is used 23
  times, mostly in the public header; on touch layouts its hit area is padded by the
  surrounding nav item. Treat 44px as the rule and 36px as a desktop-only exception.

## Gaps

- The compact (36px) button is below the touch target size and is not consistently padded.
- Focus-trap logic is duplicated across at least six dialog surfaces.
- No shared drawer primitive: `AdminFilterDrawer` and the header menu each build one.
