# LightPillar

An animated WebGL2 light pillar with volumetric glow, bloom and click pulses.
Sourced from React Bits (`@react-bits/LightPillar-JS-CSS`) and installed with the
shadcn CLI on 2026-12-14.

## Canonical source

`src/components/LightPillar.jsx` and `src/components/LightPillar.css`. Import the
live file, not this snapshot.

## What it does

- Marching-ray shader draws a glowing, twisting pillar. A second pass adds
  bicubic upsampling, mip bloom, edge fade and noise.
- A 2.1 s intro grows and reveals the pillar once on first paint.
- Pointer movement leans and shifts the pillar when `interactive` is true.
- Click adds a short pulse along the pillar when `clickPulse` is true.
- The render loop stops when the element is off screen, the tab is hidden,
  the motion is reduced or `paused` is true. A quality governor lowers the
  internal resolution when frames run slow.

## Props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `topColor` | `string` | `#5227FF` | CSS colour, converted through a 2D canvas. |
| `bottomColor` | `string` | `#FF9FFC` | Second colour of the gradient. |
| `intensity` | `number` | `1.0` | Brightness multiplier. |
| `rotationSpeed` | `number` | `0.3` | Clock speed. `0` stops the loop. |
| `flow` | `number` | `1` | Time multiplier for the wave pattern. |
| `interactive` | `boolean` | `true` | Pointer lean and shift. |
| `clickPulse` | `boolean` | `true` | Adds a pulse on pointer down. |
| `glowAmount` | `number` | `0.002` | Density of the volumetric glow. |
| `bloom` | `number` | `0.5` | Mip bloom strength. `0` turns it off. |
| `pillarWidth` | `number` | `3.0` | Pillar radius. |
| `pillarHeight` | `number` | `0.4` | Vertical scale of the pattern. |
| `pillarRotation` | `number` | `25` | Tilt in degrees. |
| `twist` | `number` | `0.4` | Rotation of the wave field. |
| `detail` | `1`–`6` | `4` | Octaves in the glow. Higher costs more. |
| `noiseIntensity` | `number` | `0.5` | Film grain. |
| `fade` | `0`–`1` | `0` | Edge fade in the composite pass. |
| `intro` | `boolean` | `true` | Growth and reveal on first paint. |
| `mixBlendMode` | `string` | `screen` | Set on the container. Use `normal` on an opaque parent. |
| `quality` | patch | `high` | `low` 0.35, `medium` 0.5, `high` 0.6 internal scale. |
| `resolution` | `number` | — | Overrides the quality scale, clamped `0.25`–`2`. |
| `lightMode` | `boolean` | `false` | Tints a light surface instead of drawing an additive glow. |
| `paused` | `boolean` | `false` | Freezes the clock; the last frame stays. |
| `className`, `style` | — | — | Merged onto the root. |

## Integration rules

- **It is absolute.** The container is `position: absolute; inset: 0` at 100%
  width and height. Put it inside a positioned parent with its own size, for
  example a hero section. It draws nothing on its own without that parent.
- **Use product colours.** The defaults `#5227FF` and `#FF9FFC` are upstream
  demo values, not Salsa Segura values. Pass the hex values of the tokens you
  want (`--red`, `--gold`, and so on); CSS `var()` strings work because the
  colour is resolved through a 2D canvas, but pass hex directly to avoid a
  layout-timing dependency.
- **Use it behind content.** It is a background effect. Put it as the first
  child of a `position: relative` section with `aria-hidden` content above it.
  The canvas is already `aria-hidden="true"`.
- **Default blend mode is `screen`.** On a light parent that washes out. Use
  `lightMode` for a light surface or `mixBlendMode="normal"` on an opaque one.
- **Fallback:** without WebGL2 the component returns early and renders an empty
  transparent container. Do not rely on it for any required information.
- **Reduced motion** is handled: the intro is skipped, the clock stops, and
  pointer and pulse effects are off.
- **Cost:** the pillar is a full-screen raymarch with 80 steps and up to 6
  octaves. Keep one instance per page and lower `detail` or `quality` if it
  runs slow on low-end devices.
- **No dependency** was added.

## Storybook

No story yet. This snapshot is the reference until one exists.

## Drift check

```bash
diff design/components/LightPillar/LightPillar.jsx src/components/LightPillar.jsx
diff design/components/LightPillar/LightPillar.css src/components/LightPillar.css
```
