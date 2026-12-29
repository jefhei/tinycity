/** Water feature carving and narrowest-point bridge detection (PRD F4, §7.1). */
import {
  GRID,
  cellCenter,
  cellEdge,
  inGrid,
  setWater,
} from './tile.js';

const WATER_KINDS = ['canal', 'river', 'bay'];

function sortCells(cells) {
  cells.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  return cells;
}

function makeWaterShape(rng) {
  const kind = rng.pick(WATER_KINDS);
  const vertical = rng.chance(0.5);
  let width;
  let depth;
  if (kind === 'river') {
    width = 3;
    depth = GRID;
  } else if (kind === 'bay') {
    width = rng.int(4, 5);
    depth = rng.int(6, 8);
  } else {
    width = 2;
    depth = rng.int(10, 14);
  }
  const start = rng.int(2, GRID - width - 2);
  const cells = [];
  if (vertical) {
    const fromNorth = rng.chance(0.5);
    for (let d = 0; d < depth; d += 1) {
      const cz = fromNorth ? d : GRID - 1 - d;
      for (let w = 0; w < width; w += 1) cells.push([start + w, cz]);
    }
  } else {
    const fromWest = rng.chance(0.5);
    for (let d = 0; d < depth; d += 1) {
      const cx = fromWest ? d : GRID - 1 - d;
      for (let w = 0; w < width; w += 1) cells.push([cx, start + w]);
    }
  }
  return { kind, cells: sortCells(cells) };
}

/**
 * Finds the narrowest contiguous water run that has land on both sides in
 * both axes. Ties are resolved at the middle of the feature.
 */
export function findNarrowestBridge(cells) {
  const water = new Set(cells.map(([cx, cz]) => cz * GRID + cx));
  const hasWater = (cx, cz) => inGrid(cx, cz) && water.has(cz * GRID + cx);
  const candidates = [];

  for (let cz = 0; cz < GRID; cz += 1) {
    let cx = 0;
    while (cx < GRID) {
      if (!hasWater(cx, cz)) {
        cx += 1;
        continue;
      }
      const start = cx;
      while (cx < GRID && hasWater(cx, cz)) cx += 1;
      const lengthCells = cx - start;
      if (start > 0 && cx < GRID && !hasWater(start - 1, cz) && !hasWater(cx, cz)) {
        candidates.push({ axis: 'x', cx: start, cz, lengthCells });
      }
    }
  }

  for (let cx = 0; cx < GRID; cx += 1) {
    let cz = 0;
    while (cz < GRID) {
      if (!hasWater(cx, cz)) {
        cz += 1;
        continue;
      }
      const start = cz;
      while (cz < GRID && hasWater(cx, cz)) cz += 1;
      const lengthCells = cz - start;
      if (start > 0 && cz < GRID && !hasWater(cx, start - 1) && !hasWater(cx, cz)) {
        candidates.push({ axis: 'z', cx, cz: start, lengthCells });
      }
    }
  }

  if (!candidates.length) return null;
  const minLength = Math.min(...candidates.map((candidate) => candidate.lengthCells));
  const shortest = candidates.filter((candidate) => candidate.lengthCells === minLength);
  const fixed = shortest
    .map((candidate) => (candidate.axis === 'x' ? candidate.cz : candidate.cx))
    .sort((a, b) => a - b);
  const target =
    fixed.length % 2 === 1
      ? fixed[Math.floor(fixed.length / 2)]
      : (fixed[fixed.length / 2 - 1] + fixed[fixed.length / 2]) / 2;
  shortest.sort((a, b) => {
    const fa = a.axis === 'x' ? a.cz : a.cx;
    const fb = b.axis === 'x' ? b.cz : b.cx;
    return Math.abs(fa - target) - Math.abs(fb - target) || fa - fb;
  });
  return shortest[0];
}

export function generateWater(state, rng) {
  const shape = makeWaterShape(rng);
  const bridge = findNarrowestBridge(shape.cells);
  if (!bridge) throw new Error('water feature has no crossable bridge point');
  setWater(state, shape.cells);
  state.bridge = bridge;
  return {
    kind: shape.kind,
    cells: shape.cells,
    bridge,
  };
}

export function bridgeRoadPoints(bridge) {
  if (bridge.axis === 'x') {
    const z = cellCenter(bridge.cz);
    return [
      [cellEdge(bridge.cx), z],
      [cellEdge(bridge.cx + bridge.lengthCells), z],
    ];
  }
  const x = cellCenter(bridge.cx);
  return [
    [x, cellEdge(bridge.cz)],
    [x, cellEdge(bridge.cz + bridge.lengthCells)],
  ];
}
