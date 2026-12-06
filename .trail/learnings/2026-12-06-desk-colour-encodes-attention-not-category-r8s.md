---
title: "Desk colour encodes attention, not category"
author: R8S
date: 2026-12-06
branch: main
id: l-952018e8
scope: repo
status: active
src: agent
touches:
  - src/components/desk/Desk.tsx
  - src/components/desk/OperatorDesk.tsx
  - src/components/desk/desk.css
  - src/components/desk/deskModel.ts
  - src/features/admin/components/common/AdminQualityBadge.css
  - src/features/host/components/HostDashboard.css
  - src/features/host/components/HostDashboard.tsx
  - src/features/workspaces/components/ClassDates.tsx
  - src/features/workspaces/components/WorkspaceFrame.tsx
  - src/features/workspaces/components/workspace.css
---

Colour on the three operator surfaces (host desk, admin portal, workspaces) follows one rule: a colour appears only where it reports a state or asks for work, and it always comes from the existing state tokens.

## Decided
- `DeskCount` carries `tone?: "unset" | "review" | "alert" | "standing"` instead of a `work` boolean. Unset meant amber work awaiting a decision, review meant `--admin-information` for a queue to read, alert meant `--desk-killed` for something stopped or flagged, standing meant slate for held drafts. A count with no tone stayed ink because it reported a total.
- Workspace masthead status words took their state colour through `data-state` on `.ws-masthead__status`, so the words and the MarginMark beside them agreed.
- Timetable flags used modifiers (`ws-row__flag--killed`, `--unset`) and booking/guestbook statuses used `data-status`: unanswered became Unset, answered Set, archived/hidden stayed neutral.
- The admin quality badge rendered only when issues existed, so it wore the warning trio permanently.

## Tried and ruled out
- Colouring every `.desk__measure-note` would also colour the workspace overview's descriptive "Linked to this listing" note, so only `noteTone="unset"` colours a note amber.

## Watch out
- Adding a count tone takes three edits: `DeskCountTone` in `deskModel.ts`, the `.desk__count--<tone>` rule in `desk.css`, and the producer in `OperatorDesk.tsx` or `HostDashboard.tsx`.
- Measured new foreground pairs: 4.8:1 or better on light surfaces, 5.8:1 or better on dark.
