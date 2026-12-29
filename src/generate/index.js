/**
 * Minimal CitySpec generator scaffold (M0-T3/M1-T1).
 * Pure and deterministic: seeded only, no Three.js import, no ambient
 * randomness, no clock, and no module-level mutable state.
 *
 * The remaining §7.1 CitySpec fields (buildings, props, traffic) are filled in
 * by later M1/M2 tasks.
 */
import { createRng } from '../core/rng.js';
import { GRID, createGridState } from './tile.js';
import { generateWater } from './water.js';
import { generateRoads } from './roads.js';

const DISTRICT_KINDS = ['old-town', 'modern', 'park', 'harbour'];

function makeDistricts(water) {
  const waterSet = new Set(water.cells.map(([cx, cz]) => `${cx},${cz}`));
  const buckets = new Map(DISTRICT_KINDS.map((kind) => [kind, []]));
  for (let cz = 0; cz < GRID; cz += 1) {
    for (let cx = 0; cx < GRID; cx += 1) {
      if (waterSet.has(`${cx},${cz}`)) continue;
      const west = cx < GRID / 2;
      const north = cz < GRID / 2;
      let kind;
      if (north && west) kind = 'old-town';
      else if (north && !west) kind = 'modern';
      else if (!north && west) kind = 'park';
      else kind = 'harbour';
      buckets.get(kind).push([cx, cz]);
    }
  }
  return DISTRICT_KINDS.map((kind, index) => ({
    id: `d${index}`,
    kind,
    cells: buckets.get(kind),
  }));
}

export function generateCity(seed) {
  const normalizedSeed = seed >>> 0;
  const state = createGridState(normalizedSeed);
  const rng = createRng(normalizedSeed);
  const water = generateWater(state, rng);
  const roads = generateRoads(state, water);
  const districts = makeDistricts(water);
  return {
    version: 1,
    seed: normalizedSeed,
    tile: { ...state.tile },
    water,
    roads,
    districts,
  };
}

export default generateCity;
