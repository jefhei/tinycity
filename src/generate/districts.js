/** Old-town/modern/park/harbour zoning over the 24x24 plan grid (PRD F6-F9). */
import { GRID, inGrid } from './tile.js';

const DISTRICT_KINDS = ['old-town', 'modern', 'park', 'harbour'];

function adjacentToWater(waterSet, cx, cz) {
  const neighbours = [
    [cx - 1, cz],
    [cx + 1, cz],
    [cx, cz - 1],
    [cx, cz + 1],
  ];
  return neighbours.some(
    ([nx, nz]) => inGrid(nx, nz) && waterSet.has(nz * GRID + nx),
  );
}

export function generateDistricts(state, water, rng) {
  const waterSet = new Set(water.cells.map(([cx, cz]) => cz * GRID + cx));
  const axis = water.bridge.axis;
  const bandHalf = 6;
  const bandCenter = axis === 'x' ? water.bridge.cz : water.bridge.cx;
  let bandLow = bandCenter - bandHalf;
  let bandHigh = bandCenter + bandHalf;
  if (bandLow < 0) {
    bandHigh -= bandLow;
    bandLow = 0;
  }
  if (bandHigh >= GRID) {
    bandLow -= bandHigh - (GRID - 1);
    bandHigh = GRID - 1;
    bandLow = Math.max(0, bandLow);
  }
  const modernHigh = rng.chance(0.5);
  const buckets = new Map(DISTRICT_KINDS.map((kind) => [kind, []]));

  for (let cz = 0; cz < GRID; cz += 1) {
    for (let cx = 0; cx < GRID; cx += 1) {
      if (waterSet.has(cz * GRID + cx)) continue;
      let kind;
      if (axis === 'x') {
        const inOldTown = cz >= bandLow && cz <= bandHigh;
        const east = cx >= GRID / 2;
        kind = inOldTown ? 'old-town' : east === modernHigh ? 'modern' : 'park';
      } else {
        const inOldTown = cx >= bandLow && cx <= bandHigh;
        const south = cz >= GRID / 2;
        kind = inOldTown ? 'old-town' : south === modernHigh ? 'modern' : 'park';
      }
      if (adjacentToWater(waterSet, cx, cz)) kind = 'harbour';
      buckets.get(kind).push([cx, cz]);
      state.cells[cz][cx].district = kind;
    }
  }

  return DISTRICT_KINDS.map((kind, index) => ({
    id: `d${index}`,
    kind,
    cells: buckets.get(kind),
  }));
}

export { DISTRICT_KINDS };
