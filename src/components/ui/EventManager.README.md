# EventManager

The calendar toolbar. Controlled chrome only: it renders the period, the view
switch, search and filters, and hands every change to its owner. It reads no
events and approves nothing.

```tsx
import { EventManager, type CalendarView } from "@/components/ui/EventManager";

<EventManager
  title={periodTitle}
  view={view}
  compact={isCompact}
  onViewChange={setView}
  onNavigate={navigatePeriod}
  onEventCreate={() => setSubmissionOpen(true)}
  searchQuery={query}
  onSearchChange={setQuery}
  filters={filterPanel}
>
  {calendarBody}
</EventManager>
```

## Props

| Prop | Type | Notes |
|---|---|---|
| `title` | `string` | Period label. Announced politely when it changes. |
| `view` | `month-grid \| week \| list \| cards` | Selected view. |
| `compact` | `boolean` | Narrow layout: two views, navigation above the tools. |
| `onViewChange` | `(view) => void` | Called with the chosen view. |
| `onNavigate` | `(-1 \| 0 \| 1) => void` | Previous, today, next. |
| `onEventCreate` | `() => void` | "New event" action. |
| `searchQuery`, `onSearchChange` | `string`, `(q) => void` | Controlled search. Clear focuses the field again. |
| `filters` | `ReactNode` | Rendered below the tools when truthy. |
| `children` | `ReactNode` | The calendar body, list or cards. |

## States

- Compact hides month and week; only list and cards remain.
- Search shows the metal rim only while the field has focus.
- Every control keeps its accessible name; the view row is a labelled group.

## Rules

- This is calendar chrome, not a generic page header. Do not reuse it for
  another screen's toolbar.
- Approved events, moderation and period maths stay feature-owned in
  [`Calendar.tsx`](../../features/calendar/Calendar.tsx).

## Call sites

- [`Calendar.tsx`](../../features/calendar/Calendar.tsx).
