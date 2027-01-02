# M2-T4 — Landmark kit

**Task:** M2-T4 (PRD F8)
**Status:** machine gate green; human review pending.

## What is in the build

- `src/build/landmarks.js` builds every CitySpec landmark and its associated
  street furniture into two merged geometries:
  - **clock tower / campanile** — stone plinth, corner piers, clock faces and
    hands on all four sides, belfry openings, cornice, slate pyramid spire and
    finial;
  - **market hall** — timber corner posts, dark market bays, striped front
    awning, gable roof, ridge cap and a little ridge cupola;
  - **market stalls** — counters, posts, striped awnings and produce in three
    awning variants;
  - **park fountain** — octagonal basin and water, pedestal, upper bowl, jet and
    foam;
  - **benches** — slatted seat/back and dark legs, with variant seat colours;
  - **quay furniture** — octagonal bollards, banded crates and wood-hooped
    barrels (alternating crate props);
  - **lighthouse** — tapered red/white-striped octagonal tower, lantern room,
    gallery, cone roof and finial (Bay seeds only);
  - **boats** — low-poly convex hulls, decks, masts, optional sails and
    pennant-like sail trim.
- The landmark mesh and boat mesh are separate merged geometries (2 total,
  within the target 1–4); each disposes cleanly.
- `landmarks` also reports its counts through `stats`, surfaced in the headless
  metrics.

## Shots

Seed 42 (river, clock tower/market hall/fountain/boats):

![Seed 42 landmarks](shots/m2-landmarks-seed-42.png)

Seed 9001 (bay, with lighthouse):

![Seed 9001 landmarks](shots/m2-landmarks-seed-9001.png)

## Measurements

| Metric | Seed 42 | Seed 1337 | Seed 2026 | Seed 9001 |
|---|---:|---:|---:|---:|
| Landmark buildings | 3 | 3 | 3 | 4 |
| Stalls / benches | 5 / 4 | 5 / 4 | 5 / 4 | 5 / 4 |
| Bollards / crates | 5 / 3 | 5 / 3 | 5 / 3 | 5 / 3 |
| Boats | 4 | 4 | 4 | 4 |
| Draw calls | 17 | 17 | 17 | 17 |
| Triangles | 35,674 | 37,292 | 36,874 | 35,380 |
| Generate + build | 51.1 ms | 31.3 ms | 31.7 ms | 31.2 ms |

`npm test` is green (35 tests), and
`npm run check:html -- --seeds all-canonical` passes 4/4 with 0 console
errors, 0 uncaught exceptions, 0 shader errors and a clean artifact scan
(131,081 bytes, one inline module script). The one shared city window mesh is
unchanged and all canonical draws remain far under the M2 budget.

## Human review — pending

- [ ] Clock tower/campanile reads clearly with a visible clock face on the plaza
- [ ] Market hall has readable awning stalls
- [ ] Park has a readable fountain and benches
- [ ] Quay has readable bollards, crates and boats
- [ ] Lighthouse is recognisable on every bay seed
- [ ] No overlapping or floating landmark geometry
