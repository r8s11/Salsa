# IconButton

An icon-only control. The accessible name is required, not optional.

```tsx
import IconButton from "@/components/ui/IconButton";
import { X } from "lucide-react";

<IconButton aria-label="Close" onClick={onClose}>
  <X size={18} aria-hidden />
</IconButton>
```

## Props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `variant` | `ghost \| outline \| danger` | `ghost` | `outline` sits on a card with a soft edge. `danger` tints rose on hover. |
| `size` | `md \| compact` | `md` | 44px target. `compact` is 36px and grows back to 44px under `pointer: coarse`. |
| `loading` | `boolean` | `false` | Shows a spinner, sets `aria-busy`, disables the button. |
| `loadingLabel` | `string` | — | Accessible name while loading, for example "Saving". |
| `aria-label` | `string` | — | Required. Name the action, not the icon. |
| `disabled` | `boolean` | — | 55% opacity, not-allowed cursor. |

## States

- Hover (fine pointer only): ghost tints to `--card`; outline lifts to
  `--card-hover` with `--border-lg`; danger fills `--red-dim`. Colour moves to
  `--red-bright` except danger, which already carries it.
- Focus: 2px `--red-bright` outline, 2px offset.
- Active: scale 0.97. Reduced motion stops the scale.

## Call sites

- [`Hero.tsx`](../marketing/Hero.tsx) — pause the ticker.
- [`SignInForm.tsx`](../../features/auth/components/SignInForm.tsx) — password reveal.
- [`EventModal.tsx`](../../features/events/components/event-modal/EventModal.tsx) — close.
- [`SaveButton.tsx`](../../features/instructor-saves/components/SaveButton.tsx) — save.

Give the icon `aria-hidden`. The button carries the name.
