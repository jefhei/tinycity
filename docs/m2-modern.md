# M2-T3 — Modern district kit

**Task:** M2-T3 (PRD F7)
**Status:** machine gate green; human review pending.

## What is in the build

- `src/build/modern.js` reads the CitySpec `modern` buildings and builds each
  block as three stacked, progressively inset tiers with trim ledges, giving
  readable setbacks from the podium to the roof:
  - wall colour from `building.palette.wall` and roof/trim accents from the
    locked modern palette slots;
  - an entrance door and canopy on the front;
  - glass window bands on all four facades for every floor, split into seeded
    panes with a per-pane `lit` flag;
  - a roof slab, 1–3 rooftop units with caps, and 1–2 antennae with crossbars.
- `src/build/windows.js` now owns the shared per-window geometry builder and
  lit-window material. Housing and modern both feed the same builder.
- `src/build/index.js` merges **all** housing and modern window quads into one
  `city-windows` mesh with one material and exposes `windows`,
  `windowMaterial` and `windowStats` for the later day/night pass.
- Each kit still builds correctly standalone: body + one window mesh, i.e. two
  geometries per kit.

## Shots

Seed 42 (1600×900):

![Seed 42 modern towers](shots/m2-modern-seed-42.png)

Seed 1337 (1600×900):

![Seed 1337 modern towers](shots/m2-modern-seed-1337.png)

## Measurements

| Metric | Seed 42 | Seed 1337 | Seed 2026 | Seed 9001 |
|---|---:|---:|---:|---:|
| Modern blocks | 2 | 4 | 3 | 4 |
| Draw calls | 13 | 13 | 13 | 13 |
| Triangles | 30,394 | 32,012 | 31,622 | 29,476 |
| City window quads (housing + modern) | 556 | 763 | 680 | 739 |
| Window meshes | 1 | 1 | 1 | 1 |
| Lit-window flags | 506 (91.0%) | 688 (90.2%) | 627 (92.2%) | 663 (89.7%) |
| Generate + build | 47.6 ms | 30.5 ms | 31.1 ms | 26.1 ms |

`npm test` is green (35 tests), and
`npm run check:html -- --seeds all-canonical` passes 4/4 with 0 console
errors, 0 uncaught exceptions, 0 shader errors and a clean artifact scan
(109,384 bytes, one inline module script). Every canonical seed has one shared
window mesh; all window-flag ratios are above the later night threshold.

## Human review — pending

- [ ] Modern blocks read as 2–5 taller glassy mid-rise buildings
- [ ] Setbacks, glass window bands, rooftop units and antennae are legible
- [ ] Modern edge is visibly taller than the old-town rooflines
- [ ] No overlapping or floating modern geometry
