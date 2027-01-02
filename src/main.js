// TINYCITY — M2 look pass: full CitySpec city, quality-scaled shadows and post.
import * as THREE from 'three';
import palette from './data/palette.js';
import { generateCity } from './generate/index.js';
import { buildCity } from './build/index.js';
import { createTiltShiftPipeline } from './env/post.js';

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.info.autoReset = false;
renderer.domElement.setAttribute('aria-label', 'TINYCITY miniature city');
app.replaceChildren(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(palette.sky.day.top);

const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 600);
camera.position.set(43, 40, 53);
camera.lookAt(0, 0, 0);

const hemi = new THREE.HemisphereLight(palette.sky.day.top, palette.sand, 1.2);
scene.add(hemi);

const sun = new THREE.DirectionalLight(palette.glow, 3.1);
sun.position.set(-44, 46, 30);
sun.target.position.set(0, 0, 0);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -40;
sun.shadow.camera.right = 40;
sun.shadow.camera.top = 40;
sun.shadow.camera.bottom = -40;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 160;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.04;
scene.add(sun);
scene.add(sun.target);

const post = createTiltShiftPipeline(renderer);
const drawingSize = new THREE.Vector2();

const scenario = {
  seed: 42,
  timeOfDay: 17,
  weather: 'clear',
  view: 'diorama',
  quality: 'med',
};
const WEATHERS = new Set(['clear', 'rain', 'snow']);
const VIEWS = new Set(['diorama', 'street', 'aerial', 'harbour', 'modern']);
const QUALITIES = new Set(['low', 'med', 'high']);
const SHADOW_MAP_SIZE = { low: 512, med: 1024, high: 2048 };

const metrics = {
  seed: scenario.seed,
  generateMs: 0,
  buildMs: 0,
  totalBuildMs: 0,
  drawCalls: 0,
  triangles: 0,
  geometries: 0,
  textures: 0,
  buildings: 0,
  waterCells: 0,
  cloudBlobs: 0,
  windowQuads: 0,
  litWindows: 0,
  windowMeshes: 0,
  landmarks: 0,
  stalls: 0,
  benches: 0,
  bollards: 0,
  crates: 0,
  boats: 0,
  trees: 0,
  conifers: 0,
  lamps: 0,
  cars: 0,
  hedges: 0,
  quality: scenario.quality,
};
window.__TINYCITY_METRICS__ = metrics;

let city = null;

function applyShadowQuality(quality) {
  const size = SHADOW_MAP_SIZE[quality] ?? 1024;
  if (sun.shadow.mapSize.x === size && sun.shadow.mapSize.y === size) return;
  sun.shadow.mapSize.set(size, size);
  if (sun.shadow.map) {
    sun.shadow.map.dispose();
    sun.shadow.map = null;
  }
}

function applyQuality(quality) {
  post.setQuality(quality);
  applyShadowQuality(quality);
  if (city) city.setQuality(quality);
  metrics.quality = quality;
}

function resize() {
  const width = Math.max(1, app.clientWidth || window.innerWidth);
  const height = Math.max(1, app.clientHeight || window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.getDrawingBufferSize(drawingSize);
  post.setSize(drawingSize.x, drawingSize.y);
}

function rebuild(seed) {
  const generateStart = performance.now();
  const spec = generateCity(seed);
  const generateMs = performance.now() - generateStart;

  if (city) city.dispose();

  const buildStart = performance.now();
  city = buildCity(spec, { palette, quality: scenario.quality });
  scene.add(city.root);
  const buildMs = performance.now() - buildStart;

  scenario.seed = spec.seed;
  metrics.seed = spec.seed;
  metrics.quality = scenario.quality;
  metrics.generateMs = generateMs;
  metrics.buildMs = buildMs;
  metrics.totalBuildMs = generateMs + buildMs;
  metrics.buildings = spec.buildings.length;
  metrics.waterCells = spec.water.cells.length;
  metrics.cloudBlobs = city.kits.clouds.mesh.count;
  const windowStats = city.windowStats;
  metrics.windowQuads = windowStats.windowQuads;
  metrics.litWindows = windowStats.litWindows;
  metrics.windowMeshes = windowStats.windowMeshes;
  const landmarkStats = city.kits.landmarks?.stats;
  metrics.landmarks = landmarkStats?.landmarks ?? 0;
  metrics.stalls = landmarkStats?.stalls ?? 0;
  metrics.benches = landmarkStats?.benches ?? 0;
  metrics.bollards = landmarkStats?.bollards ?? 0;
  metrics.crates = landmarkStats?.crates ?? 0;
  metrics.boats = landmarkStats?.boats ?? 0;
  const propStats = city.kits.props?.stats;
  metrics.trees = propStats?.trees ?? 0;
  metrics.conifers = propStats?.conifers ?? 0;
  metrics.lamps = propStats?.lamps ?? 0;
  metrics.cars = propStats?.cars ?? 0;
  metrics.hedges = propStats?.hedges ?? 0;
}

function render() {
  renderer.info.reset();
  post.render(scene, camera);
  metrics.drawCalls = renderer.info.render.calls;
  metrics.triangles = renderer.info.render.triangles;
  metrics.geometries = renderer.info.memory.geometries;
  metrics.textures = renderer.info.memory.textures;
}

function validatePatch(patch) {
  if ('seed' in patch) {
    const seed = Number(patch.seed);
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
      throw new RangeError(`invalid seed: ${patch.seed}`);
    }
    patch.seed = seed;
  }
  if ('timeOfDay' in patch) {
    const timeOfDay = Number(patch.timeOfDay);
    if (!Number.isFinite(timeOfDay) || timeOfDay < 0 || timeOfDay > 24) {
      throw new RangeError(`invalid timeOfDay: ${patch.timeOfDay}`);
    }
    patch.timeOfDay = timeOfDay;
  }
  if ('weather' in patch && !WEATHERS.has(patch.weather)) {
    throw new RangeError(`invalid weather: ${patch.weather}`);
  }
  if ('view' in patch && !VIEWS.has(patch.view)) {
    throw new RangeError(`invalid view: ${patch.view}`);
  }
  if ('quality' in patch && !QUALITIES.has(patch.quality)) {
    throw new RangeError(`invalid quality: ${patch.quality}`);
  }
  return patch;
}

function applyScenario(rawPatch = {}) {
  const patch = validatePatch({ ...rawPatch });
  if ('timeOfDay' in patch) scenario.timeOfDay = patch.timeOfDay;
  if ('weather' in patch) scenario.weather = patch.weather;
  if ('view' in patch) scenario.view = patch.view;
  if ('quality' in patch) {
    scenario.quality = patch.quality;
    applyQuality(patch.quality);
  }
  if ('seed' in patch && patch.seed !== scenario.seed) {
    rebuild(patch.seed);
  }
  render();
  return { ...scenario };
}

window.__TINYCITY_TEST__ = {
  applyScenario,
  getState: () => ({ ...scenario }),
  getMetrics: () => ({ ...metrics }),
};

window.addEventListener('resize', resize);

resize();
applyQuality(scenario.quality);
rebuild(42);
render();
window.__TINYCITY_READY__ = true;

let previousTime = performance.now();
function animate(now) {
  const delta = Math.min(0.05, Math.max(0, (now - previousTime) / 1000));
  previousTime = now;
  if (city) city.update(delta, scenario);
  render();
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
