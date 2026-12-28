// TINYCITY — M0-T1 placeholder. The seeded generator, renderer and HUD arrive
// in later tasks; this placeholder only proves the module graph and the gate.
import * as THREE from 'three';

const app = document.getElementById('app');
if (app) {
  const status = document.createElement('p');
  status.textContent = `TINYCITY — scaffold ready (three r${THREE.REVISION})`;
  app.append(status);
}

// Minimal state echo consumed by scripts/check-headless.mjs's scenario walk.
// M0-T1 has no city to apply the scenario to yet.
const scenario = {
  seed: 42,
  timeOfDay: 17,
  weather: 'clear',
  view: 'diorama',
};

const WEATHERS = new Set(['clear', 'rain', 'snow']);
const VIEWS = new Set(['diorama', 'street', 'aerial', 'harbour', 'modern']);

function applyScenario(patch = {}) {
  if ('seed' in patch) {
    const seed = Number(patch.seed);
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
      throw new RangeError(`invalid seed: ${patch.seed}`);
    }
    scenario.seed = seed;
  }
  if ('timeOfDay' in patch) {
    const timeOfDay = Number(patch.timeOfDay);
    if (!Number.isFinite(timeOfDay) || timeOfDay < 0 || timeOfDay > 24) {
      throw new RangeError(`invalid timeOfDay: ${patch.timeOfDay}`);
    }
    scenario.timeOfDay = timeOfDay;
  }
  if ('weather' in patch) {
    if (!WEATHERS.has(patch.weather)) {
      throw new RangeError(`invalid weather: ${patch.weather}`);
    }
    scenario.weather = patch.weather;
  }
  if ('view' in patch) {
    if (!VIEWS.has(patch.view)) {
      throw new RangeError(`invalid view: ${patch.view}`);
    }
    scenario.view = patch.view;
  }
  return { ...scenario };
}

window.__TINYCITY_TEST__ = {
  applyScenario,
  getState: () => ({ ...scenario }),
};
window.__TINYCITY_READY__ = true;
