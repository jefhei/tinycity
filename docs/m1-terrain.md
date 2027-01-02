# M1-T4 — Terrain, water and backdrop

**Task:** M1-T4 (PRD F3, F4)
**Status:** machine gate green; human review pending.

## What is in the build

- `src/build/tile.js`: 48×48×5 slab with faceted rock-strata sides, triangular
  low-poly grass top, quay/embankment walls where water meets land, and a
  faceted underside.
- `src/build/water.js`: water surface with a stylised low-poly ripple
  `ShaderMaterial` (animated `uTime`), palette sky tint and a foam attribute
  for the edge strips around quay walls.
- `src/build/sky.js`: sky-gradient dome.
- `src/build/clouds.js`: one `InstancedMesh` with 40 low-poly cloud blobs
  below and around the tile, deterministically placed from the CitySpec seed.
- `src/build/index.js`: `buildCity(spec, ctx)` builder spine with `update`,
  `setTime`, `setWeather`, `setQuality`, `rebuild` and `dispose`.
- `src/main.js` renders the full `generateCity(seed)` terrain/backdrop; roads
  and old-town houses arrived with M2-T1/M2-T2, modern blocks with M2-T3,
  landmarks with M2-T4 and props with M2-T5; the M2-T6 look pass remains.

## Canonical terrain shots

Seed 42 (1600×900, headless SwiftShader):

![Seed 42 terrain](shots/m1-terrain-seed-42.png)

Seed 1337:

![Seed 1337 terrain](shots/m1-terrain-seed-1337.png)

## Measurements

Measured via `window.__TINYCITY_METRICS__` in the headless gate / shot runs:

| Metric | Seed 42 | Seed 1337 | Seed 9001 (canonical walk) |
|---|---:|---:|---:|
| Generate | 7.2 ms | 3.8 ms | 1.5 ms |
| Build (terrain/water/backdrop) | 12.9 ms | 9.7 ms | 4.6 ms |
| Generate + build | 20.1 ms | 13.5 ms | 6.1 ms |
| Draw calls | 6 | 6 | 6 |
| Triangles | 5,650 | 5,630 | 5,550 |
| Cloud blobs | 40 | 40 | 40 |

All seeds are well under the 500 ms tile/water build target.

## Gate

`npm test` (35/35 tests) and
`npm run build && npm run check:html -- --seeds canonical` pass with 0 console
errors, 0 uncaught exceptions, 0 `THREE.WebGLProgram: Shader Error` lines and a
clean §7.6 artifact scan.

## Human review — pending

This section is for the human milestone review and has not been filled in by
the agent. Prompt from `BUILD_PLAN.md`: do seed-42 and seed-1337 terrain read
as a floating slab of land with faceted strata sides, a legible water feature
and clouds below; no holes in the underside?

- [ ] Floating slab reads well; underside has no holes
- [ ] Strata sides and grass top read as faceted low-poly terrain
- [ ] Water feature is legible with a stylised ripple / sky tint / foam edge
- [ ] Clouds read as low-poly clouds below and around the tile

Reviewer notes:
