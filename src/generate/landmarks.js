/** Clock tower, market hall, lighthouse and park fountain (PRD F8). */
import palette from '../data/palette.js';
import {
  canPlaceBuilding,
  distanceToRoads,
  footprintBox,
  frontageCandidates,
  frontagePosition,
} from './buildings.js';
import { GRID, cellCenter, inGrid } from './tile.js';

function placeClocktower(state, water, roads) {
  const plazaX = cellCenter(state.plaza.cx);
  const plazaZ = cellCenter(state.plaza.cz);
  const offRoad = [-2.1, 2.1];
  const alongRoad = [-1.2, 0, 1.2];
  const offsets = water.bridge.axis === 'x'
    ? offRoad.flatMap((dz) => alongRoad.map((dx) => [dx, dz]))
    : offRoad.flatMap((dx) => alongRoad.map((dz) => [dx, dz]));
  offsets.sort();
  for (const [ox, oz] of offsets) {
    const building = {
      kind: 'clocktower',
      x: plazaX + ox,
      z: plazaZ + oz,
      rotation: 0,
      floors: 4,
      footprint: [1.6, 1.6],
      roof: 'spire',
      palette: { wall: palette.plaster[0], roof: palette.roofs[1] },
    };
    if (canPlaceBuilding(state, roads, building, { targetDistrict: 'old-town' })) {
      state.buildings.push(building);
      return building;
    }
  }
  throw new Error('could not place clocktower');
}

function placeMarkethall(state, roads) {
  const footprint = [2.8, 2];
  const plazaX = cellCenter(state.plaza.cx);
  const plazaZ = cellCenter(state.plaza.cz);
  const candidates = frontageCandidates(state, roads, { step: 1, margin: 0.8 })
    .map((candidate) => {
      const position = frontagePosition(candidate, footprint, 0.25);
      return {
        position,
        distance: Math.hypot(position.x - plazaX, position.z - plazaZ),
      };
    })
    .sort(
      (a, b) =>
        a.distance - b.distance ||
        a.position.x - b.position.x ||
        a.position.z - b.position.z,
    );

  for (const { position } of candidates) {
    const building = {
      kind: 'markethall',
      x: position.x,
      z: position.z,
      rotation: position.rotation,
      floors: 1,
      footprint,
      roof: 'gable',
      palette: { wall: palette.plaster[0], roof: palette.roofs[0] },
    };
    if (canPlaceBuilding(state, roads, building, { targetDistrict: 'old-town' })) {
      state.buildings.push(building);
      state.marketHall = building;
      const box = footprintBox(building);
      state.reservedZones.push({
        x0: box.x0 - 1.4,
        x1: box.x1 + 1.4,
        z0: box.z0 - 1.4,
        z1: box.z1 + 1.4,
      });
      return building;
    }
  }
  throw new Error('could not place market hall');
}

function placeLighthouse(state, water, roads, rng) {
  if (water.kind !== 'bay') return null;
  const candidates = [];
  for (let cz = 1; cz < GRID - 1; cz += 1) {
    for (let cx = 1; cx < GRID - 1; cx += 1) {
      if (state.cells[cz][cx].district !== 'harbour') continue;
      const adjacent = [
        [cx - 1, cz],
        [cx + 1, cz],
        [cx, cz - 1],
        [cx, cz + 1],
      ].some(
        ([nx, nz]) => inGrid(nx, nz) && state.cells[nz][nx].water,
      );
      if (adjacent) candidates.push({ cx, cz });
    }
  }
  for (const { cx, cz } of rng.shuffle(candidates)) {
    const building = {
      kind: 'lighthouse',
      x: cellCenter(cx),
      z: cellCenter(cz),
      rotation: 0,
      floors: 2,
      footprint: [1.2, 1.2],
      roof: 'spire',
      palette: { wall: palette.snow, roof: palette.roofs[0] },
    };
    if (canPlaceBuilding(state, roads, building, { targetDistrict: 'harbour' })) {
      state.buildings.push(building);
      return building;
    }
  }
  throw new Error('could not place lighthouse');
}

function placeFountain(state, roads) {
  const cells = [];
  for (let cz = 1; cz < GRID - 1; cz += 1) {
    for (let cx = 1; cx < GRID - 1; cx += 1) {
      if (state.cells[cz][cx].district !== 'park') continue;
      const x = cellCenter(cx);
      const z = cellCenter(cz);
      if (distanceToRoads(x, z, roads) <= 3) cells.push({ cx, cz, x, z });
    }
  }
  if (!cells.length) throw new Error('could not place fountain');
  const centroidX = cells.reduce((sum, cell) => sum + cell.x, 0) / cells.length;
  const centroidZ = cells.reduce((sum, cell) => sum + cell.z, 0) / cells.length;
  cells.sort(
    (a, b) =>
      Math.hypot(a.x - centroidX, a.z - centroidZ) -
        Math.hypot(b.x - centroidX, b.z - centroidZ) ||
      a.x - b.x ||
      a.z - b.z,
  );
  for (const cell of cells) {
    const building = {
      kind: 'fountain',
      x: cell.x,
      z: cell.z,
      rotation: 0,
      floors: 1,
      footprint: [1.4, 1.4],
      roof: 'flat',
      palette: { wall: palette.kerb, roof: palette.water.surface },
    };
    if (
      canPlaceBuilding(state, roads, building, {
        targetDistrict: 'park',
        allowPark: true,
      })
    ) {
      state.buildings.push(building);
      return building;
    }
  }
  throw new Error('could not place fountain');
}

export function generateLandmarks(state, water, roads, districts, rng) {
  const placed = [];
  placed.push(placeClocktower(state, water, roads));
  placed.push(placeMarkethall(state, roads));
  const lighthouse = placeLighthouse(state, water, roads, rng);
  if (lighthouse) placed.push(lighthouse);
  placed.push(placeFountain(state, roads));
  return placed;
}
