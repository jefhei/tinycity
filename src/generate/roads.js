/** Plaza ring, main street, lanes and the single bridge road (PRD F5). */
import {
  CELL,
  GRID,
  HALF,
  cellCenter,
  inGrid,
} from './tile.js';
import { bridgeRoadPoints } from './water.js';

const PLAZA_RADIUS = 2;
const MAIN_WIDTH = 2.4;
const LANE_WIDTH = 2;
const RING_WIDTH = 2;

function hasWaterCell(waterSet, cx, cz) {
  return inGrid(cx, cz) && waterSet.has(cz * GRID + cx);
}

function columnHasWater(waterSet, cx) {
  for (let cz = 0; cz < GRID; cz += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (hasWaterCell(waterSet, cx + dx, cz)) return true;
    }
  }
  return false;
}

function rowHasWater(waterSet, cz) {
  for (let cx = 0; cx < GRID; cx += 1) {
    for (let dz = -1; dz <= 1; dz += 1) {
      if (hasWaterCell(waterSet, cx, cz + dz)) return true;
    }
  }
  return false;
}

function squareIsFree(waterSet, cx, cz, radius) {
  if (cx - radius < 0 || cx + radius >= GRID) return false;
  if (cz - radius < 0 || cz + radius >= GRID) return false;
  for (let zz = cz - radius; zz <= cz + radius; zz += 1) {
    for (let xx = cx - radius; xx <= cx + radius; xx += 1) {
      if (hasWaterCell(waterSet, xx, zz)) return false;
    }
  }
  return true;
}

function findPlazaCenter(waterSet, bridge) {
  const radius = PLAZA_RADIUS;
  const min = radius + 1;
  const max = GRID - radius - 2;
  const candidates = [];
  if (bridge.axis === 'x') {
    const cz = bridge.cz;
    for (let cx = min; cx <= max; cx += 1) {
      if (squareIsFree(waterSet, cx, cz, radius)) candidates.push({ cx, cz });
    }
  } else {
    const cx = bridge.cx;
    for (let cz = min; cz <= max; cz += 1) {
      if (squareIsFree(waterSet, cx, cz, radius)) candidates.push({ cx, cz });
    }
  }
  if (!candidates.length) return null;
  const middle = (GRID - 1) / 2;
  candidates.sort((a, b) => {
    const da = bridge.axis === 'x' ? Math.abs(a.cx - middle) : Math.abs(a.cz - middle);
    const db = bridge.axis === 'x' ? Math.abs(b.cx - middle) : Math.abs(b.cz - middle);
    const va = bridge.axis === 'x' ? a.cx : a.cz;
    const vb = bridge.axis === 'x' ? b.cx : b.cz;
    return da - db || va - vb;
  });
  return candidates[0];
}

function pickTwo(values) {
  if (values.length === 1) return [values[0]];
  const half = GRID / 2;
  const lower = values.filter((value) => value < half);
  const upper = values.filter((value) => value >= half);
  if (lower.length && upper.length) {
    return [
      lower[Math.floor(lower.length / 2)],
      upper[Math.floor(upper.length / 2)],
    ];
  }
  const first = values[Math.floor(values.length / 4)];
  let second = values[Math.floor((3 * values.length) / 4)];
  if (second === first) second = values[values.length - 1];
  return [first, second];
}

function makePlazaRing(plaza) {
  const radius = PLAZA_RADIUS;
  const x0 = cellCenter(plaza.cx - radius);
  const x1 = cellCenter(plaza.cx + radius);
  const z0 = cellCenter(plaza.cz - radius);
  const z1 = cellCenter(plaza.cz + radius);
  return {
    x0,
    x1,
    z0,
    z1,
    points: [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
      [x0, z0],
    ],
  };
}

function markSegmentCells(state, x1, z1, x2, z2) {
  if (z1 === z2) {
    const cz = Math.round((z1 + HALF) / CELL - 0.5);
    if (!inGrid(0, cz)) return;
    const low = Math.min(x1, x2);
    const high = Math.max(x1, x2);
    for (let cx = 0; cx < GRID; cx += 1) {
      const x = cellCenter(cx);
      if (x >= low - 1e-9 && x <= high + 1e-9) state.cells[cz][cx].road = true;
    }
    return;
  }
  const cx = Math.round((x1 + HALF) / CELL - 0.5);
  if (!inGrid(cx, 0)) return;
  const low = Math.min(z1, z2);
  const high = Math.max(z1, z2);
  for (let cz = 0; cz < GRID; cz += 1) {
    const z = cellCenter(cz);
    if (z >= low - 1e-9 && z <= high + 1e-9) state.cells[cz][cx].road = true;
  }
}

function markRoadCells(state, roads) {
  for (const road of roads) {
    for (let i = 0; i < road.points.length - 1; i += 1) {
      const [x1, z1] = road.points[i];
      const [x2, z2] = road.points[i + 1];
      markSegmentCells(state, x1, z1, x2, z2);
    }
  }
}

export function generateRoads(state, water) {
  const waterSet = new Set(water.cells.map(([cx, cz]) => cz * GRID + cx));
  const plaza = findPlazaCenter(waterSet, water.bridge);
  if (!plaza) throw new Error('no water-free plaza location found');
  const ring = makePlazaRing(plaza);
  const roads = [];
  const add = (kind, width, points) => {
    roads.push({ id: `r${roads.length}`, kind, width, points });
  };

  if (water.bridge.axis === 'x') {
    const z = cellCenter(water.bridge.cz);
    const xStart = bridgeRoadPoints(water.bridge)[0][0];
    const xEnd = bridgeRoadPoints(water.bridge)[1][0];
    add('street', MAIN_WIDTH, [
      [-22, z],
      [xStart, z],
    ]);
    add('street', MAIN_WIDTH, [
      [xEnd, z],
      [22, z],
    ]);
    add('bridge', MAIN_WIDTH, bridgeRoadPoints(water.bridge));
    add('street', RING_WIDTH, ring.points);

    const freeColumns = [];
    for (let cx = 1; cx <= GRID - 2; cx += 1) {
      if (!columnHasWater(waterSet, cx)) freeColumns.push(cx);
    }
    for (const cx of pickTwo(freeColumns)) {
      const x = cellCenter(cx);
      add('lane', LANE_WIDTH, [
        [x, -20],
        [x, 20],
      ]);
    }
  } else {
    const x = cellCenter(water.bridge.cx);
    const zStart = bridgeRoadPoints(water.bridge)[0][1];
    const zEnd = bridgeRoadPoints(water.bridge)[1][1];
    add('street', MAIN_WIDTH, [
      [x, -22],
      [x, zStart],
    ]);
    add('street', MAIN_WIDTH, [
      [x, zEnd],
      [x, 22],
    ]);
    add('bridge', MAIN_WIDTH, bridgeRoadPoints(water.bridge));
    add('street', RING_WIDTH, ring.points);

    const freeRows = [];
    for (let cz = 1; cz <= GRID - 2; cz += 1) {
      if (!rowHasWater(waterSet, cz)) freeRows.push(cz);
    }
    for (const cz of pickTwo(freeRows)) {
      const z = cellCenter(cz);
      add('lane', LANE_WIDTH, [
        [-20, z],
        [20, z],
      ]);
    }
  }

  state.roads = roads;
  state.plaza = { cx: plaza.cx, cz: plaza.cz, radiusCells: PLAZA_RADIUS };
  markRoadCells(state, roads);
  return roads;
}
