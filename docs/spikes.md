# M0 Spike — seed-42 city

**Task:** M0-T2 (PRD §11)
**Date:** 2026-12-29
**Status:** machine gate green; human review pending.

## What the spike includes

- Seeded mulberry32 layout from `src/generate/spike.js`: deterministic for a
  32-bit seed, pure (no THREE import, no ambient randomness, no clock).
- 48×48-unit tile on the 24×24 plan grid (2-unit cells): faceted rock strata
  sides, grass top, quay walls, and a low-poly underside.
- One river (2 cells wide, 48 water cells, touching the north and south tile
  edges) with a road bridge carrying the east–west street.
- 40 gabled houses (1–3 storeys) along the main street and two lanes, with
  chimneys, doors, windows, and occasional awnings; all houses and details are
  merged into **one** vertex-coloured, flat-shaded geometry.
- Sky-dome gradient, 18 low-poly cloud clusters below and around the tile, one
  directional sun with a tile-fitted 1024² shadow map, ACES tone mapping, and a
  screen-Y tilt-shift blur band.
- All colours resolve through `src/data/palette.js`; no hex literal lives under
  `src/generate/` or `src/build/`.

Not yet included (later milestones): old-town plaza/clock tower/market hall,
park/trees/props, day/night, weather, traffic, HUD, bloom/vignette and camera
views.

## Seed-42 beauty shot

![TINYCITY seed 42 spike](shots/spike-seed-42.png)

Captured with `node scripts/shots.mjs` from `dist/tinycity.html` at 1600×900,
seed 42. The shot is rendered by headless Chrome with SwiftShader and is a
correctness/visual check, not a frame-time measurement.

## Spike measurements

Measured in the headless gate at 1280×720 (seed 42, default state) via
`window.__TINYCITY_METRICS__`:

| Metric | Value |
|---|---:|
| Draw calls | 10 |
| Triangles | 21,482 |
| Geometries | 7 |
| Textures | 2 |
| Houses | 40 |
| Generator time | ~2 ms |
| Builder time | ~34–37 ms |
| Generate + build | ~36–39 ms |

Against the PRD ceilings: 10 draw calls ≤ 300, 21,482 triangles ≤ 800,000,
and generate + build ~36–39 ms ≤ 500 ms.

## Clean-shader / console verdict

`npm test && npm run build && npm run check:html` passes:

- `npm test`: 14/14 tests green.
- Build: single 40,430-byte `dist/tinycity.html`; artifact scan clean (1 inline
  module script, 1 importmap, only allowed `three@0.160.0` CDN URLs).
- Headless gate: `window.__TINYCITY_READY__` reached in ~204–206 ms;
  **0 `console.error`, 0 uncaught exceptions, 0 `THREE.WebGLProgram: Shader
  Error`**. The only console noise is 4 non-fatal SwiftShader ReadPixels
  performance warnings.

## Human review — pending

This section is for the human spike verdict and has not been filled in by the
agent. Prompt from `BUILD_PLAN.md`: does the seed-42 city read as a charming,
art-directed stylised low-poly miniature city (palette, chunky silhouettes,
flat shading, shadows, tilt-shift) rather than grey boxes?

- [ ] Looks like a charming stylised low-poly miniature city
- [ ] Palette is cohesive and art-directed
- [ ] Shadows and tilt-shift read well

Reviewer notes:
