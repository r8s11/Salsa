# ControlKit (snapshot)

Reference copy of the public Salsa Segura control kit, taken from
`src/components/ui/` on 2026-12-14. Read the canonical source for behaviour; this
folder exists so another project can copy the controls and their rules.

## Canonical source

`src/components/ui/` — same file names, same contents. Do not import from here.

## Contents

| File | What it is |
|---|---|
| `Button.tsx/.css` | Primary, secondary, ghost and danger action. |
| `ButtonLink.tsx` | The same action as a route or external link. |
| `buttonStyles.ts` | The one class builder both buttons share. |
| `IconButton.tsx/.css` | Icon-only action with loading and compact size. |
| `RubberSegment.tsx/.css` | Stretching selection thumb behind a pill row. |
| `SalsaSeguraLogo.tsx/.css` | Brand mark and two-tone wordmark. |
| `LiquidMetalBorder.tsx/.css` | Focus rim for one search field. |
| `LiquidMetalField.tsx` | Focus wrapper that renders the rim for one search field. |
| `EventManager.tsx` | Calendar toolbar; calendar chrome, not a generic header. |
| `README.md` | Catalogue, roles, and the shared rules. |
| `*.README.md` | Props, states and call sites per component. |
| `*.test.tsx` | Acceptance tests. |

## Dependencies to map in a new project

- Tokens from `DESIGN.md` (`--red-bright`, `--gold`, `--gradient-primary`,
  `--radius-xl`, `--font-ui`, and the rest).
- `react-router-dom` for `ButtonLink`'s internal route.
- `motion/react` for `RubberSegment`.
- `@paper-design/shaders` for the optional `LiquidMetalBorder` shader; the CSS
  border works without it.
- `lucide-react` for icons, and the two brand PNGs for the logo.
- `@/lib/utils` (`cn`) for `EventManager`.

## Drift check

```bash
diff -r --exclude=README.md design/components/ControlKit src/components/ui
```

Differences other than this README mean the snapshot is stale. Refresh it from
`src/` and update the date in the catalogue.
