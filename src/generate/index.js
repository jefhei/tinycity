/**
 * TINYCITY CitySpec generator (PRD §7.1).
 * Pure and deterministic: seeded only, no Three.js import, no ambient
 * randomness, no clock, and no module-level mutable state.
 */
import { createRng } from '../core/rng.js';
import { createGridState } from './tile.js';
import { generateWater } from './water.js';
import { generateRoads } from './roads.js';
import { generateDistricts } from './districts.js';
import { generateLandmarks } from './landmarks.js';
import { generateBuildings } from './buildings.js';
import { generateProps } from './props.js';
import { generateTraffic } from './traffic.js';

function assignIds(prefix, items) {
  items.forEach((item, index) => {
    item.id = `${prefix}${String(index).padStart(3, '0')}`;
  });
}

export function generateCity(seed) {
  const normalizedSeed = seed >>> 0;
  const state = createGridState(normalizedSeed);
  const rng = createRng(normalizedSeed);
  const water = generateWater(state, rng);
  const roads = generateRoads(state, water);
  const districts = generateDistricts(state, water, rng);
  generateLandmarks(state, water, roads, districts, rng);
  generateBuildings(state, water, roads, districts, rng);
  assignIds('b', state.buildings);
  const props = generateProps(state, water, roads, districts, rng);
  assignIds('p', props);
  const traffic = generateTraffic(state, water, roads, districts, rng);
  return {
    version: 1,
    seed: normalizedSeed,
    tile: { ...state.tile },
    water,
    roads,
    districts,
    buildings: state.buildings,
    props,
    traffic,
  };
}

export default generateCity;
