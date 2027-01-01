# M2-T2 — Old-town house kit

**Task:** M2-T2 (PRD F6, F10)
**Status:** machine gate green; human review pending.

## What is in the build

- `src/build/housing.js` reads the CitySpec `house`/`townhouse` buildings and
  builds them with:
  - 1–3 storeys from `building.floors` and `footprint`;
  - gable and hip roofs from `building.roof`, with eave overhangs, ridge caps
    and plaster gable ends;
  - stone foundations, doors, door steps, pitched awnings on some houses;
  - chimneys with caps, front dormers with their own little gable roofs;
  - shuttered windows on front/back/side facades plus dormer windows;
  - wall and roof colours from the locked `palette.js` slots carried by each
    building.
- Opaque house geometry is one merged vertex-coloured mesh.
- Every window quad is merged into one separate mesh with a per-window `lit`
  attribute. The window `ShaderMaterial` has `uNight` (currently 0/day) plus
  palette glass/glow uniforms for the M3-T1 day/night pass.
- `stats` reports `houses`, `geometries`, `windowMeshes`, `windowQuads` and
  `litWindows`; the main metrics surface the same window counts in the
  headless gate.

## Shots

Seed 42 (1600×900):

![Seed 42 old-town houses](shots/m2-housing-seed-42.png)

Seed 1337 (1600×900):

![Seed 1337 old-town houses](shots/m2-housing-seed-1337.png)

## Measurements

| Metric | Seed 42 | Seed 1337 | Seed 2026 | Seed 9001 |
|---|---:|---:|---:|---:|
| Houses/townhouses | 28 | 32 | 32 | 28 |
| Draw calls | 11 | 11 | 11 | 11 |
| Triangles | 29,034 | 29,668 | 29,734 | 27,040 |
| Window quads | 356 | 359 | 360 | 313 |
| Window meshes | 1 | 1 | 1 | 1 |
| Lit-window flags | 324 (91.0%) | 324 (90.3%) | 330 (91.7%) | 281 (89.8%) |
| Generate + build | 46.0 ms | 30.1 ms | 25.4 ms | 23.7 ms |

`npm test` is green (35 tests), and
`npm run check:html -- --seeds all-canonical` passes 4/4 with 0 console
errors, 0 uncaught exceptions, 0 shader errors and a clean artifact scan
(97,376 bytes, one inline module script). All canonical window-flag ratios are
above the later day/night nighttime 80% threshold; `uNight` starts at 0, so
all windows are unlit by day.

**M2-T3 follow-up:** the city now merges housing and modern windows into one
shared `city-windows` mesh with a single material (`city.windowStats`). The
window counts in the table above are the M2-T2 housing-kit figures; consolidated
city window counts are recorded in `docs/m2-modern.md`.

## Human review — pending

- [ ] Houses read as 1–3 storey gabled/hip low-poly houses
- [ ] Dormers, chimneys, doors, shutters and some awnings read clearly
- [ ] Plaster/roof palette variety looks saturated and charming
- [ ] No overlapping or floating house geometry
- [ ] Window quads read as glass and the lit mask is deterministic
