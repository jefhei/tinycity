# AGENTS.md — TINYCITY

A single self-contained Three.js HTML page: a seeded, stylised low-poly miniature city on a
floating tile (PRD §1). `PRD.md` is the source of truth; `BUILD_PLAN.md` is the task list;
`.task-progress.json` is the machine tracker; `docs/SEED.md` records provenance and locked
decisions.

## Rules

- Node 24 (`node`, `npm`, `npx` live in `~/.local/bin`; in a non-login shell run
  `export PATH="$HOME/.local/bin:$PATH"` first). Vanilla JavaScript ES modules; `three@0.160.0`
  imported by URL from unpkg/jsdelivr (inline importmap); esbuild for the single-file bundle;
  `node:test` for unit tests; headless Chrome (`/usr/bin/google-chrome`) for the runtime gate.
- Gate (run from repo root): `npm test && npm run build && npm run check:html`.
  All three must be green. A clean JS parse is NOT a clean shader: every task that adds or
  edits a shader runs `npm run check:html` (it fails on any `console.error`, uncaught exception
  or `THREE.WebGLProgram: Shader Error`).
- One task per turn: the FIRST pending task in `.task-progress.json` whose `depends_on` are
  complete (skip `human_gated`; this plan has none). Do not start the next task.
- Work inside this repo only: `/home/jeff/code/github/tinycity`.
- Follow `PRD.md` exactly; if `BUILD_PLAN.md` and `PRD.md` disagree, `PRD.md` wins and you flag
  the conflict instead of guessing. Implement properly — working code, not stubs. Tests fold
  into the task they verify.
- Procedural only (PRD §5, §7.6): no external images, textures, models, audio, or non-CDN
  network fetches; the only allowed external URLs are `three@0.160.0` ES modules from
  unpkg/jsdelivr. `dist/tinycity.html` stays ONE self-contained file; the artifact scan
  (`npm run check:artifact`) must stay clean.
- Colours come only from `src/data/palette.js` — no hex colour literal anywhere under
  `src/generate/` or `src/build/` (grep-tested). `src/generate/` stays pure: no THREE import,
  no `Math.random`, no `Date`, no global state. Same seed → identical CitySpec; if a generator
  change alters a canonical CitySpec (seeds 42, 1337, 2026, 9001), re-pin the SHA-256 in
  `tests/fixtures/cityspec-hashes.json` in the same task and say so in the commit.
- After finishing a task: tick its `[ ]` box in `BUILD_PLAN.md`, update `.task-progress.json`
  (status, commit, tests, verification), run the gate, commit `feat: <task-id> — <desc>`, then
  the tracker alone as `chore: <task-id> — tracker update` (never `git add -A`), then
  `git push origin main`.
- Remote: `origin` = https://github.com/jefhei/tinycity.git. Push `main` after each gate-green
  task. Never force-push. If a push fails (auth/network), stop and report the exact error — do
  not retry in a loop and do not edit `~/.git-credentials`.
- The milestone human review (Review Loop, PRD §14) is a human activity, not a build task:
  never claim a `[review]` invariant is met on the human's behalf; report what the machine gate
  proved and stop.
