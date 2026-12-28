# SEED — provenance and decisions

Seeded 2026-12-28, beside the wonders-of-the-earth and aurelia PRD/BUILD_PLAN pair in
`~/code/software-projects/prds/` (which remain the working copies of record).

## Brief

Jeff: "a three.js project similar to wonders-of-world and aurelia … called tinycity with
stylised low-poly procedural art."

Follow-up answers in session:

1. **Core shape** — a seeded miniature city diorama on a floating tile; "New city" regenerates
   a fresh low-poly town from a seed number / URL.
2. **Flavour** — timeless mixed: a small old-town core of gabled, warm low-poly houses with a
   few taller modern blocks at the edge.
3. **Living-city elements** — the multi-select was skipped, so the PRD assumes **all four** are
   MVP: day/night with windows lighting up at dusk and streetlamps, tiny traffic (cars + boats),
   weather (clear / rain / snow), and an animated build-up on a new seed. Cutting one removes a
   §6.1 feature and its M3 task; nothing else depends on it.

## Decisions locked in the PRD

- Single self-contained HTML (`dist/tinycity.html`), Three.js `0.160.0` from CDN via an inline
  importmap, esbuild single-file bundle, Node >= 20 + `node:test` + headless Chrome gate
  (same shape as the wonders-of-the-earth / aurelia pair).
- Tile 48×48 units, plan grid 24×24 cells of 2 units; `generateCity(seed) -> CitySpec` is pure
  (no THREE, no `Math.random`, no `Date`) and is the only source of truth for builders.
- Canonical review seeds `42, 1337, 2026, 9001`; validity sweep over seeds 1..100; CitySpec
  SHA-256 pinned per canonical seed in `tests/fixtures/cityspec-hashes.json` (M1-T3).
- Locked palette lives in `src/data/palette.js`; no hex colour literal outside it.
- Every seed has: canal/river/bay (>= 8 cells, touching an edge) + 1 bridge; >= 25 old-town
  houses; 2–5 modern blocks (4–10 floors, >= 2× old-town roofline); 1 clock tower; >= 1 market
  hall; 1 park fountain; >= 3 boats; lighthouse iff bay; >= 30 trees (>= 6 in the park);
  >= 20 streetlamps; >= 4 stalls; one connected road network; traffic loops.
- Budgets: <= 300 draw calls / <= 800k triangles at med quality (<= 180 / 450k at low);
  60 FPS at 1920×1080 on reference hardware; degradation ladder in PRD §10.
- 13.0 build days across M0–M4 (21 tasks). No human-gated tasks; the Review Loop (0 sev-1,
  <= 6 sev-2) is the human acceptance.

## Open questions (non-blocking, from PRD Appendix)

- Auto day-cycle length: assumed 8 city-hours per real minute (a full day ~3 min), on by default,
  starting at 17:00.
- Default quality `med`, tilt-shift DOF on at med/high, off at low.
- Traffic is pure visual loops (no collision, no signals).
- No generated city names; the seed is the identity.

## Handoff state

- Not in Supabase `project_ideas` / `project_prds`; no build cron; no scaffold code.
- The PRD and BUILD_PLAN in `~/code/software-projects/prds/` and the copies here are identical
  except that `BUILD_PLAN.md` here points at `PRD.md` instead of the long file name.
