# TINYCITY

A living, stylised low-poly miniature city in one self-contained Three.js HTML file. A seed
grows a 48×48 floating tile: an old-town core of gabled houses around a plaza with a clock tower
and market hall, a canal/river/bay with a bridge and boats, a park, and a handful of taller
modern blocks at the edge — with a day/night cycle (windows and streetlamps at dusk), tiny
traffic, rain/snow weather, and a build-up animation on every New city.

100% procedural: seeded geometry with flat-shaded vertex colours from one locked palette. Zero
external images, textures, models or audio; the only network fetch is Three.js (`0.160.0`) as ES
modules from a CDN.

**Status:** seeded — PRD, BUILD_PLAN and tracker are in place, no code yet. Next task is
`M0-T1` (scaffold the repo + build gate, single-file build to `dist/tinycity.html`, and the
headless Chrome console/shader gate).

- [`PRD.md`](PRD.md) — product requirements (source of truth)
- [`BUILD_PLAN.md`](BUILD_PLAN.md) — 5 milestones (M0–M4), 21 tasks, 13.0 build days, machine gate per milestone
- [`.task-progress.json`](.task-progress.json) — machine-readable tracker, generated from the plan with `plan2tracker`
- [`docs/SEED.md`](docs/SEED.md) — provenance and the decisions locked in the PRD

## Running the gate

```bash
npm test && npm run build && npm run check:html
```

(Exists from M0-T1 onward; there is no runnable code in the repo yet.)

## Note on the idea id

`PRD.md` carries `Idea ID: — (Jeff's idea; not in project_ideas)`: there is no `project_ideas`
row and no `project_prds` entry for TINYCITY. `PRD.md` in this repo is authoritative.
