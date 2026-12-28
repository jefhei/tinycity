# TINYCITY — A Living Low-Poly Miniature City

**Product Requirements Document (PRD)**

| Field | Value |
|---|---|
| Idea ID | — (Jeff's idea; not in `project_ideas`) |
| Category | 3D web / Three.js |
| Difficulty | Advanced |
| Status | Draft |
| Generated | 2026-12-28 |
| Author | Hermes Agent (debian2), from Jeff's brief in session; house format follows the wonders-of-the-earth / aurelia PRDs |
| MVP Timeline | 13 build days (M0–M4) |
| **Generation paradigm** | **Procedural** — 100% seeded geometry/vertex-colour/shader/Canvas2D, zero external assets |

> Provenance: brief from Jeff, 2026-12-28 — "a three.js project similar to wonders-of-world and
> aurelia … called tinycity with stylised low-poly procedural art." Confirmed in session: a
> **seeded miniature city diorama on a floating tile** where "New city" regenerates a fresh town;
> **timeless mixed** flavour (an old-town core of gabled houses, a few taller modern blocks at the
> edge). The "living city" multi-select was skipped, so this PRD **assumes all four elements are
> MVP**: day/night with lit windows and streetlamps, tiny traffic (cars + boats), weather
> (clear / rain / snow), and an animated build-up when a new seed loads. If Jeff wants any of
> those dropped, cut it from §6.1 and the matching M3 task — nothing else depends on it.

---

## 1. Executive Summary

TINYCITY is a single self-contained HTML page that opens on a living, stylised low-poly
miniature city sitting on a floating square tile of land, and lets the visitor orbit it, change
its light, weather and camera, and — with one press — grow a brand-new town from a seed number.

Every seed deterministically generates a different city: a tile slab of faceted rock strata with
a grass top hovering over a soft sky, a canal or bay cutting one side, a street network with a
bridge, an old-town core of gabled low-poly houses clustered around a plaza with a clock tower
and a market hall, a park with trees and a fountain, a quay with boats (plus a lighthouse on bay
seeds), and two to five taller glassy modern blocks at the edge. The city is not static: a
day/night cycle runs the sun and moon overhead and lights windows and streetlamps at dusk; tiny
cars drive the road network and boats bob on the water; weather switches between clear, rain and
snow (wet roads, snowy roofs); and a new seed assembles itself building by building.

Nothing is loaded from disk: every mesh is Three.js geometry with flat-shaded vertex colours from
one palette, and the only network fetch is Three.js itself as ES modules from a CDN. The page
ships as ONE ready-to-run HTML file with a glassmorphic HUD (title + seed, New city, seed field,
time-of-day slider + auto cycle, weather chips, camera views, Auto tour, quality, Hide UI,
Copy share link), a loading screen, and a tilt-shift "miniature" look.

The core loop: open page → a city grows in → orbit it (or pick a camera view) → scrub the hour or
let the day cycle, flip the weather, watch the cars go → New city (or type/paste a seed) →
a fresh town builds itself → repeat. Target 60 FPS, responsive layout, zero console or shader
errors.

## 2. Problem Statement

Stylised miniature-city 3D on the web comes in two flavours, both awkward to share. The
asset-heavy kind ships a kit of glTF models and texture atlases (hundreds of files, licences, a
20–80 MB download) and is usually a fixed scene you can only orbit. The procedural kind is a
city generator whose output reads as a grey "white model" — extruded boxes for massing studies,
no art direction, no life, meant for planners rather than people.

Existing single-page 3D demos also tend to stop at one hero look: one city, one time of day, no
weather, nothing that moves except the camera. TINYCITY closes the gap: a seeded generator whose
output is art-directed from the start (a locked palette, a hand-built low-poly kit, flat shading,
a tilt-shift miniature lens), a timeless old-town-plus-modern edge composition, streets that
actually carry traffic, and a day that turns into night with the windows coming on — all in one
self-contained HTML file that opens anywhere.

## 3. Target Audience

| Persona | Pain Point | TINYCITY Value |
|---|---|---|
| Jeff / showcase presenter | 3D demos need asset packs and a server; hard to share one file | One self-contained `.html`: double-click or host anywhere, zero assets to license or ship; seed in the URL shares a specific city |
| Casual web viewer | Miniature-city demos are static pictures or slow videos | Orbit a living town: day turns to night, cars move, rain falls, snow settles, one click grows a new city |
| Creative-tech / Three.js audience | Procedural city generators read as grey boxes; low-poly art direction is hard to keep consistent at scale | 100% procedural reference: seeded city-spec generator, merged/instanced low-poly kits, palette discipline, faked DOF miniature look |
| Educators / parents | "How does a town get laid out?" is easier shown than told | A readable, named layout (plaza, old town, modern edge, harbour, park, bridge) that regenerates on demand |

**Primary:** casual viewer with a browser (the "look at this" moment) and Jeff as reviewer/owner.
**Secondary:** creative-coding readers, teachers, anyone who wants a zero-asset demo fixture.

## 4. Art Direction / Theme Brief ★

**Theme: "TINYCITY — a tiny living city on a floating tile", stylised low-poly miniature.**

- **Reference imagery:** none external (asset-free constraint). Ground truth is this brief: the
  look is the **model-village / tabletop-diorama** idiom — chunky low-poly volumes with flat
  faceted shading, exaggerated roof silhouettes (steep gables, fat chimneys, dormers), clean
  readable masses, warm saturated colour blocking, hard soft-edged sun shadows — viewed through a
  shallow "tilt-shift" lens so the town reads as a hand-sized model floating in a clear sky.
  Judge against that, not against realism.
- **Mood / atmosphere:** calm, cosy, daylight-bright and optimistic; golden hour at start; dusk
  with warm windows is the money shot; rain and snow are gentle, not grim.
- **Palette anchors (locked — lives in `src/data/palette.js`, §7.3):**
  - sky: day `#bfe3f2` → horizon `#fbe7c6`; golden hour `#f6b27a` → `#ffd9a0`; dusk `#2a3358` →
    `#7a6a9a`; night `#141a33` → `#3b4a7a`
  - land: grass `#8fbf6a`, meadow dark `#6fa659`, strata rock `#b08a6a` / `#8a6852`, sand/path
    `#e2cfa4`
  - water: `#4fa3c7`, deep `#2f7fa0`, foam `#d8f1f6`
  - streets: road `#6b6f78`, kerb `#cfc9bc`, plaza paving `#d9c9a8`
  - plaster walls: cream `#f2e8d5`, ochre `#e6b566`, terracotta `#d97a5a`, sage `#a9c4a0`,
    dusty blue `#8fb0c9`, rose `#d9a0a0`
  - roofs: terracotta `#c9604a`, slate `#5f6b7a`, plum `#7a5a73`, moss `#6f8f5f`, charcoal `#3f4450`
  - modern: glass `#7fb7d6`, concrete `#cfd3d6`, steel `#9aa3ab`
  - glow: window/streetlamp `#ffcf7a`; snow `#f4f7fa`; cars: red `#e0554f`, yellow `#f2c14e`,
    teal `#3fa9a0`, cream `#efe3c8`, blue `#4f7fc0`; trees: `#6fa659` / `#4f8a4a` / conifer
    `#3f6f52`
- **Material vocabulary:** one flat-shaded vertex-coloured material per kit class (plaster, roof,
  modern, prop, terrain, water) — no image textures, no PBR gloss; colour carries the art. Roof
  ridges, window insets, doors, awnings, chimneys, dormers, kerbs, quay walls and bridge piers
  are **geometry**, not texture.
- **Global signatures (all must be present in every seed, in any weather and hour):**
  1. **Floating tile** — a 48×48-unit square slab (~5 units deep) of faceted rock strata with a
     grass top and a slightly irregular low-poly surface, hovering over a soft sky gradient with
     low-poly clouds drifting below and around; no horizon terrain, no ground plane.
  2. **Old-town core** — densely clustered gabled low-poly houses (1–3 storeys, gable/hip roofs,
     chimneys, dormers, doors, shuttered windows, some awnings) around a paved **plaza** with a
     **clock tower (campanile)** and a **market hall** (with stalls).
  3. **Water feature** — a **canal, river or bay** cutting the tile from at least one edge (≥ 8
     plan cells), with quay/embankment walls, and **one bridge** carrying a road across it.
  4. **Harbour** — a quay with **≥ 3 boats** and bollards/crates; **lighthouse** on every bay seed.
  5. **Park** — a green with **≥ 6 trees**, a **fountain** and benches.
  6. **Modern edge** — **2–5 mid-rise blocks** (4–10 floors) with setbacks, rooftop units and
     glass window bands at the tile edge; visibly taller (≥ 2×) than any old-town roofline.
  7. **Street network** — paved streets and lanes with kerbs in one connected network joining
     plaza, bridge, modern edge, harbour and park; houses front onto them.
  8. **Life** — a day/night cycle with lit windows and streetlamps after dusk; tiny cars on the
     roads; boats on the water; clear/rain/snow weather; an animated build-up on every new seed.
- **Scale & extent:** tile 48×48 units (plan grid 24×24 cells of 2 units), slab ~5 units deep;
  old-town houses 1–2 cells wide, rooflines ≤ 8 units; modern blocks 8–22 units; camera orbits
  at ~55–95 units from the tile centre; street-level view puts the eye at ~1.6 units inside the
  old town; the tile is the whole world — nothing exists outside it (except sky, clouds, weather
  particles).
- **Anti-goals (non-negotiable):** zero external images, textures, 3D models or audio files; no
  photoreal/PBR look (this is deliberately stylised); no grey untextured "white model" boxes; no
  Manhattan-level skyscraper density (the modern edge is a handful of blocks, not a skyline); no
  cars without roads, no props floating off the tile, no buildings in the water; no HUD clutter
  over the viewport; no game-style chrome (no score, no resource bars); no skybox photos.

## 5. Generation Paradigm ★

- [x] **Procedural** — every mesh, colour and placement is generated by code from a seed: a pure
  seeded generator emits a **CitySpec** (§7.1); builders turn that into flat-shaded low-poly
  Three.js geometry; shaders handle sky, water and weather. No authored asset files.
- [ ] Authored / [ ] AI-generated / [ ] Reconstructed / [ ] Hybrid

**Chosen paradigm & rationale:** a shareable single-file miniature city with zero assets and a
"New city" button can only be procedural. It brings three dominant risks, each de-risked in M0
and bounded in §8/§10: (a) **the aesthetic read** — procedural towns default to grey boxes, so
the palette, kit and law are locked in §4 and judged on a beauty seed before building out;
(b) **generation validity on unusual seeds** — overlaps, stranded roads or a missing landmark on
some seed; a seed sweep plus a CitySpec validator in M0/M1 is the fix; (c) **draw calls** —
hundreds of buildings, windows, trees and cars; merged kits and instancing with a ceiling
measured in M0.

## 6. Feature Requirements

### 6.1 Must-Have (MVP)

| ID | Feature | Description | Priority |
|---|---|---|---|
| F1 | Renderer & pipeline | Three.js `0.160.0` via ES module CDN; `ACESFilmicToneMapping`; one directional sun with a tile-fitted soft shadow map; responsive canvas; 60 FPS target; quality tiers | P0 |
| F2 | Seeded generation core | Deterministic PRNG from a 32-bit seed; seed from URL / HUD input / "New city"; same seed → identical CitySpec and identical city; CitySpec JSON per §7.1 | P0 |
| F3 | Floating tile & terrain | 48×48-unit slab with faceted rock-strata sides, grass top, low-poly surface; hovering over a soft sky gradient with low-poly clouds below/around | P0 |
| F4 | Water feature | Canal / river / bay cutting the tile from one edge, quay walls, stylised low-poly water surface (sky-tinted, gentle ripple), foam edge | P0 |
| F5 | Road network & bridge | Connected street/lane network (plaza ring, main street, lanes to each district); road ribbon meshes with kerbs; one bridge carrying a road across the water | P0 |
| F6 | Old-town house kit | Procedural gabled low-poly houses: 1–3 storeys, gable/hip roofs, chimneys, dormers, doors, shuttered windows, awnings, saturated plaster palette; ≥ 25 per city, clustered on the plaza, fronting a road | P0 |
| F7 | Modern district kit | 2–5 mid-rise blocks (4–10 floors) at the tile edge: setbacks, rooftop units, glass window bands; ≥ 2× old-town roofline height | P0 |
| F8 | Landmark kit | Clock tower (campanile) on the plaza; market hall with awninged stalls; the bridge; park fountain + benches; quay with ≥ 3 boats and bollards/crates; lighthouse on bay seeds | P0 |
| F9 | Props & vegetation kit | Instanced low-poly trees (round + conifer), streetlamps, market stalls, benches, crates/barrels, hedges, parked cars; park ≥ 6 trees, ≥ 30 trees city-wide, ≥ 20 streetlamps | P0 |
| F10 | Stylised low-poly look & post | Flat-shaded vertex-colour materials from the locked palette (no hex outside `palette.js`); hard sun shadows; sky-dome gradient; subtle tilt-shift (shallow-DOF band) + calibrated bloom + light vignette; quality-scaled | P0 |
| F11 | Day/night cycle | `timeOfDay` 0–24 slider + auto cycle (default 8 city-hours per real minute ≈ 3 min/day); sun/moon arc, sky/ambient tint; window quads + streetlamp bulbs come on at dusk (per-window lit mask), off by day; moon/stars at night; smooth transitions | P0 |
| F12 | Weather | Clear / Rain / Snow chips: rain streaks + darkened wet roads; snow flakes + snow caps on roofs and ground; grey sky; eased transitions; particle counts scale with quality | P0 |
| F13 | Tiny traffic | Cars drive the road network loops (lane offset, easing through turns, deterministic), parked cars at the kerb; boats bob and drift along the water feature | P0 |
| F14 | Animated build-up | On a new seed the city assembles: tile settles, roads draw, buildings rise staggered, props pop in, traffic starts; ~3 s, skippable, instant under reduced motion | P0 |
| F15 | Camera & views | Damped OrbitControls around the tile; five eased presets — Diorama (3/4 hero), Street (in the old town), Aerial, Harbour, Modern; Auto tour cycles shots | P0 |
| F16 | Glassmorphic HUD | Title "TINYCITY — seed <n>" + live FPS; seed field + New city button; time-of-day slider + Auto day/night toggle; weather chips; view buttons; Tour; Quality; Hide UI; Copy share link; loading screen over first generation | P0 |
| F17 | Single self-contained HTML | Inline CSS + JS; zero external images/textures/models/audio; only `three@0.160.0` ES module URLs from unpkg/jsdelivr (an inline importmap is allowed); output is one ready-to-run file | P0 |
| F18 | Responsive & clean | Responsive layout at 1920×1080, 1280×720, 390×844; zero console errors, zero uncaught exceptions, zero shader errors | P0 |
| F19 | Seed in the URL | `#seed=<n>` read at boot; "Copy share link" writes seed (and, P1, the rest of the state); invalid seed falls back to default with a note | P0 |

### 6.2 Nice-to-Have (Post-MVP)

| ID | Feature | Description | Priority |
|---|---|---|---|
| F20 | Full shareable state | URL fragment encodes seed + time + weather + view + quality, restored on load | P1 |
| F21 | Keyboard shortcuts | N = new city, 1–5 = views, W = cycle weather, T = tour, H = hide UI, Space = pause the day | P1 |
| F22 | Procedural ambience | WebAudio-only birds by day / crickets at night / rain hiss / faint traffic hum — no audio files | P2 |
| F23 | Reduced-motion mode | `prefers-reduced-motion`: skip build-up, snap transitions, no auto tour | P1 |
| F24 | Screenshot export | One-click PNG of the current view via canvas capture | P2 |
| F25 | Tilt-shift control | Slider for the miniature blur strength (and an off switch) | P1 |
| F26 | Traffic density & pedestrians | Quiet / normal / rush; tiny walking figures on the pavements | P2 |
| F27 | Seasons | Summer / autumn / winter foliage tint and palette shift independent of weather | P2 |

## 7. Data Contracts ★

All modules live in `src/` as ES modules; tests enforce every shape below (no runtime type
layer needed). Units are tile units (1 unit ≈ one low-poly "metre"); the plan grid is
**24×24 cells of 2×2 units** over a **48×48-unit tile**.

### 7.1 CitySpec — the seeded city plan (pure JSON)

`generateCity(seed: uint32) -> CitySpec` is the only source of truth for everything built.
It must not import Three.js, call `Math.random`, read the clock, or mutate its inputs.

```
CitySpec = {
  version: 1,
  seed: uint32,
  tile:   { size: 48, depth: 5, grid: 24, cell: 2 },
  water:  { kind: 'canal' | 'river' | 'bay',
            cells: [[cx, cz], ...],            // plan cells, sorted
            bridge: { cx, cz, axis: 'x' | 'z', lengthCells } },
  roads:  [{ id, kind: 'street' | 'lane' | 'bridge', width, points: [[x, z], ...] }], // x,z in units
  districts: [{ id, kind: 'old-town' | 'modern' | 'park' | 'harbour', cells: [[cx, cz], ...] }],
  buildings: [{ id, kind: 'house' | 'townhouse' | 'modern' | 'clocktower' | 'markethall' |
                       'lighthouse' | 'fountain',
                x, z, rotation: 0|90|180|270, floors, footprint: [w, d],
                roof: 'gable' | 'hip' | 'flat' | 'spire', palette: { wall, roof } }],
  props:  [{ id, kind: 'tree' | 'conifer' | 'lamp' | 'bench' | 'stall' | 'crate' | 'bollard' |
                       'car' | 'boat', x, z, rotation, variant }],
  traffic: { routes: [{ id, points: [[x, z], ...], loop: bool,
                        vehicles: [{ id, kind: 'car' | 'boat', offset: 0..1, speed, color }] }] }
}
```

Rules (the validator in §8 enforces them):

- `seed` is the uint32 the HUD shows and the URL carries.
- **Counts per city:** `water.cells.length ≥ 8` and at least one water cell on a tile edge;
  exactly 1 `road` of kind `bridge`; `buildings` of kind `house`/`townhouse` ≥ 25; kind `modern`
  in 2..5 with `floors` 4..10; exactly 1 `clocktower`; ≥ 1 `markethall`; exactly 1 `fountain`
  (in the park); exactly 1 `lighthouse` iff `water.kind === 'bay'`; `props` kind `boat` ≥ 3;
  `tree`/`conifer` ≥ 30 city-wide with ≥ 6 in the park; `lamp` ≥ 20; `stall` ≥ 4 at the market
  hall; `traffic.routes.length ≥ 1` loop with ≥ 6 waypoints, and ≥ 3 routes total.
- **Placement:** every building/prop footprint lies inside the tile with a ≥ 1-unit margin; no
  two building footprints overlap (AABB); no building or non-bridge prop on water, road or park
  cells; every building within 3 units of a road polyline (frontage); every `car` on a road,
  every `boat` on water.
- **Connectivity:** road polylines form one connected network reaching the plaza, the bridge,
  the modern district, the harbour quay and the park.
- **Heights:** every `modern` block's top is ≥ 2× the tallest old-town roofline.
- **Ordering:** `water.cells`, `districts[].cells` sorted; `buildings`/`props` sorted by `id`
  (ids stable and unique: `b0…`, `p0…`, `r0…` in generation order) so JSON is byte-stable.

### 7.2 Module contracts

- **Generator** — `src/generate/index.js` default-exports `generateCity(seed) -> CitySpec`.
  Sub-steps (`tile.js`, `water.js`, `roads.js`, `districts.js`, `buildings.js`,
  `landmarks.js`, `props.js`, `traffic.js`) are pure functions on an intermediate grid state.
- **Builder** — `src/build/index.js` exports
  `buildCity(spec, ctx) -> { root: THREE.Group, update(dt, env), setTime(t), setWeather(w, instant),
  setQuality(q), rebuild(spec), dispose() }`, where
  `ctx = { THREE, palette, quality }`. Kit modules in `src/build/` (`tile`, `water`, `roads`,
  `housing`, `modern`, `landmarks`, `props`, `sky`, `clouds`) each export
  `build(spec, ctx) -> { group, update?, dispose }`; all static town geometry per kit is merged
  into the fewest geometries possible (target: tile 1–2, roads 1–2, housing 1–3, modern 1–2,
  landmarks 1–4, props instanced per kind) and every kit frees everything it created in
  `dispose()`. `update(dt, env)` must not allocate (reuse vectors/quaternions).
- **Palette** — `src/data/palette.js` exports the named colour slots of §4 (sky day/horizon/
  golden/dusk/night, grass, rock, water, road, kerb, paving, plaster[], roofs[], modern, glow,
  snow, cars[], trees[]). Builders and generators read colours only from `palette`; **no hex
  colour literal may appear outside `palette.js`** (tested by grep).
- **Window & lamp mask** — every window quad carries a deterministic per-window `lit` flag
  (from the seed) and all windows merge into one mesh; one uniform drives the dusk fade, and a
  window is lit iff its flag is set and `timeOfDay` is in the dusk–dawn range. Streetlamps are
  one instanced bulb mesh with the same dusk rule.

### 7.3 Environment state contract

`{ seed: uint32, timeOfDay: 0..24, autoCycle: bool, weather: 'clear'|'rain'|'snow',
view: 'diorama'|'street'|'aerial'|'harbour'|'modern', tour: bool, hudVisible: bool,
quality: 'low'|'med'|'high', building: bool }` — pure transition functions in
`src/core/state.js` (unit-testable in Node with no GPU); the renderer only subscribes.
Defaults: `timeOfDay 17.0`, `autoCycle true`, `weather 'clear'`, `view 'diorama'`, `quality 'med'`.

### 7.4 Canonical seeds & sweep

- `CANONICAL_SEEDS = [42, 1337, 2026, 9001]` — the four visual-review cities; their CitySpec
  SHA-256 hashes are pinned in `tests/fixtures/cityspec-hashes.json` (a deliberate generator
  change re-pins them).
- `SWEEP = 1..100` — every seed must satisfy the §8 generation invariants (machine only).

### 7.5 Camera view contract

Five presets with fixed framing relative to the tile: `diorama` (3/4 aerial, ~65 units out,
fov 35), `street` (inside the old town, eye ~1.6 units, looking down the main street to the
plaza), `aerial` (top-down tilted ~60°, ~85 units), `harbour` (low over the water toward the
quay), `modern` (looking up the modern blocks from the edge). Transitions ease over 600–900 ms;
user orbit is damped.

### 7.6 Build artifact contract

`dist/tinycity.html`:

- One file; inline CSS; one inline `<script type="module">`, plus at most one inline
  `importmap` (as accepted for the wonders-of-earth reference) mapping `three` and
  `three/addons/` to the CDN; no relative `src=` references.
- The only permitted external network requests are `three@0.160.0` ES module URLs from
  `https://unpkg.com/three@0.160.0/` or `https://cdn.jsdelivr.net/npm/three@0.160.0/`.
- No `<img src>`, `<audio src>`, `<video src>`, `TextureLoader`/`GLTFLoader`/`AudioLoader` URL
  fetches, `fetch()`/XHR, Worker or WebSocket.
- Source of truth is the repo (`src/` + `scripts/build.mjs`); the single HTML is the exported
  artifact.

## 8. Closed-World Invariants ★

**`[auto]` — machine gate (tests + headless Chrome):**

- **Artifact scan:** `dist/tinycity.html` exists, is a single file, and its only external URLs
  are the allowed `three@0.160.0` CDN module URLs (§7.6); no asset loaders, media tags or
  runtime fetches.
- **Determinism:** `generateCity(seed)` twice → deep-equal JSON for all canonical seeds; the
  four canonical CitySpec SHA-256 hashes equal `tests/fixtures/cityspec-hashes.json`; the four
  canonical cities are pairwise different (not just the seeds).
- **Generation validity — seeds 1..100 and canonical:** every §7.1 rule holds for every seed:
  counts and kinds (≥ 25 houses; 2–5 modern blocks with floors 4–10; 1 clocktower; ≥ 1 market
  hall; 1 fountain; ≥ 3 boats; ≥ 30 trees with ≥ 6 in the park; ≥ 20 lamps; ≥ 4 stalls; the
  bridge; lighthouse iff `water.kind === 'bay'`); water ≥ 8 cells touching a tile edge; no
  overlapping building AABBs; everything inside the tile with margin; nothing on water except
  the bridge, boats and the quay edge; every building within 3 units of a road; road network is
  one connected component covering plaza, bridge, modern district, harbour and park; modern
  height ≥ 2× the tallest old-town roofline; traffic loops ≥ 6 waypoints.
- **Builder contract:** `buildCity(canonicalSeed)` returns a root group with ≥ 1 mesh and
  callable `update / setTime / setWeather / setQuality / dispose`; `dispose()` leaves the scene
  child count unchanged (Node test with a stub scene); every kit's `dispose()` is idempotent;
  `update(dt, env)` does not allocate (allocation counter in a Node harness over 600 ticks: 0
  new arrays/objects in the traffic and weather loops — verify by code review + counter).
- **Palette discipline:** no hex colour literal (`/#[0-9a-fA-F]{3,8}\b/`) anywhere under
  `src/generate/` or `src/build/`; colours resolve through `palette.js` (§7.2).
- **Lighting thresholds (dusk):** on every canonical seed at `timeOfDay 12` with clear weather:
  streetlamp emissive intensity ≤ 0.05 and ≥ 90% of window quads unlit; at `timeOfDay 22`:
  streetlamp emissive ≥ 1.0 and ≥ 80% of window quads lit. Under `weather 'snow'` at least 90%
  of roofs have a visible snow cap; at `'clear'` none do.
- **Weather counts:** high quality has ≥ 1500 rain streaks and ≥ 1200 snow flakes; low quality
  scales those down (≤ 40% of high); particles exist in exactly one of the three weather states.
- **Build-up:** after `rebuild(newSeed)` and stepping the build-up to completion in ≤ 4.0 s of
  simulated time, every building in the new spec has a mesh, the old city's meshes are gone, and
  traffic is running; 5 consecutive rebuilds leave `renderer.info.memory.geometries` and
  `.textures` within ±10% of the first rebuild (no leak).
- **Draw-call & triangle ceiling:** per view at med quality on every canonical seed:
  `renderer.info.render.calls ≤ 300` and `triangles ≤ 800,000`; at low quality ≤ 180 calls and
  ≤ 450,000 triangles (measured in the headless gate, diorama + street views).
- **Shader & console gate:** loading the built page and visiting each canonical seed × time
  `{6, 12, 18.5, 22}` × weather `{clear, rain, snow}` × views `{diorama, street, aerial}` produces
  ZERO `console.error`, ZERO uncaught exceptions and ZERO `THREE.WebGLProgram: Shader Error`
  lines in headless Chrome.
- **HUD / URL round-trip:** loading `dist/tinycity.html#seed=1337` shows seed 1337 in the HUD and
  generates `seed === 1337`; an invalid `#seed=abc` falls back to the default seed with a
  console-free warning; "New city" produces a seed ≠ current and a different CitySpec.

**`[review]` — human review loop (§14):**

- Diorama view reads at a glance as a charming, art-directed low-poly miniature city — cohesive
  palette, flat-shaded faceted volumes, chunky silhouettes — not grey boxes and not a pile of
  random primitives; the old town, park, modern edge, water and harbour are distinguishable.
- The tile reads as a floating slab: faceted strata sides all the way round, grass top, underside
  visible when the camera dips, clouds below; no holes or gaps at the edges.
- Old-town core: gabled houses tightly clustered around the plaza, clock tower and market hall
  readable, houses front the street and do not intersect each other or the plaza.
- Water feature: canal/river/bay reads as water with quay walls; the bridge reads as a road
  crossing; boats sit in the water (not on the quay); a lighthouse is present on bay seeds.
- Modern edge: 2–5 taller glassy blocks, visibly separate from and taller than the old town,
  with rooftop detail; not a skyline wall.
- Park: green with trees, fountain and benches; trees and lamps are scattered along streets, not
  in clusters of floating geometry.
- Day/night: the sun arcs, the sky warms at golden hour and goes blue-indigo at night; windows
  and streetlamps come on at dusk (not by day); night stays readable (no black hole).
- Weather: rain reads as rain with wet-darkened streets; snow reads as snow with white roofs and
  ground; transitions are smooth; no particles visibly inside buildings in the diorama view.
- Traffic: cars follow roads, turn smoothly, never drive through buildings or on water; boats
  bob naturally; nothing teleports at loop seams.
- Build-up: on New city the city assembles smoothly (roads → buildings → props → traffic), no
  popping or flicker at the end, completes in about 3 s, and repeated regenerations stay smooth.
- Camera: orbit is damped and cannot go under the tile; presets ease and frame their subject
  (street view never sits inside a wall); Auto tour is a pleasant sequence.
- Tilt-shift: the miniature blur band is tasteful (centre band sharp, far/near edges softly
  blurred) and the vignette is light; bloom does not blow the white plaster or snow.
- HUD: glassmorphic, never clutters the viewport; every control works (seed field, New city,
  time slider, auto cycle, weather chips, views, tour, quality, hide UI, copy link, loading
  screen); Hide UI leaves a pure viewport; 60 FPS at 1920×1080 on reference hardware; responsive
  at 1920×1080, 1280×720, 390×844.

## 9. Technical Architecture (High-Level)

```
                    seed (URL #seed / HUD field / "New city")
                                  │
                                  ▼
   src/generate/  — pure, no THREE, no Math.random/Date/global state
     rng → tile+water → roads+bridge → districts+lots → buildings+landmarks
          → props → traffic routes
                                  │
                             CitySpec (§7.1) ── tests: determinism, 100-seed validity sweep
                                  │
                                  ▼
   src/build/  — THREE builders, one kit per module
     tile · water · roads · housing · modern · landmarks · props · sky · clouds
     merge static geometry per kit; instancing for trees/lamps/cars/boats/weather
                                  │
                                  ▼
   src/env/  dayNight (sun/moon/sky, window+lamp mask) · weather (rain/snow/wet/snowcaps)
             traffic (instanced cars/boats pools) · buildUp · post (tilt-shift, bloom, vignette)
                                  │
   src/main.js (renderer, loop, environment state §7.3) ◄──► src/ui/hud.js
                                  │
   scripts/build.mjs (esbuild bundle, three URLs external → inline) ──► dist/tinycity.html (§7.6)
```

- **Stack:** vanilla JavaScript ES modules; `three@0.160.0` imported by full URL from unpkg
  (`OrbitControls`, `BufferGeometryUtils`, `EffectComposer`/`RenderPass`/`UnrealBloomPass` or a
  custom post chain); esbuild (devDependency) for the single-file bundle; Node ≥ 20; `node:test`
  for unit tests; headless Chromium/Chrome for the runtime gate.
- **Build:** `scripts/build.mjs` bundles `src/main.js` with esbuild (`--bundle --format=esm`,
  three URL imports marked external) and inlines JS + CSS into the `index.html` template →
  `dist/tinycity.html`. Dev may open `index.html` against unbundled sources.
- **Runtime:** client-only; no backend, no inference, no storage, no auth; network use is
  limited to the Three.js CDN module fetch.
- **Repo layout:** `index.html` (dev shell), `src/{main.js, data/palette.js, core/, generate/,
  build/, env/, ui/hud.js, shaders/}`, `scripts/{build.mjs, check-headless.mjs,
  check-artifact.mjs, shots.mjs}`, `tests/{fixtures/, *.test.mjs}`, `docs/{spikes.md, shots/}`,
  `dist/`, `PRD.md`, `BUILD_PLAN.md`, `.task-progress.json`, `QA.md`.
- **Design notes that keep the gates winnable:**
  - *Generator is pure and grid-based* so determinism and placement/connectivity are cheap Node
    tests that run in milliseconds, on 100 seeds at a time.
  - *Palette-only colours and merged kits*: one `MeshStandardMaterial`/`MeshLambertMaterial`
    (`flatShading: true, vertexColors: true`) per kit class after
    `BufferGeometryUtils.mergeGeometries` with transforms baked into positions/normals/colour
    attributes → draw calls ≈ kit count + instanced sets, not object count.
  - *All windows as one mesh* with a per-window `lit` attribute + one `uDusk` uniform (custom
    `onBeforeCompile` or `ShaderMaterial`) → lighting windows costs no draw calls and no
    per-window lights. Streetlamp bulbs: one instanced mesh, same dusk uniform. No point lights
    for lamps.
  - *Instancing* for trees, cars (per-instance colour via `setColorAt`), boats, rain/snow
    particles (preallocated pools) and clouds.
  - *Shadow map*: one directional light, shadow ortho camera fitted to the 48-unit tile, 2048
    high / 1024 med / 512 low / off.
  - *Post*: a half-res tilt-shift blur (screen-Y band, or a cheap depth-based variant) + optional
    half-res bloom + vignette, driven by `quality`.
  - *Three failure modes that matter:* (1) shader compile errors invisible to Node tests — the
    headless gate is mandatory; (2) per-frame allocations in traffic/weather causing GC hitches
    — pools and reuse rules above; (3) leaks across regenerations — the 5-rebuild soak check.

## 10. Fidelity / Performance Budget ★

**Target:** 60 FPS (16.6 ms/frame) at 1920×1080 on a desktop GPU in current Chrome/Firefox.
(SwiftShader headless runs are correctness/visual only — never scored for frame time.)

| Budget line | Allocation (ms) | Notes |
|---|---|---|
| Geometry / draw calls | 6.0 | ≤ 300 draw calls, ≤ 800k triangles per view at med (§8) |
| Shadows | 2.5 | one directional shadow map, tile-fitted ortho; 2048/1024/512/off |
| Water, sky, clouds | 2.0 | one water plane shader, sky dome, ~40 instanced low-poly cloud blobs |
| Weather particles | 1.5 | instanced/points in preallocated pools; 1500 rain / 1200 snow at high |
| Post (tilt-shift, bloom, vignette) | 3.0 | half-res blur; bloom half-res |
| Traffic / animation / UI | 1.6 | instanced cars/boats, DOM HUD composited |

**Degradation ladder (drop top-first when over budget):**
1. Tilt-shift blur passes (2 → 1 → off)
2. Bloom (off at low)
3. Shadow-map resolution (2048 → 1024 → 512 → off)
4. Weather particle counts (1500 → 800 → 400 rain; 1200 → 600 → 300 snow)
5. Prop/tree density (never remove a §4 landmark or a required minimum)
6. Traffic density (cars per route → fewer; keep ≥ 1 per route)
7. Cloud-blob count / window mask detail

- First load and "New city": generate + build ≤ 500 ms behind the loading screen; build-up
  animation ~3 s (skippable); no visible hitch > 50 ms on regeneration.

## 11. Risks & Spikes ★

| Risk | Why it's scary | De-risking spike (M0) | Fallback if it fails |
|---|---|---|---|
| "Charming low-poly" is a taste call; procedural boxes read as a grey white-model | The review loop is where both reference projects lost marks (landmark recognisability, grade read); aesthetic drift is the #1 way this fails review even with green gates | M0-T2: one full city (seed 42) with the locked palette, house kit, flat shading, sun/shadows, sky and tilt-shift; beauty shot + a written verdict in `docs/spikes.md`; palette locked in §4 | Strengthen the silhouette grammar (steeper roofs, fatter chimneys, chunkier blocks, 2-tone walls + awnings), fewer/bigger hero houses, more prop variety; re-judge |
| Generation validity on unusual seeds (overlaps, stranded roads, missing landmarks) | 100 seeds must be valid, not just the pretty one; a bad seed is a broken "New city" button | M0-T3 + M1: pure generator spine and the §8 validator wired before any builder; sweep 1..100 in CI | Replace free-form growth with a fixed layout grammar (district slots + seeded jitter) that is valid by construction |
| Draw calls with hundreds of buildings, windows, trees, cars | 300 buildings × parts = thousands of calls; window lighting is the classic trap | M0-T2 measures calls/triangles on a full-density 48×48 tile built with merged kits + windows-as-one-mesh + instancing | Merge all static geometry per material class city-wide; cut decorative geometry (dormers/awnings) before landmarks; lower prop density |
| Shader compile failures invisible to text/unit tests | Both reference one-shots hit a non-compiling shader (a whole subsystem blank while the page "worked") | M0-T1 wires the headless console/shader gate before any content | Gate is the fix: task fails and is repaired before commit; no milestone closes on a shader error |
| Per-frame allocations + regen leaks | GC hitches in traffic/weather; memory climbs after several "New city" clicks | §8 soak check (5 rebuilds, memory ±10%) + pools rule in §7.2 | Preallocate everything in pools at build time; on rebuild reuse buffers for same-size kits |
| Post-processing (tilt-shift + bloom) blows the frame budget | Post is 3 ms of a 16.6 ms frame and DOF is the classic SwiftShader/desktop cost | M0 budget numbers and §8 ceiling; quality ladder from the start | Drop to a cheap vertical-gradient blur or no DOF at med/low; keep vignette only |

## 12. Milestones & Timeline

| Milestone | Name | Days | Exit Criteria (machine + human) |
|---|---|---|---|
| M0 | Spike & Foundation | 1.5 | `npm run build` emits a single `dist/tinycity.html`; `npm run check:html` catches console/shader errors; generator spine + validator on canonical seeds; one full-city spike measured (draw calls, tris, load) and judged in `docs/spikes.md` |
| M1 | Generator & Terrain | 2.5 | CitySpec v1 complete and deterministic; validator green on seeds 1..100 and canonical; pinned spec hashes; tile, water feature, sky/cloud backdrop and their builders render with zero errors |
| M2 | Builders & Stylised Look | 4.0 | Roads/bridge, old-town house kit, modern kit, landmark kit, props/trees, palette-only flat-shaded materials, shadows, sky, tilt-shift post all in; ceiling met; human: canonical seeds read as charming low-poly cities with every §4 landmark |
| M3 | Living City | 2.5 | Day/night with window+lamp thresholds, weather clear/rain/snow with snow caps, traffic (cars+boats), build-up + 5-rebuild soak all pass the gate on canonical seeds; human: dusk/rain/snow/traffic/build-up look right |
| M4 | HUD, Tour, Performance & Release | 2.5 | HUD + seed field + `#seed` URL + views + tour + quality done; §10 ladder wired; Review Loop exit met; README + screenshots; final `dist/tinycity.html` verified against §7.6 |

**Total: 13.0 build days** (M0 1.5 + M1 2.5 + M2 4.0 + M3 2.5 + M4 2.5).

## 13. Success Metrics

**Machine-verifiable**
- `npm test` green: CitySpec determinism + pinned hashes, 100-seed validity sweep, builder
  contract + dispose, palette discipline, environment state transitions, URL round-trip,
  lighting/weather thresholds, build-up + soak.
- `npm run build` emits `dist/tinycity.html`; artifact scan confirms single file, zero external
  assets except the allowed `three@0.160.0` CDN modules.
- `npm run check:html` green: zero `console.error`, zero uncaught exceptions, zero
  `THREE.WebGLProgram: Shader Error` across 4 canonical seeds × times × weathers × views.
- Draw-call/triangle ceilings (§8) respected on every canonical seed at med and low quality.

**Human-verifiable (via the review loop, §14)**
- The diorama reads as a charming stylised low-poly miniature city, not grey boxes; palette and
  flat-shaded volumes hold together across seeds.
- Every §4 signature element is present and recognisable on all four canonical seeds.
- Day/night, weather, traffic, build-up and camera views feel smooth and alive.
- Tilt-shift tasteful; night readable; rain/snow read as rain/snow.
- HUD glassmorphic and uncluttered; every control works; Hide UI gives a pure viewport;
  60 FPS at 1920×1080 on reference hardware; responsive at the three viewport sizes.
- Review Loop exit rule: zero sev-1; ≤ 6 sev-2.

## 14. Review Loop Definition ★

- **Test scenes:** canonical seeds `42, 1337, 2026, 9001` at Diorama view, `timeOfDay 12` and
  `18.5`; seed 42 at `6`, `18.5`, `22`; seed 1337 in rain and snow; seed 2026 at Street, Aerial,
  Harbour and Modern views; a build-up and 3 consecutive New-city regenerations.
- **Checklist:** the `[review]` invariants in §8 + every §4 global signature.
- **Defect log:** each defect `{ severity: sev-1 (view-breaking) | sev-2 (cosmetic), seed, view,
  hour, weather, repro }` appended to `QA.md` in the repo.
- **Exit rule (honest):** zero sev-1; ≤ 6 sev-2. Cosmetic-perfect procedural geometry is not the
  MVP bar; unreachable gates get waived.

---

## Appendix — Provenance, Assumptions & Open Questions

- **Source brief (Jeff, 2026-12-28):** "I want to create a PRD and BUILD_PLAN for an idea I have
  for a three.js project similar to wonders-of-world and aurelia. It will called tinycity with
  stylised low-poly procedural art." Follow-up answers: **seeded miniature city diorama on a
  floating tile** with "New city" regenerating from a seed number/URL; **timeless mixed** flavour
  (old-town core of gabled houses + taller modern blocks at the edge).
- **Assumptions carried from the skipped question:** the "living city" multi-select was skipped,
  so all four — day/night windows + streetlamps, tiny traffic, weather, animated build-up — are
  MVP. Cutting one removes a feature from §6.1 and its task in M3 without touching the rest.
- **Open questions for Jeff (non-blocking):**
  1. Auto day-cycle length: this PRD assumes 8 city-hours per real minute (a full day ≈ 3 min),
     `autoCycle` on by default, and starting at `17:00` for the golden-hour first impression.
  2. Default quality tier (`med`) and whether the tilt-shift DOF should be on by default (this
     PRD says yes at med/high, off at low).
  3. Whether traffic should be pure visual loops (this PRD: yes — no collision or signals).
  4. Whether a generated city "name" (e.g. a two-word place name shown next to the seed) is
     wanted, or the seed alone is the identity.
- **Pipeline status:** a drafted PRD is NOT a tracked project. No `project_ideas` row, no repo
  skeleton (`~/code/github/tinycity`), no build cron yet — that is an explicit handoff (see
  `project-pipeline` skill). The files sit beside the wonders-of-the-earth and aurelia pairs in
  `~/code/software-projects/prds/`.
