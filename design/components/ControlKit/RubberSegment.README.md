# RubberSegment

A selection thumb that stretches to cover the old and new slot, then contracts
onto the new one. The slots stay real buttons or links; the thumb is decoration
and is hidden from assistive tech.

```tsx
import RubberSegment from "@/components/ui/RubberSegment";

<RubberSegment
  className="calendar-view-pills"
  role="group"
  aria-label="Calendar view"
  items={["month-grid", "week", "list"]}
  value={view}
  itemSelector=".pill"
  fitHeight
>
  <button className="pill" aria-pressed={view === "month-grid"}>Month</button>
</RubberSegment>
```

## Props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `items` | `readonly string[]` | — | Slot keys in DOM order. |
| `value` | `string \| undefined` | — | The selected key. Not in `items` means no thumb. |
| `itemSelector` | `string` | — | Finds the slots inside the track, in the same order as `items`. |
| `fitHeight` | `boolean` | `false` | Clips the thumb to the slot height too. Use it with padded tracks. |

All other `<div>` props pass through.

## Behaviour

- It measures the track and the slots, so any inset or padding works.
- A moved slot retargets the thumb; unrelated reflow does not.
- Under `prefers-reduced-motion: reduce`, the thumb jumps to the slot.
- Shortest honest use: two or more honestly equivalent choices.

## Call sites

- [`Calendar.tsx`](../../features/calendar/Calendar.tsx) — city switch.
- [`EventManager.tsx`](./EventManager.tsx) — calendar views.

The thumb tint is the dock's rose rubber. A track may override the tint in its
own CSS; do not add a second thumb component.
