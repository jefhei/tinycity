/**
 * Seed-42 spike layout (M0-T2). Pure and deterministic: no THREE import, no
 * ambient randomness, no clock, no module-level mutable state.
 */
import { createRng } from '../core/rng.js';
import palette from '../data/palette.js';

const TILE_SIZE = 48;
const TILE_DEPTH = 5;
const GRID = 24;
const CELL = TILE_SIZE / GRID;
const HALF = TILE_SIZE / 2;
const WATER_DEPTH = 0.8;
const HOUSE_COUNT = 40;
const MAIN_STREET_HALF = 1.2;
const LANE_HALF = 1.0;
const LANE_X = [-12, 12];
const HOUSE_MARGIN = 1;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function makeWaterCells(rng) {
  const phase = rng.range(0, Math.PI * 2);
  const amplitude = rng.range(1.4, 2.4);
  const cells = [];
  for (let cz = 0; cz < GRID; cz += 1) {
    const wave = Math.sin(cz * 0.44 + phase) * amplitude;
    const jitter = rng.range(-0.35, 0.35);
    const centerCx = clamp(Math.round(11 + wave + jitter), 8, 13);
    for (let offset = 0; offset < 2; offset += 1) {
      cells.push([centerCx + offset, cz]);
    }
  }
  cells.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  return cells;
}

function makeBridge(waterCells) {
  const rows = new Set([11, 12]);
  let minX = Infinity;
  let maxX = -Infinity;
  for (const [cx, cz] of waterCells) {
    if (!rows.has(cz)) continue;
    const x0 = -HALF + cx * CELL;
    minX = Math.min(minX, x0);
    maxX = Math.max(maxX, x0 + CELL);
  }
  const width = 3;
  const xMin = minX - 0.5;
  const xMax = maxX + 0.5;
  const cz = 11;
  const cx = clamp(Math.floor(((minX + maxX) / 2 + HALF) / CELL), 0, GRID - 1);
  return {
    cx,
    cz,
    axis: 'x',
    lengthCells: Math.max(1, Math.round((maxX - minX) / CELL)),
    xMin,
    xMax,
    z: 0,
    width,
  };
}

function makeRoads(bridge) {
  return [
    {
      id: 'r0',
      kind: 'street',
      width: MAIN_STREET_HALF * 2,
      points: [[-22, 0], [bridge.xMin, 0]],
    },
    {
      id: 'r1',
      kind: 'street',
      width: MAIN_STREET_HALF * 2,
      points: [[bridge.xMax, 0], [22, 0]],
    },
    {
      id: 'r2',
      kind: 'lane',
      width: LANE_HALF * 2,
      points: [[-12, -20], [-12, -MAIN_STREET_HALF]],
    },
    {
      id: 'r3',
      kind: 'lane',
      width: LANE_HALF * 2,
      points: [[-12, MAIN_STREET_HALF], [-12, 20]],
    },
    {
      id: 'r4',
      kind: 'lane',
      width: LANE_HALF * 2,
      points: [[12, -20], [12, -MAIN_STREET_HALF]],
    },
    {
      id: 'r5',
      kind: 'lane',
      width: LANE_HALF * 2,
      points: [[12, MAIN_STREET_HALF], [12, 20]],
    },
  ];
}

function segmentRect(road) {
  const [a, b] = road.points;
  if (a[1] === b[1]) {
    return {
      x0: Math.min(a[0], b[0]),
      x1: Math.max(a[0], b[0]),
      z0: a[1] - road.width / 2,
      z1: a[1] + road.width / 2,
    };
  }
  return {
    x0: a[0] - road.width / 2,
    x1: a[0] + road.width / 2,
    z0: Math.min(a[1], b[1]),
    z1: Math.max(a[1], b[1]),
  };
}

function cellRect([cx, cz]) {
  const x0 = -HALF + cx * CELL;
  const z0 = -HALF + cz * CELL;
  return { x0, x1: x0 + CELL, z0, z1: z0 + CELL };
}

function overlaps(a, b, margin = 0) {
  return (
    a.x0 < b.x1 + margin &&
    a.x1 > b.x0 - margin &&
    a.z0 < b.z1 + margin &&
    a.z1 > b.z0 - margin
  );
}

function houseBox(house) {
  const swapped = house.rotation === 90 || house.rotation === 270;
  const halfX = (swapped ? house.depth : house.width) / 2;
  const halfZ = (swapped ? house.width : house.depth) / 2;
  return {
    x0: house.x - halfX,
    x1: house.x + halfX,
    z0: house.z - halfZ,
    z1: house.z + halfZ,
  };
}

function makeCandidates() {
  const step = 3.4;
  const candidates = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 13; i += 1) {
      const x = -20.4 + i * step;
      candidates.push({
        x,
        z: side * 3.2,
        rotation: side < 0 ? 0 : 180,
        road: 'main',
      });
    }
  }
  for (const laneX of LANE_X) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 12; i += 1) {
        const z = -18.7 + i * step;
        candidates.push({
          x: laneX + side * 3,
          z,
          rotation: side < 0 ? 90 : 270,
          road: 'lane',
        });
      }
    }
  }
  return candidates;
}

function makeHouse(rng, candidate, index) {
  const width = rng.range(2.4, 3);
  const depth = rng.range(2.1, 2.6);
  const floors = rng.int(1, 3);
  const roofHeight = rng.range(1.35, 1.9);
  const wall = rng.pick(palette.plaster);
  const roof = rng.pick(palette.roofs);
  const style = rng.int(0, 3);
  const hasChimney = rng.chance(0.85);
  const chimney = hasChimney
    ? {
        x: rng.range(-width * 0.3, width * 0.3),
        z: rng.range(-depth * 0.18, depth * 0.18),
        top: rng.range(0.45, 0.75),
        width: rng.range(0.34, 0.46),
      }
    : null;
  return {
    id: `h${index}`,
    x: candidate.x,
    z: candidate.z,
    rotation: candidate.rotation,
    width,
    depth,
    floors,
    floorHeight: 1.4,
    roof: 'gable',
    roofHeight,
    wall,
    roofColor: roof,
    style,
    chimney,
  };
}

function placeHouses(rng, waterCells, roads, bridge) {
  const obstacles = [
    ...waterCells.map((cell) => ({ rect: cellRect(cell), margin: 0.35 })),
    ...roads.map((road) => ({ rect: segmentRect(road), margin: 0.25 })),
    {
      rect: {
        x0: bridge.xMin,
        x1: bridge.xMax,
        z0: bridge.z - bridge.width / 2,
        z1: bridge.z + bridge.width / 2,
      },
      margin: 0.25,
    },
  ];
  const placed = [];
  const candidates = rng.shuffle(makeCandidates());

  const tryPlace = (candidate) => {
    if (placed.length >= HOUSE_COUNT) return true;
    const house = makeHouse(rng, candidate, placed.length);
    const box = houseBox(house);
    const limit = HALF - HOUSE_MARGIN;
    if (box.x0 < -limit || box.x1 > limit || box.z0 < -limit || box.z1 > limit) {
      return false;
    }
    if (obstacles.some(({ rect, margin }) => overlaps(box, rect, margin))) return false;
    if (placed.some((other) => overlaps(box, houseBox(other), 0.28))) return false;
    placed.push(house);
    return placed.length >= HOUSE_COUNT;
  };

  for (const candidate of candidates) {
    if (tryPlace(candidate)) break;
  }

  if (placed.length < HOUSE_COUNT) {
    const fillers = [];
    for (let z = -18.7; z <= 18.71; z += 3.4) {
      for (let x = -18.7; x <= 18.71; x += 3.4) {
        fillers.push({ x, z, rotation: rng.pick([0, 90, 180, 270]), road: 'fill' });
      }
    }
    for (const candidate of rng.shuffle(fillers)) {
      if (tryPlace(candidate)) break;
    }
  }

  return placed;
}

function makeClouds(rng) {
  const clouds = [];
  for (let i = 0; i < 18; i += 1) {
    const below = i < 6;
    const high = i >= 16;
    const angle = (i / 18) * Math.PI * 2 + rng.range(-0.22, 0.22);
    const radius = below
      ? rng.range(10, 32)
      : high
        ? rng.range(42, 60)
        : rng.range(38, 56);
    const y = below ? rng.range(-22, -14) : high ? rng.range(6, 12) : rng.range(-12, -2);
    const scale = below ? rng.range(1.6, 3) : rng.range(2, 3.6);
    const lobeCount = rng.int(3, 5);
    const lobes = [];
    for (let j = 0; j < lobeCount; j += 1) {
      lobes.push({
        x: rng.range(-1.6, 1.6) * scale,
        y: rng.range(-0.35, 0.35) * scale,
        z: rng.range(-1.1, 1.1) * scale,
        rx: rng.range(0.8, 1.5) * scale,
        ry: rng.range(0.55, 0.95) * scale,
        rz: rng.range(0.75, 1.25) * scale,
      });
    }
    clouds.push({
      id: `c${i}`,
      x: Math.cos(angle) * radius,
      y,
      z: Math.sin(angle) * radius,
      lobes,
    });
  }
  return clouds;
}

export function generateSpike(seed) {
  const normalizedSeed = seed >>> 0;
  const rng = createRng(normalizedSeed);
  const waterCells = makeWaterCells(rng);
  const bridge = makeBridge(waterCells);
  const roads = makeRoads(bridge);
  const houses = placeHouses(rng, waterCells, roads, bridge);
  const clouds = makeClouds(rng);
  return {
    version: 1,
    seed: normalizedSeed,
    tile: {
      size: TILE_SIZE,
      depth: TILE_DEPTH,
      grid: GRID,
      cell: CELL,
    },
    water: {
      kind: 'river',
      cells: waterCells,
      depth: WATER_DEPTH,
      bridge,
    },
    roads,
    houses,
    clouds,
  };
}

export default generateSpike;
