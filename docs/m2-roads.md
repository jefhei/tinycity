# M2-T1 — Roads, plaza and bridge

**Task:** M2-T1 (PRD F5)
**Status:** machine gate green; human review pending.

## What is in the build

- `src/build/roads.js` builds one merged vertex-coloured mesh from the full
  CitySpec:
  - kerb and road ribbons along every street, lane and plaza-ring polyline,
    with square vertex patches filling turns, junctions and blunt ends;
  - checkered `paving`/`sand` plaza paving inside the closed plaza ring;
  - one bridge per bridge road: deck slab, kerb shoulders, road surface,
    two piers and railings on both sides, in both axis orientations.
- `src/build/index.js` now exposes the `roads` kit alongside tile, water, sky
  and clouds.

## Shots

Seed 42 (river, horizontal bridge, 1600×900):

![Seed 42 roads](shots/m2-roads-seed-42.png)

Seed 5 (bay, vertical bridge, 1600×900 — sweep seed used to verify the
perpendicular bridge orientation):

![Seed 5 roads](shots/m2-roads-seed-5.png)

## Measurements

| Metric | Seed 42 | Seed 5 | Canonical walk last (seed 9001) |
|---|---:|---:|---:|
| Generate | 7.2 ms | 3.2 ms | 2.1 ms |
| Build+generate | 22.2 ms | 12.9 ms | 7.3 ms |
| Draw calls | 8 | 8 | 8 |
| Triangles | 6,306 | 6,310 | 6,398 |
| Geometries | 6 | 6 | 6 |

`npm run check:html -- --seeds all-canonical` passes 4/4 with 0 console
errors, 0 uncaught exceptions, 0 shader errors and a clean artifact scan
(79,242 bytes, one inline module script). The M2 budget is draw calls <= 300
and triangles <= 800k at med on every canonical seed.

## Human review — pending

- [ ] Roads read as ribbons with kerbs and connect plaza, bridge and lanes
- [ ] Plaza reads as a paved square inside its ring
- [ ] Bridge reads as deck + piers + railings with the road running across
- [ ] No floating or overlapping road/bridge geometry
