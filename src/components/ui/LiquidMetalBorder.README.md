# LiquidMetalBorder

A metal rim that fades in on focus for one search field. It is focus feedback,
not an input.

Most callers use [`LiquidMetalField`](#liquidmetalfield), which wraps the field,
tracks focus and renders the rim. Use `LiquidMetalBorder` directly only when the
surface owns its focus state and its own clear button.

```tsx
import { LiquidMetalField } from "@/components/ui/LiquidMetalField";

<LiquidMetalField>
  <input type="search" aria-label="Search events" />
</LiquidMetalField>
```

## Props

| Prop | Type | Notes |
|---|---|---|
| `active` | `boolean` | Fades the rim in and starts the shader. `false` unmounts the shader. |

## Behaviour

- The shader is a lazy `@paper-design/shaders` import; WebGL is optional.
- A failed chunk or a missing WebGL context leaves the static metal CSS border.
- Under `prefers-reduced-motion: reduce`, the shader never starts and the
  transition is removed.
- The element is `aria-hidden`. The caller keeps the label.
- While the rim is active, the native field outline and border are hidden so the
  rim is the focus indicator. Under `forced-colors: active`, the rim hides and
  the wrapper draws a 2px `Highlight` outline.

## LiquidMetalField

A relative wrapper around one search field. It adds the metal rim on focus and
suppresses the field's native focus ring while active.

| Prop | Type | Notes |
|---|---|---|
| `className` | `string` | Added to the wrapper. Use it for layout classes. |
| children | ReactNode | The search input. |

All other `<div>` props pass through. The wrapper shares the surface radius:
`--admin-radius` inside the Desk and `--radius` on public surfaces.

## Rules

One instance per surface, on the search field the page is about. Do not put it
on buttons, cards or decoration — the shared focus ring stays there.

## Call sites

- [`EventManager.tsx`](./EventManager.tsx) — calendar search.
- [`HelpIndexPage.tsx`](../../features/help/pages/HelpIndexPage.tsx) — help filter.
- [`DjDirectoryPage.tsx`](../../features/entities/components/directory/DjDirectoryPage.tsx) — DJ directory search.
- [`EntityDirectorySearch.tsx`](../../features/entities/components/directory/EntityDirectorySearch.tsx) — public directory query.
- Admin and host search toolbars (`AdminVenuesToolbar`, `AdminUsersToolbar`,
  `AdminActivityToolbar`, `AdminEventsToolbar`,
  `AdminOrganizerRequestsToolbar`, `AdminTaxonomyToolbar`, `AdminFilterDrawer`,
  `AdminEntityDirectoryPage`, `AdminDjGigsSection`, `AssignOrganizerMemberDialog`,
  `HostMyEventsPage`, `HostCheckInPage`) and workspace search fields
  (`EntityReviewSection`, `EventLinkRequestForm`, `EventCreditRequestsPanel`,
  `ItineraryEventFinder`, `DjResidenciesPage`, `SchoolRoster`, `DjTopSevenEditor`)
  use `LiquidMetalField`.
