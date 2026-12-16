# SalsaSeguraLogo

The brand mark and the two-tone wordmark: gold "Salsa", rose "Segura".

```tsx
import SalsaSeguraLogo from "@/components/ui/SalsaSeguraLogo";

<SalsaSeguraLogo size="md" />
<SalsaSeguraLogo variant="mark" ariaLabel="Salsa Segura" />
```

## Props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `variant` | `full \| mark` | `full` | `mark` renders the icon only. |
| `size` | `sm \| md \| lg` | `md` | Mark height 24px, 32px or 44px. |
| `tone` | `brand \| white` | `brand` | White is for dark or photographic backgrounds. |
| `ariaLabel` | `string` | — | Marks the image as meaningful. Omit inside a link that already has a name. |

## Rules

- The wordmark owns only the two-tone colour. Script face, size and spacing come
  from the container, so a header, sign-in page and admin sidebar can each set
  their own scale.
- Omit `ariaLabel` when the surrounding link or element already names the brand;
  the mark then renders decorative.
- Do not stretch, recolour or rebuild the wordmark with text in another face.

## Call sites

Header, footer and dock, the error boundary, the founder pages, the press page,
sign-in, and the admin sidebar. It is the only logo component.
