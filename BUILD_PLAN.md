# Build Plan: TINYCITY — A Living Low-Poly Miniature City

A single self-contained HTML page: a seeded stylised low-poly miniature city on a floating tile — old-town core of gabled houses around a plaza with a clock tower and market hall, a canal/river/bay with a bridge and boats, a park, a handful of modern blocks at the edge — that lives: day/night with lit windows and streetlamps, tiny traffic, clear/rain/snow weather, and a build-up animation on every new seed. See `PRD.md` for full requirements; the PRD wins on disagreement.

- **Stack:** vanilla JavaScript ES modules, three@0.160.0 (ES module URLs from unpkg, inline importmap), esbuild (single-file bundle), Node >= 20, node:test, headless Chrome/Chromium for the runtime gate
- **Runtime:** client-only; no backend, no storage, no inference; only Three.js CDN modules are fetched
- **Deliverable:** `dist/tinycity.html` (single file, per PRD §7.6)
- **Progress tracker:** `.task-progress.json` (generate with `plan2tracker`; one source of truth, no `.hermes/status.json`)
- **Commit convention:** `feat: <task-id> — <description>`, then a separate `chore: <task-id> — tracker update`; push after each task

## Two Acceptance Regimes ★

- **Machine gate** — `npm test` green (CitySpec determinism + pinned hashes, seeds 1..100 validity sweep, builder contract + dispose, palette discipline, state transitions, URL round-trip, lighting/weather thresholds, build-up + 5-rebuild soak), `npm run build` emits `dist/tinycity.html`, `npm run check:html` green (headless Chrome loads the built page and walks 4 canonical seeds x times {6, 12, 18.5, 22} x weather {clear, rain, snow} x views {diorama, street, aerial} with ZERO `console.error`, uncaught exceptions, or `THREE.WebGLProgram: Shader Error` lines), artifact scan clean (§7.6), draw-call/triangle ceiling (§8) respected.
- **Human review** — diorama reads as a charming stylised low-poly miniature city, not grey boxes; every §4 signature element present and recognisable on all four canonical seeds; day/night, weather, traffic, build-up and camera feel smooth; tilt-shift tasteful; HUD glassmorphic and uncluttered; 60 FPS at 1920x1080; responsive. Checked at milestone boundaries via the Review Loop (end of file).

## Human-Gated Tasks

None. All human work in this plan is the milestone Review Loop, not a build task.

---

## M0 — Spike & Foundation (1.5 d)

| Task | Description | Depends On | Est. |
|---|---|---|---|
| [x] M0-T1 | Scaffold repo + build gate: `package.json`, `index.html` template (inline importmap for `three` / `three/addons/`), `src/main.js` placeholder, `scripts/build.mjs` (esbuild bundle with three URL imports external -> inline JS/CSS into single `dist/tinycity.html`), `npm run build/test/check:html`, `scripts/check-artifact.mjs` (§7.6 scan), and `scripts/check-headless.mjs` that loads the built page in `google-chrome --headless=new --enable-unsafe-swiftshader --enable-logging=stderr`, walks `--seeds/--times/--weather/--views` flags through the page, and exits 1 on any console error, uncaught exception, or `THREE.WebGLProgram: Shader Error` | — | 0.75d |
| [x] M0-T2 | Spike (PRD §11): generator + builder spine on one city — seeded PRNG, 48x48 grid tile, one water feature + bridge, ~40 merged gabled low-poly houses from the locked palette (vertex colours, flat shading), sun + tile-fitted shadow map, sky dome + a few clouds, tilt-shift blur band; capture a beauty shot of seed 42 and record draw calls, triangles, build time and clean-shader verdict in `docs/spikes.md` | M0-T1 | 0.5d |
| [x] M0-T3 | Canonical fixtures: `src/core/rng.js`, `src/data/palette.js` (the PRD §4 palette), `src/generate/index.js` emitting a minimal CitySpec (§7.1: `seed`, `tile`, `water`, `roads`, `districts`), `CANONICAL_SEEDS = [42, 1337, 2026, 9001]` / `SWEEP = 1..100`; validator test scaffold (determinism, water on an edge, tile bounds) | M0-T1 | 0.25d |

**Machine gate:** `npm run build && npm test && npm run check:html` pass on the placeholder and spike page; `docs/spikes.md` records the spike numbers, the seed-42 beauty shot and the clean shader verdict.
**Human review:** spike verdict — does the seed-42 city read as a charming, art-directed stylised low-poly miniature city (palette, chunky silhouettes, flat shading, shadows, tilt-shift) rather than grey boxes? Recorded in `docs/spikes.md`.

## M1 — Generator & Terrain (2.5 d)

| Task | Description | Depends On | Est. |
|---|---|---|---|
| [x] M1-T1 | CitySpec generation core: `src/generate/{tile,water,roads}.js` — 24x24 plan grid on the 48-unit tile; water feature kinds `canal`/`river`/`bay` (>= 8 cells, touching one tile edge, sorted cells); road graph (plaza ring, main street, lanes) on axis-aligned polylines; the single `bridge` road crossing the water at its narrowest point; single connected network; determinism + grid tests (PRD F2, F4, F5, §7.1) | M0-T3 | 0.75d |
| [x] M1-T2 | Districts, lots, buildings, landmarks, props, traffic in the spec: `src/generate/{districts,buildings,landmarks,props,traffic}.js` — old-town/modern/park/harbour zoning; lot subdivision with frontage rule (<= 3 units to a road); >= 25 houses; 2..5 modern blocks (floors 4..10, top >= 2x tallest old-town roofline); 1 clocktower; >= 1 markethall; 1 fountain in the park; >= 3 boats; lighthouse iff `water.kind === 'bay'`; >= 30 trees (>= 6 in the park); >= 20 lamps; >= 4 stalls; roads' traffic loops (>= 3 routes, each >= 6 waypoints); all ids stable and sorted (PRD F6-F9, F13, §7.1) | M1-T1 | 0.75d |
| [x] M1-T3 | Generation invariants + fixtures: validator implementing every §7.1 rule, swept over seeds 1..100 and canonical seeds; connectivity (plaza, bridge, modern, harbour, park all reached), no overlapping AABBs, everything inside the tile with margin, nothing on water but bridge/boats/quay; pin CitySpec SHA-256 for canonical seeds in `tests/fixtures/cityspec-hashes.json`; canonical cities pairwise different (PRD §8) | M1-T2 | 0.5d |
| [x] M1-T4 | Terrain, water & backdrop builders: tile slab with faceted rock-strata sides / grass top / underside, low-poly surface, sky gradient dome, ~40 instanced low-poly cloud blobs below and around, water plane (stylised low-poly ripple shader, sky tint, foam edge), quay/embankment geometry where water meets land (PRD F3, F4) | M1-T2 | 0.5d |

**Machine gate:** `npm test` (determinism, pinned hashes, 100-seed validity sweep), `npm run build && npm run check:html -- --seeds canonical` with zero console/shader errors; tile/water build time recorded (<= 500 ms per seed at med).
**Human review:** seed-42 and seed-1337 terrain read as a floating slab of land with faceted strata sides, a legible water feature and clouds below; no holes in the underside.

## M2 — Builders & Stylised Look (4.0 d)

| Task | Description | Depends On | Est. |
|---|---|---|---|
| [x] M2-T1 | Road & bridge builder (`src/build/roads.js`): road ribbons with kerbs along the spec polylines, plaza paving, bridge deck + piers + railings with the road continuing across it (PRD F5) | M1-T4 | 0.5d |
| [x] M2-T2 | Old-town house kit (`src/build/housing.js`): gabled/hip low-poly houses with dormers, chimneys, doors, shuttered windows and some awnings, 1-3 storeys from spec, saturated plaster/roof palette from `palette.js`, merged to <= 3 geometries; all window quads merged into one mesh with a per-window `lit` attribute (§7.2) (PRD F6, F10) | M2-T1 | 1.0d |
| [x] M2-T3 | Modern district kit (`src/build/modern.js`): 2-5 mid-rise blocks with setbacks, glass window bands, rooftop units/antennae; visibly taller than the old town; merged per kit (PRD F7) | M2-T1 | 0.5d |
| [x] M2-T4 | Landmark kit (`src/build/landmarks.js`): clock tower / campanile with a clock face on the plaza; market hall with awning stalls; park fountain + benches; quay furniture (bollards, crates); lighthouse on bay seeds; boats (hull, mast, optional sail) (PRD F8) | M2-T2, M2-T3 | 0.75d |
| [x] M2-T5 | Props & vegetation (`src/build/props.js`): instanced round and conifer trees, streetlamps (instanced bulbs), hedges, crates/barrels, parked cars; counts and placement from spec (PRD F9) | M2-T2 | 0.5d |
| [ ] M2-T6 | Stylised look pass + post (`src/env/post.js`, `src/build/sky.js`, materials): flat-shaded palette-only materials (no hex outside `palette.js`), single sun with tile-fitted soft shadow map, sky-dome gradient, tilt-shift blur band + calibrated bloom + light vignette, quality hooks for the §10 ladder (PRD F10) | M2-T5, M1-T4 | 0.75d |

**Machine gate:** `npm test` (palette discipline grep, builder contract + dispose, window-mask single mesh), `npm run build && npm run check:html -- --seeds all-canonical`; draw calls <= 300 and triangles <= 800k at med on every canonical seed; all §7.6 artifact checks clean.
**Human review:** all four canonical seeds read as charming, distinct, stylised low-poly cities; every §4 signature element present and recognisable; tilt-shift and vignette tasteful; no grey-box feel, no overlapping or floating geometry.

## M3 — Living City (2.5 d)

| Task | Description | Depends On | Est. |
|---|---|---|---|
| [ ] M3-T1 | Day/night (`src/env/dayNight.js`): `timeOfDay` 0-24 with auto cycle (8 city-hours per real minute), sun/moon arc, sky/ambient/fog tint by hour, one dusk uniform driving the per-window lit mask and the streetlamp instance emissive, moon + stars at night; thresholds per §8 (day: lamps <= 0.05 and >= 90% windows unlit; 22:00: lamps >= 1.0 and >= 80% windows lit) (PRD F11) | M2-T6 | 0.75d |
| [ ] M3-T2 | Weather (`src/env/weather.js` + shaders): pooled rain streaks + wet-road darkening; pooled snow flakes + snow caps on roofs and ground; grey sky; eased transitions; particle counts scale with quality (high >= 1500 rain / >= 1200 snow; low <= 40%); snow caps only in snow (PRD F12, §8) | M3-T1 | 0.75d |
| [ ] M3-T3 | Traffic (`src/env/traffic.js`): instanced cars following the spec traffic loops with lane offset, eased turns and loop-seam blending, per-instance colour from the palette; boats bobbing and drifting on the water feature; deterministic, no per-frame allocation (PRD F13) | M2-T5 | 0.5d |
| [ ] M3-T4 | Build-up + rebuild (`src/env/buildUp.js`): New city -> dispose old city, tile settles, roads draw, buildings rise staggered, props pop in, traffic starts; ~3 s, skippable; instant under reduced motion; 5-rebuild soak (memory geometries/textures within +/-10%, no orphaned meshes, traffic running) (PRD F14, §8) | M3-T3 | 0.5d |

**Machine gate:** `npm test` (lighting + weather thresholds, weather counts, traffic bounds, build-up completion <= 4.0 s simulated + soak), `npm run check:html -- --seeds all-canonical --times 6,12,18.5,22 --weather clear,rain,snow --views diorama,street,aerial`; zero console/shader errors.
**Human review:** dusk windows and streetlamps come on and off at the right hours; night is readable; rain reads as rain with wet streets; snow reads as snow with white roofs; cars drive and turn correctly and never cross water; boats bob; build-up looks alive and finishes cleanly.

## M4 — HUD, Tour, Performance & Release (2.5 d)

| Task | Description | Depends On | Est. |
|---|---|---|---|
| [ ] M4-T1 | Glassmorphic HUD + loading screen (`src/ui/hud.js`): top-left title "TINYCITY — seed <n>" + live FPS; seed field + New city button; time-of-day slider + Auto day/night toggle; weather chips (Clear/Rain/Snow); quality selector; Hide UI; Copy share link; loading screen over the first generation (PRD F16) | M3-T4 | 0.75d |
| [ ] M4-T2 | Camera views, tour & seed URL (`src/core/camera.js`, `src/core/tour.js`): damped OrbitControls that cannot go under the tile; five eased presets per §7.5 (Diorama/Street/Aerial/Harbour/Modern); Auto tour sequence; read `#seed=` at boot with invalid-seed fallback; Copy share link writes `#seed=` (PRD F15, F19) | M4-T1 | 0.75d |
| [ ] M4-T3 | Performance pass: merge/instancing audit; draw-call and triangle ceilings re-run on all canonical seeds at med and low; degradation-ladder wiring per §10 (tilt-shift -> bloom -> shadows -> particles -> props -> traffic -> clouds); re-run the 5-rebuild soak (PRD §10) | M4-T2 | 0.5d |
| [ ] M4-T4 | Review Loop pass with defect log (`QA.md`), fix sev-1; README with screenshots; final `dist/tinycity.html` verified against the artifact contract §7.6 (PRD F17, F18) | M4-T2, M4-T3 | 0.5d |

**Machine gate:** `npm test && npm run build && npm run check:html -- --seeds all-canonical --times 6,12,18.5,22 --weather clear,rain,snow --views diorama,street,aerial --ui`; all `[auto]` invariants green; single-file artifact scan clean; URL round-trip test green; README + QA.md present.
**Human review:** full Review Loop exit rule met (zero sev-1, <= 6 sev-2); HUD glassmorphic and uncluttered; Hide UI gives a pure viewport; 60 FPS at 1920x1080 on the reference desktop; responsive at 1280x720, 1920x1080, 390x844.

---

## Execution Rules

1. Read this file and `.task-progress.json` at session start.
2. Resolve the next task by **dependency order**, not visual order; skip nothing marked human-gated (there are none).
3. Read ALL existing source in `src/` before writing new code.
4. Implement properly — working code, not stubs. Tests fold into the task they verify: contract tests, validity sweep, state-machine tests, builder/dispose tests.
5. Every task that adds a shader runs `npm run check:html` — a clean JS parse is NOT a clean shader (a non-compiling ShaderMaterial only shows as `THREE.WebGLProgram: Shader Error` + repeated `useProgram: program not valid` in the console).
6. Never add an external image/texture/model/audio file or a non-CDN network fetch; procedural only (PRD §5). Colours come only from `src/data/palette.js`; `src/generate/` stays pure (no THREE, no `Math.random`, no `Date`, no global state).
7. Never let generation drift silently: if a generator change alters a canonical CitySpec, re-pin the hash in `tests/fixtures/cityspec-hashes.json` in the same task and say so in the commit message.
8. Update `.task-progress.json` after every task; commit trackers as their own `chore:` commit.

## Verification Gate — per task ★

- [ ] Code implemented; tests added/updated and passing (`npm test`)
- [ ] `[auto]` invariants relevant to this task pass (PRD §8)
- [ ] `npm run check:html` passes on the affected seed(s)/view(s) — zero console/shader errors
- [ ] `npm run build` emits `dist/tinycity.html`; artifact scan clean
- [ ] Draw calls / triangles within the §8 ceiling at med (and low, once the ladder is wired)
- [ ] Tracker updated, committed, pushed

## Review Loop — the artifact ★

1. **Load** `dist/tinycity.html` in a real browser (not SwiftShader).
2. **Walk** the checklist on the PRD §14 scenes:
   - Every `[review]` invariant in PRD §8.
   - Every §4 global signature on canonical seeds 42, 1337, 2026, 9001 at Diorama view, 12:00 and 18:30.
   - Seed 42 at 06:00 / 18:30 / 22:00; seed 1337 in rain and snow; seed 2026 at Street, Aerial, Harbour and Modern views.
   - A build-up and 3 consecutive New-city regenerations.
3. **Log** each defect in `QA.md`: `{ severity: sev-1 (view-breaking) | sev-2 (cosmetic), seed, view, hour, weather, repro }`.
4. **Fix**, then re-walk only the affected seeds/views.
5. **Exit rule:** zero sev-1; <= 6 sev-2. Record the final log in `.task-progress.json` / `QA.md`.
