# M2-T5 — Props & vegetation

**Task:** M2-T5 (PRD F9)
**Status:** machine gate green; human review pending.

## What is in the build

- `src/build/props.js` builds the spec-driven vegetation and street furniture:
  - **round trees** and **conifers** as instanced trunks + instanced canopies
    (per-instance canopy colours from `palette.trees`; conifer canopy is two
    merged low-poly cones);
  - **streetlamps** with merged posts, arms and heads plus one instanced bulb
    mesh (26 bulbs on canonical seeds); the bulb `lampMaterial` exposes an
    `emissiveIntensity` hook starting at 0/day for M3-T1;
  - **parked cars** as instanced bodies with per-instance `palette.cars` colours
    plus an instanced dark trim mesh for wheels and windows;
  - **park hedges** as ten low-poly two-tier hedge blocks per canonical seed,
    deterministically derived from the spec park cells and seed.
- Quay crate props (handled by the M2-T4 landmarks kit) now alternate between
  banded crates and wood-hooped barrels, covering the `crates/barrels` part of
  F9 without duplicating objects.

## PRD contract note — hedges/barrels

PRD F9 names `hedges` and `crates/barrels`, while §7.1's CitySpec prop enum
contains `crate` but neither `hedge` nor `barrel`. To avoid changing the pinned
M1 CitySpec hashes, barrels are represented as alternating quay crate-props and
hedges are deterministic builder-derived decor from the park cells and seed.
Flagged here for human review rather than silently extending the CitySpec.

## Shots

Seed 42 (1600×900):

![Seed 42 props](shots/m2-props-seed-42.png)

Seed 1337 (1600×900):

![Seed 1337 props](shots/m2-props-seed-1337.png)

## Measurements

| Metric | Seed 42 | Seed 1337 | Seed 2026 | Seed 9001 |
|---|---:|---:|---:|---:|
| Round / conifer trees | 31 / 9 | 33 / 7 | 29 / 11 | 26 / 14 |
| Lamps / cars / hedges | 26 / 4 / 10 | 26 / 4 / 10 | 26 / 4 / 10 | 26 / 4 / 10 |
| Draw calls | 34 | 34 | 34 | 34 |
| Triangles | 48,458 | 50,252 | 49,482 | 47,724 |
| Geometries | 20 | 20 | 20 | 20 |
| Generate + build | 58.3 ms | 39.7 ms | 50.4 ms | 39.1 ms |

`npm test` is green (35 tests), and
`npm run check:html -- --seeds all-canonical` passes 4/4 with 0 console
errors, 0 uncaught exceptions, 0 shader errors and a clean artifact scan
(146,258 bytes, one inline module script). The single shared window mesh is
unchanged.

## Human review — pending

- [ ] Round and conifer trees read as instanced low-poly vegetation
- [ ] Streetlamp posts and instanced bulbs read clearly
- [ ] Parked cars read as cars with per-instance palette colours
- [ ] Park hedges read as low-poly hedges and do not overlap roads/buildings
- [ ] Crates/barrels are recognisable at the quay
