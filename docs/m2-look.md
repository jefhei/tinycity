# M2-T6 — Stylised look pass and post

**Task:** M2-T6 (PRD F10, §10)
**Status:** machine gate green; human review pending.

## What is in the build

- **Materials:** every opaque kit uses flat-shaded vertex-colour Lambert
  materials; windows and lamp bulbs use the small shared/palette-only shaders
  already built in M2-T2/M2-T5. The palette-discipline grep passes with no hex
  literals under `src/generate/` or `src/build/`.
- **Lighting:** one directional sun with a tile-fitted orthographic shadow
  camera and `PCFSoftShadowMap`; hemisphere fill. Shadow map resolution follows
  the §10 ladder (high 2048, med 1024, low 512) and a quality change disposes
  the old shadow map so it reallocates cleanly.
- **Sky:** the M1-T4 gradient dome remains the backdrop (golden top/horizon,
  day-blue bottom) and no horizon terrain or ground plane is introduced.
- **Post (`src/env/post.js`):** HDR scene target, half-resolution bloom
  extraction (luminance threshold 0.8) with separable blur, plus a composite
  pass applying the screen-Y tilt-shift band and a light aspect-corrected
  vignette. Bloom is added before ACES tone mapping and sRGB conversion.
- **Quality hooks:** `main.js` now tracks `quality` in the environment state,
  validates it (`low`/`med`/`high`), applies post/shadow presets and forwards it
  to `buildCity.setQuality`. `scripts/check-headless.mjs` accepts
  `--quality low|med|high`.

| Quality | Tilt-shift passes | Bloom | Shadow map |
|---|---:|---|---:|
| low | 0 (off) | off | 512 |
| med | 1 | on | 1024 |
| high | 2 | on | 2048 |

- **Tests:** added `three` as a devDependency for Node-side builder tests.
  `tests/builders.test.mjs` covers the builder contract, scene-disposal child
  count, idempotent kit disposal, rebuild replacing the window mesh, the single
  shared lit-window mesh, deterministic lit flags, and the post quality hooks.
  `npm test` now runs 39 tests.

## Shots

Seed 42 (med, 1600×900):

![Seed 42 look](shots/m2-look-seed-42.png)

Seed 1337 (med, 1600×900):

![Seed 1337 look](shots/m2-look-seed-1337.png)

## Measurements

| Metric | Seed 42 | Seed 1337 | Seed 2026 | Seed 9001 |
|---|---:|---:|---:|---:|
| Draw calls (med) | 37 | 37 | 37 | 37 |
| Triangles (med) | 48,464 | 50,258 | 49,488 | 47,730 |
| Geometries | 20 | 20 | 20 | 20 |
| Textures | 4 | 4 | 4 | 4 |

Quality-tier spot check on seed 42: low 34 draw calls / 48,458 triangles, med
37 / 48,464, high 37 / 48,464. All canonical med draws are well below the
≤300 calls / ≤800k triangle ceiling; low is below the ≤180 calls / ≤450k
low-quality ceiling.

`npm run check:html -- --seeds all-canonical` passes 4/4 with 0 console errors,
0 uncaught exceptions, 0 shader errors and a clean artifact scan (152,899 bytes,
one inline module script).

## Human review — pending

- [ ] All four canonical seeds read as charming, distinct, stylised low-poly cities
- [ ] Every §4 signature element is present and recognisable
- [ ] Tilt-shift and vignette are tasteful; bloom does not blow plaster or snow
- [ ] No grey-box feel, no overlapping or floating geometry
- [ ] Quality tiers visibly/behaviourally follow the §10 ladder
