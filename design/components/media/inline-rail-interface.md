# Inline media rail interface

**Status:** proposed presentation contract, not implemented. Session 425; 2026-12-13.
The interaction authority is [DESIGN.md, Inline media rails](../../../DESIGN.md#inline-media-rails), RAIL-01–RAIL-16. Session 419's [inventory](README.md) identifies existing components; this interface does not replace their data or access contracts.

## Boundary

The parent supplies authorized, ordered presentation data. The rail does not fetch records, infer permission, persist ordering, upload, crop, or authorize a URL. An owner surface may provide curation callbacks only after its own authorization. Never treat a callback's presence as proof of authorization. No provider content loads before explicit activation.

## Proposed props

```ts
type RailItem = {
  id: string;                 // stable placement identity, unique within this rail
  preview: { src: string; srcSet?: string; sizes?: string; alt: string };
  caption?: string;
  detailHref?: string;        // optional destination; inline use never requires it
};

type RailState =
  | { status: 'loading'; placeholderCount: number }
  | { status: 'error'; message: string; onRetry?: () => void }
  | { status: 'ready'; items: readonly RailItem[] };

type InlineMediaRailProps = {
  label: string;              // visible heading and accessible rail name
  state: RailState;
  audience: 'public' | 'owner';
  emptyAction?: { label: string; onActivate: () => void }; // owner only
  albumLink?: { label: string; href: string };
  onReorder?: (orderedIds: readonly string[]) => void; // owner only; request, not persistence
  onRemove?: (id: string) => void;                     // owner only; request, not deletion
  restorationKey: string;    // stable per page and rail, scoped by the parent
};
```

Items remain in supplied order; never sort, deduplicate by URL, infer alt text from filenames, or disclose unsupplied media. A failed preview is omitted; if none remain use the same empty rules as an empty ready state. The owner surface displays the supplied add/pick action; a public empty rail is absent. An error shows the supplied message and optional retry, not an empty-success state. Loading reserves final tile geometry using the skeleton tokens.

`restorationKey` identifies the page/rail pair. On a detail or album navigation, the parent navigation layer retains page vertical position and the rail retains horizontal offset and invoking item ID. Back navigation restores both after layout, then restores focus to that item if still present; otherwise focus returns to the rail heading. Restoration must not force a new network request or reveal removed items.

## Interaction and verification cases

- At 1280px and 390px, previews show meaningful detail with a partial next item. Supplied `srcSet`/`sizes` let the browser choose an appropriate asset; never request original-resolution media for a small preview by design.
- Trackpad and touch use native horizontal momentum; vertical gestures continue page scrolling. No automatic scrolling or endless loading.
- Desktop previous/next buttons move exactly one visible preview group and disable at the ends. Controls are at least 44 × 44 CSS px; when hidden at a mobile breakpoint, native scroll reaches every item.
- Tab enters the rail once; Left/Right move one item, Home/End reach the ends. Provide named controls, a visible label, meaningful alt text, visible `--gold-glow` focus, and DOM-order focus without a trap. An attached mobile keyboard behaves identically.
- Reduced motion makes programmatic navigation instant. No autoplay, forced fullscreen, or provider loading before activation.
- Test loading geometry before and after image resolution; one failed preview; all previews failed; explicit error and retry; public empty and owner empty. Failed tiles leave no broken frames or misalignment.
- Open a detail, change both scroll positions, navigate back, and verify page position, rail position and invoking-item focus; repeat when that item was removed and at 390px.
- Confirm supplied owner order and callback arguments; a failed parent save must not be described as persisted. Without `detailHref`, `albumLink`, or curation callbacks, inline browsing remains complete.
- Preserve profile-shell and DJ sleeve styling, including existing fallback artwork. Reuse `SafeImage` where suitable; `ProfileMediaStrip` is an event-flyer strip, not an owner-curated gallery. Existing `GallerySection`, `ProfileMediaEditor`, and `DjMusicPlayer` retain their current roles; do not create a competing player.

These are future acceptance cases, not claims that current components pass them. Access and storage are owned by sessions 409, 421 and 422.
