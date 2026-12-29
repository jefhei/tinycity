/** Frontage lots, old-town houses and modern blocks for the CitySpec (PRD F6-F7). */
import palette from '../data/palette.js';
import {
  CELL,
  GRID,
  HALF,
  cellCenter,
  inGrid,
} from './tile.js';

export const OLD_TOWN_FLOOR_HEIGHT = 1.4;
export const OLD_TOWN_ROOF_HEIGHT = 1.8;
export const MODERN_FLOOR_HEIGHT = 2;

const HOUSE_TARGET = 32;
const TILE_MARGIN = 1;

export function oldTownRoofline(building) {
  return (
    building.floors * OLD_TOWN_FLOOR_HEIGHT +
    (building.roof === 'hip' ? 1.6 : OLD_TOWN_ROOF_HEIGHT)
  );
}

export function modernTop(building) {
  return building.floors * MODERN_FLOOR_HEIGHT;
}

export function footprintBox(building) {
  const [width, depth] = building.footprint;
  const swapped = building.rotation === 90 || building.rotation === 270;
  const halfX = (swapped ? depth : width) / 2;
  const halfZ = (swapped ? width : depth) / 2;
  return {
    x0: building.x - halfX,
    x1: building.x + halfX,
    z0: building.z - halfZ,
    z1: building.z + halfZ,
  };
}

export function overlapBoxes(a, b, margin = 0) {
  return (
    a.x0 < b.x1 + margin &&
    a.x1 > b.x0 - margin &&
    a.z0 < b.z1 + margin &&
    a.z1 > b.z0 - margin
  );
}

export function cellAtWorld(x, z) {
  const cx = Math.floor((x + HALF) / CELL);
  const cz = Math.floor((z + HALF) / CELL);
  return inGrid(cx, cz) ? { cx, cz } : null;
}

export function roadSegments(roads) {
  const segments = [];
  for (const road of roads) {
    for (let i = 0; i < road.points.length - 1; i += 1) {
      const [x1, z1] = road.points[i];
      const [x2, z2] = road.points[i + 1];
      if (x1 === x2 && z1 === z2) continue;
      segments.push({
        road,
        x1,
        z1,
        x2,
        z2,
        horizontal: z1 === z2,
        width: road.width,
      });
    }
  }
  return segments;
}

function pointDistanceToSegment(x, z, x1, z1, x2, z2) {
  if (z1 === z2) {
    const low = Math.min(x1, x2);
    const high = Math.max(x1, x2);
    const clamped = Math.min(high, Math.max(low, x));
    return Math.hypot(x - clamped, z - z1);
  }
  const low = Math.min(z1, z2);
  const high = Math.max(z1, z2);
  const clamped = Math.min(high, Math.max(low, z));
  return Math.hypot(x - x1, z - clamped);
}

export function distanceToRoads(x, z, roads) {
  let best = Infinity;
  for (const segment of roadSegments(roads)) {
    const distance = pointDistanceToSegment(
      x,
      z,
      segment.x1,
      segment.z1,
      segment.x2,
      segment.z2,
    );
    if (distance < best) best = distance;
  }
  return best;
}

export function pointOnRoad(x, z, roads, tolerance = 0) {
  for (const segment of roadSegments(roads)) {
    const half = segment.width / 2 + tolerance;
    if (segment.horizontal) {
      const low = Math.min(segment.x1, segment.x2);
      const high = Math.max(segment.x1, segment.x2);
      if (
        Math.abs(z - segment.z1) <= half &&
        x >= low - tolerance &&
        x <= high + tolerance
      ) {
        return true;
      }
    } else {
      const low = Math.min(segment.z1, segment.z2);
      const high = Math.max(segment.z1, segment.z2);
      if (
        Math.abs(x - segment.x1) <= half &&
        z >= low - tolerance &&
        z <= high + tolerance
      ) {
        return true;
      }
    }
  }
  return false;
}

function footprintHitsRoads(box, roads) {
  for (const segment of roadSegments(roads)) {
    const half = segment.width / 2;
    const rect = segment.horizontal
      ? {
          x0: Math.min(segment.x1, segment.x2),
          x1: Math.max(segment.x1, segment.x2),
          z0: segment.z1 - half,
          z1: segment.z1 + half,
        }
      : {
          x0: segment.x1 - half,
          x1: segment.x1 + half,
          z0: Math.min(segment.z1, segment.z2),
          z1: Math.max(segment.z1, segment.z2),
        };
    if (overlapBoxes(box, rect)) return true;
  }
  return false;
}

function overlappingCells(box) {
  const cells = [];
  const cx0 = Math.max(0, Math.floor((box.x0 + HALF) / CELL));
  const cx1 = Math.min(GRID - 1, Math.floor((box.x1 + HALF - 1e-6) / CELL));
  const cz0 = Math.max(0, Math.floor((box.z0 + HALF) / CELL));
  const cz1 = Math.min(GRID - 1, Math.floor((box.z1 + HALF - 1e-6) / CELL));
  for (let cz = cz0; cz <= cz1; cz += 1) {
    for (let cx = cx0; cx <= cx1; cx += 1) cells.push([cx, cz]);
  }
  return cells;
}

export function canPlaceBuilding(state, roads, building, options = {}) {
  const box = footprintBox(building);
  const limit = HALF - TILE_MARGIN;
  if (box.x0 < -limit || box.x1 > limit || box.z0 < -limit || box.z1 > limit) {
    return false;
  }
  const centerCell = cellAtWorld(building.x, building.z);
  if (!centerCell) return false;
  if (
    options.targetDistrict &&
    state.cells[centerCell.cz][centerCell.cx].district !== options.targetDistrict
  ) {
    return false;
  }
  for (const [cx, cz] of overlappingCells(box)) {
    const cell = state.cells[cz][cx];
    if (cell.water) return false;
    if (!options.allowPark && cell.district === 'park') return false;
  }
  if (footprintHitsRoads(box, roads)) return false;
  if (distanceToRoads(building.x, building.z, roads) > 3 + 1e-9) return false;
  for (const other of state.buildings) {
    if (overlapBoxes(box, footprintBox(other), 0.16)) return false;
  }
  for (const zone of state.reservedZones) {
    if (overlapBoxes(box, zone)) return false;
  }
  return true;
}

export function frontageCandidates(state, roads, options = {}) {
  const step = options.step ?? 3;
  const margin = options.margin ?? 1.5;
  const centerX = state.plaza ? cellCenter(state.plaza.cx) : 0;
  const centerZ = state.plaza ? cellCenter(state.plaza.cz) : 0;
  const candidates = [];

  for (const road of roads) {
    if (road.kind === 'bridge') continue;
    const points = road.points;
    const closed =
      points.length > 2 &&
      points[0][0] === points[points.length - 1][0] &&
      points[0][1] === points[points.length - 1][1];
    for (let i = 0; i < points.length - 1; i += 1) {
      const [x1, z1] = points[i];
      const [x2, z2] = points[i + 1];
      if (z1 === z2) {
        const low = Math.min(x1, x2);
        const high = Math.max(x1, x2);
        const sign = Math.sign(z1 - centerZ);
        const sides = closed ? (sign === 0 ? [] : [sign]) : [-1, 1];
        for (const side of sides) {
          for (let anchor = low + margin; anchor <= high - margin + 1e-9; anchor += step) {
            candidates.push({
              orientation: 'horizontal',
              side,
              fixed: z1,
              anchor,
              roadHalf: road.width / 2,
              rotation: side < 0 ? 0 : 180,
            });
          }
        }
      } else if (x1 === x2) {
        const low = Math.min(z1, z2);
        const high = Math.max(z1, z2);
        const sign = Math.sign(x1 - centerX);
        const sides = closed ? (sign === 0 ? [] : [sign]) : [-1, 1];
        for (const side of sides) {
          for (let anchor = low + margin; anchor <= high - margin + 1e-9; anchor += step) {
            candidates.push({
              orientation: 'vertical',
              side,
              fixed: x1,
              anchor,
              roadHalf: road.width / 2,
              rotation: side < 0 ? 90 : 270,
            });
          }
        }
      }
    }
  }
  return candidates;
}

export function frontagePosition(candidate, footprint, gap = 0.2) {
  const halfDepth = footprint[1] / 2;
  const offset = candidate.roadHalf + gap + halfDepth;
  if (candidate.orientation === 'horizontal') {
    return {
      x: candidate.anchor,
      z: candidate.fixed + candidate.side * offset,
      rotation: candidate.rotation,
    };
  }
  return {
    x: candidate.fixed + candidate.side * offset,
    z: candidate.anchor,
    rotation: candidate.rotation,
  };
}

function makeHouse(rng, candidate) {
  const kind = rng.chance(0.6) ? 'house' : 'townhouse';
  const floors = kind === 'townhouse' ? rng.int(2, 3) : rng.int(1, 3);
  const width =
    kind === 'townhouse' ? rng.range(1.8, 2.2) : rng.range(2.0, 2.5);
  const depth =
    kind === 'townhouse' ? rng.range(1.8, 2.2) : rng.range(1.8, 2.2);
  const roof = rng.chance(0.7) ? 'gable' : 'hip';
  const wall = rng.pick(palette.plaster);
  const roofColor = rng.pick(palette.roofs);
  const footprint = [width, depth];
  const position = frontagePosition(candidate, footprint, 0.25);
  return {
    kind,
    x: position.x,
    z: position.z,
    rotation: position.rotation,
    floors,
    footprint,
    roof,
    palette: { wall, roof: roofColor },
  };
}

function makeModern(rng, candidate, floors) {
  const footprint = [rng.range(3.2, 3.8), rng.range(2.6, 3.0)];
  const wall = rng.pick([palette.modern.concrete, palette.modern.steel]);
  const roofColor = rng.pick([palette.modern.glass, palette.modern.concrete]);
  const position = frontagePosition(candidate, footprint, 0.2);
  return {
    kind: 'modern',
    x: position.x,
    z: position.z,
    rotation: position.rotation,
    floors,
    footprint,
    roof: 'flat',
    palette: { wall, roof: roofColor },
  };
}

export function generateBuildings(state, water, roads, districts, rng) {
  const placed = [];
  let houseCount = 0;
  const houseCandidates = frontageCandidates(state, roads, {
    step: 2.7,
    margin: 1.3,
  });
  for (const candidate of houseCandidates) {
    if (houseCount >= HOUSE_TARGET) break;
    const building = makeHouse(rng, candidate);
    if (canPlaceBuilding(state, roads, building, { targetDistrict: 'old-town' })) {
      state.buildings.push(building);
      placed.push(building);
      houseCount += 1;
    }
  }

  let modernCount = 0;
  const modernTarget = rng.int(2, 4);
  const modernCandidates = frontageCandidates(state, roads, {
    step: 4.1,
    margin: 2,
  });
  for (const candidate of modernCandidates) {
    if (modernCount >= modernTarget) break;
    const building = makeModern(rng, candidate, rng.int(9, 10));
    if (canPlaceBuilding(state, roads, building, { targetDistrict: 'modern' })) {
      state.buildings.push(building);
      placed.push(building);
      modernCount += 1;
    }
  }

  if (houseCount < 25) {
    throw new Error(`only ${houseCount} old-town houses could be placed`);
  }
  if (modernCount < 2) {
    throw new Error(`only ${modernCount} modern blocks could be placed`);
  }
  return placed;
}
