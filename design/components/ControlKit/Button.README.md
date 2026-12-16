# Button

The one high-priority public action, plus its quieter siblings.

```tsx
import Button from "@/components/ui/Button";

<Button onClick={save}>Save event</Button>
<Button variant="secondary" size="compact">Cancel</Button>
<Button loading loadingLabel="Saving…" block>Saving</Button>
```

## Props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `variant` | `primary \| secondary \| ghost \| danger` | `primary` | One variant per weight. Never add a fifth. |
| `size` | `md \| compact` | `md` | `md` is 44px tall. `compact` is 36px with 6px 14px padding. |
| `loading` | `boolean` | `false` | Shows a spinner, sets `aria-busy`, disables the button. |
| `loadingLabel` | `string` | — | Replaces the label while loading, so the width stays stable. |
| `block` | `boolean` | `false` | Full width. |
| `disabled` | `boolean` | — | Drops to 55% opacity with a not-allowed cursor. |
| `type` | `button \| submit \| reset` | `button` | Default is `button`, so a stray button never submits a form. |

All other `<button>` props and the ref pass through.

## States

- Hover (fine pointer only): primary slides `--red-deep` in from the left and adds
  `--glow-primary`; secondary fills with `--gold-dim`; ghost grows a 2px
  `--red-bright` underline from the left; danger fills with `--red-dim`.
- Focus: 2px `--red-bright` outline, 2px offset.
- Active: scale 0.97.
- Reduced motion: the slide and underline do not move; colour still changes.

## Call sites

- [`Contact.tsx`](../marketing/Contact.tsx) — primary contact action.
- [`ProfileSections.tsx`](../profile/sections/ProfileSections.tsx) — profile action.
- [`EventManager.tsx`](./EventManager.tsx) — "New event".

For navigation, use [ButtonLink](./ButtonLink.README.md). The two share
`buttonStyles.ts`.
