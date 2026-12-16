# ButtonLink

A link with the button shape. Use it for navigation, never for a form submit.

```tsx
import ButtonLink from "@/components/ui/ButtonLink";

<ButtonLink to="/calendar" variant="secondary">Full calendar</ButtonLink>
<ButtonLink href="https://example.com" external>Open site</ButtonLink>
```

## Props

Exactly one of `to` or `href` is required. The type rejects both and neither.

| Prop | Type | Default | Notes |
|---|---|---|---|
| `to` | `string` | — | Internal route. Renders React Router `Link`. |
| `href` | `string` | — | External URL. Renders `<a>`. |
| `external` | `boolean` | `false` | Adds `target="_blank"` and `rel="noopener noreferrer"`. |
| `variant` | `primary \| secondary \| ghost \| danger` | `primary` | Same variants as Button. |
| `size` | `md \| compact` | `md` | 44px or 36px tall. |
| `block` | `boolean` | `false` | Full width. |

## States

The same hover, focus and active treatments as [Button](./Button.README.md).
No loading state: navigation has its own pending feedback.

## Call sites

- [`Hero.tsx`](../marketing/Hero.tsx) — "Full calendar".
- [`HomeCta.tsx`](../marketing/HomeCta.tsx) — closing call to action.

## Note

`buttonStyles.ts` builds the class string shared with Button. Do not copy the
class list into another component.
