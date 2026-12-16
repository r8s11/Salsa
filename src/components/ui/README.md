# Public control kit

The controls every public Salsa Segura surface shares. They carry the Ritmo Vivo
look: rose gloss, gold outline, 24px action radius, 44px touch target, visible
rose focus ring. Use them before writing a local variant.

Not part of this kit: Listings Desk controls ([`src/components/desk/`](../desk/)),
the Sleeve poster faces, and marketing composition
([`src/components/marketing/`](../marketing/)).

Import from the folder index in new code:

```tsx
import { Button, ButtonLink, IconButton } from "@/components/ui";
```

Deep imports (`@/components/ui/Button`) keep working.

## Catalogue

| Control | Role | Use for | Do not use for |
|---|---|---|---|
| [Button](./Button.README.md) | Action | A click that runs code: submit, save, approve. | Navigation. Use `ButtonLink`. |
| [ButtonLink](./ButtonLink.README.md) | Action | A link that looks like a button: routes and external URLs. | A form submit. |
| [IconButton](./IconButton.README.md) | Action | An icon-only control with an accessible name: close, pause, delete. | Anything without a label. |
| [RubberSegment](./RubberSegment.README.md) | Selection | The stretching thumb behind a row of tabs or pills, when the row itself already switches. | A menu or a form field. |
| [SalsaSeguraLogo](./SalsaSeguraLogo.README.md) | Identity | The brand mark and the two-tone wordmark. | Page headings. |
| [LiquidMetalBorder](./LiquidMetalBorder.README.md) | Texture | Focus feedback on one search field, via `LiquidMetalField`. | Decoration on cards or buttons. |
| [LiquidMetalField](./LiquidMetalBorder.README.md#liquidmetalfield) | Focus | Focus wrapper for one search field: tracks focus and renders the metal rim. | Non-search fields or decoration. |
| [EventManager](./EventManager.README.md) | Calendar chrome | The calendar toolbar: period, views, search, filters. | Generic page headers. |

`buttonStyles.ts` holds the one button class builder that `Button` and
`ButtonLink` share. Do not rebuild the class string in a new component.

## Rules

- Tokens only: colours, fonts and radii come from `DESIGN.md`, never literals.
- Action controls share one focus ring: 2px `--red-bright`, 2px offset. Search
  fields use `LiquidMetalField`; it replaces the native ring while active and
  falls back to a `Highlight` outline under `forced-colors: active`.
- Every control keeps a 44px target. `compact` sizes drop to 36px and grow back
  under `pointer: coarse`.
- Every animated control drops its motion under `prefers-reduced-motion: reduce`.
- Use an icon from Lucide or a drawn SVG. No glyph or emoji as an icon.
- Tokens, variants and copy stay as they are unless `DESIGN.md` changes first.

## Files

Each component owns three files in this folder: the component, its stylesheet,
and its test. The README beside it lists props, states and call sites.
