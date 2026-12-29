/**
 * Minimal CitySpec generator scaffold (M0-T3).
 * Pure and deterministic: seeded only, no Three.js import, no ambient
 * randomness, no clock, and no module-level mutable state.
 *
 * The full §7.1 CitySpec (bridge, buildings, props, traffic) is filled in by
 * the M1/M2 tasks; this scaffold establishes the canonical fixture contract.
 */
import { createRng } from '../core/rng.js';

const TILE = Object.freeze({
  size: 48,
  depth: 5,
  grid: 24,
  cell: 2,
});

const WATER_KINDS = ['canal', 'river', 'bay'];
const DISTRICT_KINDS = ['old-town', 'modern', 'park', 'harbour'];

function cellCenter(cell) {
  return -TILE.size / 2 + (cell + 0.5) * TILE.cell;
}

function sortCells(cells) {
  return cells.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

function makeWater(rng) {
  const kind = rng.pick(WATER_KINDS);
  const side = rng.int(0, 3);
  let width;
  let depth;
  if (kind === 'bay') {
    width = rng.int(4, 5);
    depth = rng.int(3, 5);
  } else if (kind === 'river') {
    width = 2;
    depth = rng.int(14, 20);
  } else {
    width = 2;
    depth = rng.int(8, 12);
  }
  const start = rng.int(3, TILE.grid - width - 3);
  const cells = [];
  for (let d = 0; d < depth; d += 1) {
    for (let w = 0; w < width; w += 1) {
      const along = start + w;
      if (side === 0) cells.push([along, d]);
      else if (side === 1) cells.push([along, TILE.grid - 1 - d]);
      else if (side === 2) cells.push([d, along]);
      else cells.push([TILE.grid - 1 - d, along]);
    }
  }
  sortCells(cells);
  return { kind, cells };
}

function makeRoads(water) {
  const rowHasWater = new Array(TILE.grid).fill(false);
  const colHasWater = new Array(TILE.grid).fill(false);
  for (const [cx, cz] of water.cells) {
    colHasWater[cx] = true;
    rowHasWater[cz] = true;
  }
  const freeRows = [];
  const safeRows = [];
  const freeCols = [];
  for (let i = 0; i < TILE.grid; i += 1) {
    if (!rowHasWater[i]) {
      freeRows.push(i);
      const aboveFree = i === 0 || !rowHasWater[i - 1];
      const belowFree = i === TILE.grid - 1 || !rowHasWater[i + 1];
      if (aboveFree && belowFree) safeRows.push(i);
    }
    if (!colHasWater[i]) freeCols.push(i);
  }

  const roads = [];
  let nextId = 0;
  const addRoad = (kind, width, points) => {
    roads.push({ id: `r${nextId}`, kind, width, points });
    nextId += 1;
  };

  const streetRows = safeRows.length ? safeRows : freeRows;
  if (streetRows.length) {
    const row = streetRows[Math.floor(streetRows.length / 2)];
    const z = cellCenter(row);
    addRoad('street', 2.4, [[-22, z], [22, z]]);
  }

  if (freeCols.length) {
    const picks = [freeCols[Math.floor(freeCols.length / 3)]];
    const second = freeCols[Math.floor((2 * freeCols.length) / 3)];
    if (second !== picks[0]) picks.push(second);
    for (const col of picks) {
      const x = cellCenter(col);
      addRoad('lane', 2, [[x, -20], [x, 20]]);
    }
  }

  return roads;
}

function makeDistricts(water) {
  const waterSet = new Set(water.cells.map(([cx, cz]) => `${cx},${cz}`));
  const buckets = new Map(DISTRICT_KINDS.map((kind) => [kind, []]));
  for (let cz = 0; cz < TILE.grid; cz += 1) {
    for (let cx = 0; cx < TILE.grid; cx += 1) {
      if (waterSet.has(`${cx},${cz}`)) continue;
      const west = cx < TILE.grid / 2;
      const north = cz < TILE.grid / 2;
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
  const rng = createRng(normalizedSeed);
  const water = makeWater(rng);
  const roads = makeRoads(water);
  const districts = makeDistricts(water);
  return {
    version: 1,
    seed: normalizedSeed,
    tile: { ...TILE },
    water,
    roads,
    districts,
  };
}

export default generateCity;
