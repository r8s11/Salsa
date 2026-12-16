# CircularGallery

A draggable, arc-shaped image carousel drawn on one WebGL2 canvas. Sourced from
React Bits (`@react-bits/CircularGallery-JS-CSS`) and installed with the shadcn
CLI on 2026-12-14.

## Canonical source

`src/components/CircularGallery.jsx` and `src/components/CircularGallery.css`.
Import the live file, not this snapshot.

## What it does

- Cards sit on a shallow arc and scroll horizontally by drag, wheel, trackpad,
  arrow keys, Home and End.
- Clicking a card opens it: the active card grows to fit the frame and the
  others recede. Escape or the close button returns.
- The next and previous cards stay partly visible at the edges.
- A hidden but focusable list gives screen readers one button per image; the
  canvas and visual labels are `aria-hidden`.

## Props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `items` | `{ image, text, alt?, description? }[]` | picsum samples | Always pass real items. |
| `bend` | `number` | `3` | Arc depth. `0` is a flat row. |
| `textColor` | `string` | `#ffffff` | Used for labels, close icon and ring. A canvas colour, so a hex or `rgb()`, never `var(--token)`. |
| `borderRadius` | `number` | `0.05` | Fraction of the card's short side, capped at `0.5`. |
| `font` | `string` | `bold 30px Figtree` | Canvas font shorthand. Pass the project family. |
| `fontUrl` | `string` | — | Stylesheet or font file to load. Leave empty with a project face. |
| `scrollSpeed` | `number` | `2` | Drag and wheel multiplier. |
| `scrollEase` | `number` | `0.05` | Follow smoothing, `0.001`–`1`. |
| `itemSize` | `number` | `1` | Card height as a fraction of the container height. |
| `itemAspect` | `number` | `0.78` | Width divided by height. |
| `gap` | `number` | `0.26` | Space between cards, as a fraction of card width. |
| `wave` | `number` | `1` | Vertical ripple while scrolling. `0` turns it off. |
| `fadeEdges` | `number` | `0.12` | Edge fade, `0`–`0.5`. |
| `shadow` | `number` | `0.25` | Soft shadow under each card. |
| `grayscale` | `boolean` | `false` | Desaturates the idle cards. |
| `showTitles` | `boolean` | `true` | Draws each item's `text` under its card. |
| `snap` | `boolean` | `true` | Settles on a card after a drag. |
| `autoScroll` | `number` | `0` | Idle drift speed. `0` keeps it still. |
| `openOnClick` | `boolean` | `true` | Opens a card on click. `false` only focuses it. |
| `intro` | `boolean` | `true` | Staggered entrance on first paint. |
| `onItemClick` | `(item, index) => void` | — | Fires on every card click, before open. |
| `onActiveChange` | `(index) => void` | — | Fires when the centred card changes. |
| `dpr` | `number` | device ratio, max 2 | Pixel ratio cap. |
| `className`, `style` | — | — | Merged onto the root. |

Every other prop goes to the root `div`.

## Integration rules

- **Give it a height.** The root is `height: 100%`; the parent must set a
  height, or nothing draws.
- **Use product images and product copy.** The default items are picsum
  placeholders and the default font is Figtree from Google Fonts. Both are
  upstream demo values, not Salsa Segura values.
- **Pass a project face.** `font="700 28px Epilogue"` and no `fontUrl` keeps the
  control on the site's own type. The component only fetches a font when
  `fontUrl` is set.
- **Resolve colours before passing them.** The value is parsed by a canvas
  context, so `var(--gold)` fails. Pass the token's hex.
- **Fallback:** without WebGL2 the component returns early and renders only the
  caption, close button and hidden list. The visible cards disappear. Do not
  put it where it must show without WebGL.
- **Reduced motion** is handled: the intro, wave, auto-scroll and open easing
  stop.
- **Touch:** vertical swipes scroll the page; only horizontal drags move the
  gallery.
- **No dependency** was added. Images are loaded with `crossOrigin`, so the host
  must serve them with CORS headers.

## Storybook

No story yet. This snapshot is the reference until one exists.

## Drift check

```bash
diff design/components/CircularGallery/CircularGallery.jsx src/components/CircularGallery.jsx
diff design/components/CircularGallery/CircularGallery.css src/components/CircularGallery.css
```
