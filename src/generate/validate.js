/** Generation invariant validator for the full §7.1 CitySpec. */
import palette from '../data/palette.js';
import {
  cellAtWorld,
  distanceToRoads,
  footprintBox,
  modernTop,
  oldTownRoofline,
  overlapBoxes,
  pointOnRoad,
} from './buildings.js';
import { bridgeRoadPoints, findNarrowestBridge } from './water.js';
import { CELL, GRID, HALF, cellCenter, inGrid } from './tile.js';

const WATER_KINDS = ['canal', 'river', 'bay'];
const DISTRICT_KINDS = ['old-town', 'modern', 'park', 'harbour'];
const ROAD_KINDS = ['street', 'lane', 'bridge'];
const BUILDING_KINDS = [
  'house',
  'townhouse',
  'modern',
  'clocktower',
  'markethall',
  'lighthouse',
  'fountain',
];
const ROOF_KINDS = ['gable', 'hip', 'flat', 'spire'];
const PROP_KINDS = [
  'tree',
  'conifer',
  'lamp',
  'bench',
  'stall',
  'crate',
  'bollard',
  'car',
  'boat',
];
const VEHICLE_KINDS = ['car', 'boat'];

function collectPaletteColors() {
  const colors = new Set();
  const walk = (value) => {
    if (typeof value === 'string') colors.add(value);
    else if (value && typeof value === 'object') {
      for (const child of Object.values(value)) walk(child);
    }
  };
  walk(palette);
  return colors;
}

function segmentsOf(road) {
  const segments = [];
  for (let i = 0; i < road.points.length - 1; i += 1) {
    const [x1, z1] = road.points[i];
    const [x2, z2] = road.points[i + 1];
    segments.push({ x1, z1, x2, z2 });
  }
  return segments;
}

function isHorizontal(segment) {
  return segment.z1 === segment.z2;
}

function isVertical(segment) {
  return segment.x1 === segment.x2;
}

function segmentsIntersect(a, b) {
  const aHorizontal = isHorizontal(a);
  const bHorizontal = isHorizontal(b);
  if (aHorizontal && bHorizontal) {
    if (a.z1 !== b.z1) return false;
    const [a0, a1] = [Math.min(a.x1, a.x2), Math.max(a.x1, a.x2)];
    const [b0, b1] = [Math.min(b.x1, b.x2), Math.max(b.x1, b.x2)];
    return a0 <= b1 && b0 <= a1;
  }
  if (!aHorizontal && !bHorizontal) {
    if (a.x1 !== b.x1) return false;
    const [a0, a1] = [Math.min(a.z1, a.z2), Math.max(a.z1, a.z2)];
    const [b0, b1] = [Math.min(b.z1, b.z2), Math.max(b.z1, b.z2)];
    return a0 <= b1 && b0 <= a1;
  }
  const horizontal = aHorizontal ? a : b;
  const vertical = aHorizontal ? b : a;
  const hx0 = Math.min(horizontal.x1, horizontal.x2);
  const hx1 = Math.max(horizontal.x1, horizontal.x2);
  const vz0 = Math.min(vertical.z1, vertical.z2);
  const vz1 = Math.max(vertical.z1, vertical.z2);
  return (
    hx0 <= vertical.x1 &&
    vertical.x1 <= hx1 &&
    vz0 <= horizontal.z1 &&
    horizontal.z1 <= vz1
  );
}

function roadsAreConnected(roads) {
  if (roads.length < 2) return true;
  const segments = roads.map(segmentsOf);
  const adjacency = roads.map(() => []);
  for (let i = 0; i < roads.length; i += 1) {
    for (let j = i + 1; j < roads.length; j += 1) {
      if (segments[i].some((a) => segments[j].some((b) => segmentsIntersect(a, b)))) {
        adjacency[i].push(j);
        adjacency[j].push(i);
      }
    }
  }
  const seen = new Set([0]);
  const stack = [0];
  while (stack.length) {
    const current = stack.pop();
    for (const next of adjacency[current]) {
      if (!seen.has(next)) {
        seen.add(next);
        stack.push(next);
      }
    }
  }
  return seen.size === roads.length;
}

function footprintHitsRoad(box, roads) {
  for (const road of roads) {
    for (const segment of segmentsOf(road)) {
      const half = road.width / 2;
      const rect = isHorizontal(segment)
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
  }
  return false;
}

function segmentCrossesWater(segment, waterCells) {
  for (const [cx, cz] of waterCells) {
    const x0 = -HALF + cx * CELL;
    const z0 = -HALF + cz * CELL;
    const x1 = x0 + CELL;
    const z1 = z0 + CELL;
    if (isHorizontal(segment)) {
      if (segment.z1 <= z0 || segment.z1 >= z1) continue;
      const a = Math.min(segment.x1, segment.x2);
      const b = Math.max(segment.x1, segment.x2);
      if (Math.max(a, x0) < Math.min(b, x1)) return true;
    } else if (isVertical(segment)) {
      if (segment.x1 <= x0 || segment.x1 >= x1) continue;
      const a = Math.min(segment.z1, segment.z2);
      const b = Math.max(segment.z1, segment.z2);
      if (Math.max(a, z0) < Math.min(b, z1)) return true;
    }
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

function pointInWater(x, z, waterSet) {
  const cell = cellAtWorld(x, z);
  return Boolean(cell && waterSet.has(cell.cz * GRID + cell.cx));
}

function pointInAnyBox(x, z, boxes) {
  return boxes.some(
    (box) => x > box.x0 && x < box.x1 && z > box.z0 && z < box.z1,
  );
}

function pointDistanceToBox(x, z, box) {
  const dx = Math.max(box.x0 - x, 0, x - box.x1);
  const dz = Math.max(box.z0 - z, 0, z - box.z1);
  return Math.hypot(dx, dz);
}

function sortedByRowMajor(cells) {
  let previous = -1;
  for (const cell of cells) {
    if (!Array.isArray(cell) || cell.length !== 2) return false;
    const [cx, cz] = cell;
    if (!inGrid(cx, cz)) return false;
    const key = cz * GRID + cx;
    if (key < previous) return false;
    previous = key;
  }
  return true;
}

function idsAreSorted(items) {
  const ids = items.map((item) => item && item.id);
  return ids.every((id) => typeof id === 'string') &&
    ids.every((id, index) => index === 0 || ids[index - 1] < id);
}

function validateBuildings(spec, roads, water, waterSet, districtCell, paletteColors, fail) {
  if (!Array.isArray(spec.buildings)) {
    fail('buildings must be an array');
    return;
  }
  if (!idsAreSorted(spec.buildings)) fail('buildings must be sorted by unique id');
  const ids = new Set();
  const boxes = [];
  const counts = {};
  let tallestRoofline = 0;
  const expectedDistrict = {
    house: 'old-town',
    townhouse: 'old-town',
    modern: 'modern',
    clocktower: 'old-town',
    markethall: 'old-town',
    lighthouse: 'harbour',
    fountain: 'park',
  };

  for (const building of spec.buildings) {
    if (!building || typeof building !== 'object') {
      fail('building entries must be objects');
      continue;
    }
    if (typeof building.id !== 'string' || !/^b\d+$/.test(building.id)) {
      fail(`invalid building id: ${building.id}`);
    } else if (ids.has(building.id)) {
      fail(`duplicate building id: ${building.id}`);
    } else {
      ids.add(building.id);
    }
    if (!BUILDING_KINDS.includes(building.kind)) {
      fail(`invalid building kind: ${building.kind}`);
      continue;
    }
    counts[building.kind] = (counts[building.kind] || 0) + 1;
    if (!Number.isFinite(building.x) || !Number.isFinite(building.z)) {
      fail(`building ${building.id} has invalid position`);
      continue;
    }
    if (![0, 90, 180, 270].includes(building.rotation)) {
      fail(`building ${building.id} has invalid rotation`);
    }
    if (!Number.isInteger(building.floors) || building.floors < 0) {
      fail(`building ${building.id} has invalid floors`);
    }
    if (
      !Array.isArray(building.footprint) ||
      building.footprint.length !== 2 ||
      !(building.footprint[0] > 0) ||
      !(building.footprint[1] > 0)
    ) {
      fail(`building ${building.id} has invalid footprint`);
      continue;
    }
    if (!ROOF_KINDS.includes(building.roof)) {
      fail(`building ${building.id} has invalid roof`);
    }
    if (
      !building.palette ||
      !paletteColors.has(building.palette.wall) ||
      !paletteColors.has(building.palette.roof)
    ) {
      fail(`building ${building.id} uses non-palette colours`);
    }
    if (building.kind === 'modern' && (building.floors < 4 || building.floors > 10)) {
      fail(`modern ${building.id} floors must be 4..10`);
    }
    if (
      (building.kind === 'house' || building.kind === 'townhouse') &&
      (building.floors < 1 || building.floors > 3)
    ) {
      fail(`${building.kind} ${building.id} floors must be 1..3`);
    }
    if (
      (building.kind === 'house' || building.kind === 'townhouse') &&
      !['gable', 'hip'].includes(building.roof)
    ) {
      fail(`${building.kind} ${building.id} must use a gable or hip roof`);
    }
    if (building.kind === 'house' || building.kind === 'townhouse') {
      tallestRoofline = Math.max(tallestRoofline, oldTownRoofline(building));
    }

    const box = footprintBox(building);
    if (
      box.x0 < -HALF + 1 ||
      box.x1 > HALF - 1 ||
      box.z0 < -HALF + 1 ||
      box.z1 > HALF - 1
    ) {
      fail(`building ${building.id} breaches the 1-unit tile margin`);
    }
    for (const other of boxes) {
      if (overlapBoxes(box, other)) {
        fail(`building ${building.id} overlaps another building footprint`);
        break;
      }
    }
    boxes.push(box);
    if (footprintHitsRoad(box, roads)) {
      fail(`building ${building.id} overlaps a road`);
    }
    if (distanceToRoads(building.x, building.z, roads) > 3 + 1e-9) {
      fail(`building ${building.id} has no road frontage`);
    }
    const center = cellAtWorld(building.x, building.z);
    if (!center || districtCell.get(center.cz * GRID + center.cx) !== expectedDistrict[building.kind]) {
      fail(`building ${building.id} is in the wrong district`);
    }
    for (const [cx, cz] of overlappingCells(box)) {
      if (waterSet.has(cz * GRID + cx)) {
        fail(`building ${building.id} overlaps water`);
      }
      if (
        building.kind !== 'fountain' &&
        districtCell.get(cz * GRID + cx) === 'park'
      ) {
        fail(`building ${building.id} overlaps park cells`);
      }
    }
  }

  const oldHouses = spec.buildings.filter(
    (building) =>
      building &&
      (building.kind === 'house' || building.kind === 'townhouse'),
  );
  if (oldHouses.length < 25) fail('fewer than 25 houses/townhouses');
  if (!counts.modern || counts.modern < 2 || counts.modern > 5) {
    fail('modern buildings must number 2..5');
  }
  if ((counts.clocktower || 0) !== 1) fail('exactly one clocktower required');
  if ((counts.markethall || 0) < 1) fail('at least one markethall required');
  if ((counts.fountain || 0) !== 1) fail('exactly one fountain required');
  const expectedLighthouses = water && water.kind === 'bay' ? 1 : 0;
  if ((counts.lighthouse || 0) !== expectedLighthouses) {
    fail('lighthouse must exist iff water.kind is bay');
  }
  for (const building of spec.buildings) {
    if (!building || building.kind !== 'modern') continue;
    if (modernTop(building) < 2 * tallestRoofline) {
      fail(`modern ${building.id} is shorter than 2x the tallest old-town roofline`);
    }
  }
}

function validateProps(spec, roads, waterSet, districtCell, buildingBoxes, paletteColors, fail) {
  if (!Array.isArray(spec.props)) {
    fail('props must be an array');
    return;
  }
  if (!idsAreSorted(spec.props)) fail('props must be sorted by unique id');
  const ids = new Set();
  const counts = {};
  let parkTrees = 0;
  const marketBoxes = [];

  const buildingList = Array.isArray(spec.buildings) ? spec.buildings : [];
  for (const building of buildingList) {
    if (building && building.kind === 'markethall') {
      marketBoxes.push(footprintBox(building));
    }
  }

  for (const prop of spec.props) {
    if (!prop || typeof prop !== 'object') {
      fail('prop entries must be objects');
      continue;
    }
    if (typeof prop.id !== 'string' || !/^p\d+$/.test(prop.id)) {
      fail(`invalid prop id: ${prop.id}`);
    } else if (ids.has(prop.id)) {
      fail(`duplicate prop id: ${prop.id}`);
    } else {
      ids.add(prop.id);
    }
    if (!PROP_KINDS.includes(prop.kind)) {
      fail(`invalid prop kind: ${prop.kind}`);
      continue;
    }
    counts[prop.kind] = (counts[prop.kind] || 0) + 1;
    if (!Number.isFinite(prop.x) || !Number.isFinite(prop.z)) {
      fail(`prop ${prop.id} has invalid position`);
      continue;
    }
    if (![0, 90, 180, 270].includes(prop.rotation)) {
      fail(`prop ${prop.id} has invalid rotation`);
    }
    if (!Number.isInteger(prop.variant) || prop.variant < 0) {
      fail(`prop ${prop.id} has invalid variant`);
    }
    if (
      Math.abs(prop.x) > HALF - 1 ||
      Math.abs(prop.z) > HALF - 1
    ) {
      fail(`prop ${prop.id} breaches the 1-unit tile margin`);
    }
    const onWater = pointInWater(prop.x, prop.z, waterSet);
    const cell = cellAtWorld(prop.x, prop.z);
    const district = cell ? districtCell.get(cell.cz * GRID + cell.cx) : null;
    if (prop.kind === 'boat') {
      if (!onWater) fail(`boat ${prop.id} is not on water`);
      continue;
    }
    if (prop.kind === 'car') {
      if (!pointOnRoad(prop.x, prop.z, roads, 0)) {
        fail(`car ${prop.id} is not on a road`);
      }
      continue;
    }
    if (onWater) fail(`${prop.kind} ${prop.id} is on water`);
    if (pointOnRoad(prop.x, prop.z, roads, 0.01)) {
      fail(`${prop.kind} ${prop.id} is on a road`);
    }
    if (pointInAnyBox(prop.x, prop.z, buildingBoxes)) {
      fail(`${prop.kind} ${prop.id} is inside a building`);
    }
    if (district === 'park' && !['tree', 'conifer', 'bench'].includes(prop.kind)) {
      fail(`${prop.kind} ${prop.id} is in the park`);
    }
    if (
      (prop.kind === 'tree' || prop.kind === 'conifer') &&
      district === 'park'
    ) {
      parkTrees += 1;
    }
  }

  if ((counts.boat || 0) < 3) fail('at least three boat props required');
  if ((counts.tree || 0) + (counts.conifer || 0) < 30) {
    fail('at least thirty trees/conifers required');
  }
  if (parkTrees < 6) fail('at least six park trees required');
  if ((counts.lamp || 0) < 20) fail('at least twenty lamps required');
  if ((counts.stall || 0) < 4) fail('at least four market stalls required');
  const stallsAtMarket = (spec.props || []).filter(
    (prop) =>
      prop &&
      prop.kind === 'stall' &&
      marketBoxes.some((box) => pointDistanceToBox(prop.x, prop.z, box) <= 3),
  );
  if (stallsAtMarket.length < 4) {
    fail('at least four stalls must sit at the market hall');
  }
  if (paletteColors.size === 0) fail('palette is empty');
}

function validateTraffic(spec, roads, waterSet, paletteColors, fail) {
  const traffic = spec.traffic;
  if (!traffic || !Array.isArray(traffic.routes)) {
    fail('traffic.routes must be an array');
    return;
  }
  if (traffic.routes.length < 3) fail('at least three traffic routes required');
  const routeIds = new Set();
  const vehicleIds = new Set();
  let loopWithSixWaypoints = 0;
  for (const route of traffic.routes) {
    if (!route || typeof route !== 'object') {
      fail('traffic route entries must be objects');
      continue;
    }
    if (typeof route.id !== 'string' || !route.id) {
      fail('traffic route id must be a string');
    } else if (routeIds.has(route.id)) {
      fail(`duplicate traffic route id: ${route.id}`);
    } else {
      routeIds.add(route.id);
    }
    if (!Array.isArray(route.points)) {
      fail(`traffic route ${route.id} points must be an array`);
    } else {
      if (route.points.length < 2) fail(`traffic route ${route.id} needs waypoints`);
      for (const point of route.points) {
        if (
          !Array.isArray(point) ||
          point.length !== 2 ||
          !Number.isFinite(point[0]) ||
          !Number.isFinite(point[1])
        ) {
          fail(`traffic route ${route.id} has an invalid waypoint`);
        } else if (Math.abs(point[0]) > HALF || Math.abs(point[1]) > HALF) {
          fail(`traffic route ${route.id} leaves the tile`);
        }
      }
    }
    if (typeof route.loop !== 'boolean') fail(`traffic route ${route.id} loop must be boolean`);
    if (route.loop === true && Array.isArray(route.points) && route.points.length >= 6) {
      loopWithSixWaypoints += 1;
    }
    if (!Array.isArray(route.vehicles) || route.vehicles.length < 1) {
      fail(`traffic route ${route.id} needs vehicles`);
      continue;
    }
    const kinds = new Set();
    for (const vehicle of route.vehicles) {
      if (!vehicle || typeof vehicle !== 'object') {
        fail(`traffic route ${route.id} has an invalid vehicle`);
        continue;
      }
      if (typeof vehicle.id !== 'string' || !vehicle.id) {
        fail('vehicle id must be a string');
      } else if (vehicleIds.has(vehicle.id)) {
        fail(`duplicate vehicle id: ${vehicle.id}`);
      } else {
        vehicleIds.add(vehicle.id);
      }
      if (!VEHICLE_KINDS.includes(vehicle.kind)) {
        fail(`invalid vehicle kind: ${vehicle.kind}`);
      } else {
        kinds.add(vehicle.kind);
      }
      if (!(vehicle.offset >= 0 && vehicle.offset < 1)) {
        fail(`vehicle ${vehicle.id} offset must be in [0, 1)`);
      }
      if (!(vehicle.speed > 0)) fail(`vehicle ${vehicle.id} speed must be positive`);
      if (!paletteColors.has(vehicle.color)) {
        fail(`vehicle ${vehicle.id} colour is not in the palette`);
      }
    }
    if (kinds.size === 1 && Array.isArray(route.points)) {
      const [kind] = kinds;
      for (const point of route.points) {
        if (
          !Array.isArray(point) ||
          point.length !== 2 ||
          !Number.isFinite(point[0]) ||
          !Number.isFinite(point[1])
        ) {
          break;
        }
        const [x, z] = point;
        if (kind === 'boat') {
          if (!pointInWater(x, z, waterSet)) {
            fail(`boat route ${route.id} leaves water`);
            break;
          }
        } else if (!pointOnRoad(x, z, roads, 0.1)) {
          fail(`car route ${route.id} leaves the road`);
          break;
        }
      }
    }
  }
  if (loopWithSixWaypoints < 1) {
    fail('at least one traffic route must be a loop with 6+ waypoints');
  }
}

export function validateCitySpec(spec) {
  const findings = [];
  const fail = (message) => findings.push(message);
  const done = () => ({ ok: findings.length === 0, findings });

  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
    fail('CitySpec must be an object');
    return done();
  }
  if (spec.version !== 1) fail('version must be 1');
  if (!Number.isInteger(spec.seed) || spec.seed < 0 || spec.seed > 0xffffffff) {
    fail('seed must be a uint32');
  }
  const tile = spec.tile;
  if (
    !tile ||
    tile.size !== 48 ||
    tile.depth !== 5 ||
    tile.grid !== 24 ||
    tile.cell !== 2
  ) {
    fail('tile must be { size: 48, depth: 5, grid: 24, cell: 2 }');
  }
  const paletteColors = collectPaletteColors();

  const water = spec.water;
  if (!water || typeof water !== 'object') {
    fail('water is required');
    return done();
  }
  if (!WATER_KINDS.includes(water.kind)) fail(`invalid water.kind: ${water.kind}`);
  if (!Array.isArray(water.cells)) {
    fail('water.cells must be an array');
    return done();
  }
  const waterSet = new Set();
  let waterCellsValid = true;
  for (const cell of water.cells) {
    if (!Array.isArray(cell) || cell.length !== 2 || !inGrid(cell[0], cell[1])) {
      fail(`invalid water cell: ${JSON.stringify(cell)}`);
      waterCellsValid = false;
      continue;
    }
    const key = cell[1] * GRID + cell[0];
    if (waterSet.has(key)) fail(`duplicate water cell: [${cell[0]}, ${cell[1]}]`);
    waterSet.add(key);
  }
  if (water.cells.length < 8) fail('water.cells must contain at least 8 cells');
  if (!sortedByRowMajor(water.cells)) fail('water.cells must be sorted');
  if (
    waterCellsValid &&
    !water.cells.some(([cx, cz]) => cx === 0 || cx === GRID - 1 || cz === 0 || cz === GRID - 1)
  ) {
    fail('water must touch a tile edge');
  }
  const bridge = water.bridge;
  if (!bridge || typeof bridge !== 'object') {
    fail('water.bridge is required');
  } else {
    if (!['x', 'z'].includes(bridge.axis)) fail('water.bridge.axis must be x or z');
    if (!Number.isInteger(bridge.cx) || !Number.isInteger(bridge.cz) || !inGrid(bridge.cx, bridge.cz)) {
      fail('water.bridge cell is invalid');
    }
    if (!Number.isInteger(bridge.lengthCells) || bridge.lengthCells < 1) {
      fail('water.bridge.lengthCells must be a positive integer');
    } else if (
      waterCellsValid &&
      (bridge.axis === 'x' || bridge.axis === 'z')
    ) {
      for (let i = 0; i < bridge.lengthCells; i += 1) {
        const cx = bridge.axis === 'x' ? bridge.cx + i : bridge.cx;
        const cz = bridge.axis === 'x' ? bridge.cz : bridge.cz + i;
        if (!inGrid(cx, cz) || !waterSet.has(cz * GRID + cx)) {
          fail('water.bridge must cross water cells');
          break;
        }
      }
      const narrowest = findNarrowestBridge(water.cells);
      if (
        !narrowest ||
        narrowest.axis !== bridge.axis ||
        narrowest.cx !== bridge.cx ||
        narrowest.cz !== bridge.cz ||
        narrowest.lengthCells !== bridge.lengthCells
      ) {
        fail('water.bridge must sit at the narrowest water crossing');
      }
    }
  }

  const districtCell = new Map();
  const districtKinds = new Set();
  const districts = Array.isArray(spec.districts) ? spec.districts : [];
  if (!Array.isArray(spec.districts)) fail('districts must be an array');
  for (const district of districts) {
    if (!district || typeof district !== 'object') {
      fail('district entries must be objects');
      continue;
    }
    if (typeof district.id !== 'string' || !/^d\d+$/.test(district.id)) {
      fail(`invalid district id: ${district.id}`);
    }
    if (!DISTRICT_KINDS.includes(district.kind)) {
      fail(`invalid district kind: ${district.kind}`);
      continue;
    }
    districtKinds.add(district.kind);
    if (!Array.isArray(district.cells)) {
      fail(`district ${district.id} cells must be an array`);
      continue;
    }
    if (!sortedByRowMajor(district.cells)) {
      fail(`district ${district.id} cells must be sorted`);
    }
    for (const cell of district.cells) {
      if (!Array.isArray(cell) || cell.length !== 2 || !inGrid(cell[0], cell[1])) {
        fail(`district ${district.id} has an invalid cell`);
        continue;
      }
      const key = cell[1] * GRID + cell[0];
      if (waterSet.has(key)) fail(`district ${district.id} overlaps water`);
      if (districtCell.has(key)) fail(`district cell [${cell[0]}, ${cell[1]}] is duplicated`);
      districtCell.set(key, district.kind);
    }
  }
  if (DISTRICT_KINDS.some((kind) => !districtKinds.has(kind))) {
    fail('all four district kinds are required');
  }
  if (districtCell.size + waterSet.size !== GRID * GRID) {
    fail('districts must cover every non-water cell');
  }

  const roads = Array.isArray(spec.roads) ? spec.roads : [];
  if (!Array.isArray(spec.roads)) fail('roads must be an array');
  const roadIds = new Set();
  let bridgeRoads = 0;
  const validRoads = [];
  for (const road of roads) {
    if (!road || typeof road !== 'object') {
      fail('road entries must be objects');
      continue;
    }
    if (typeof road.id !== 'string' || !road.id) {
      fail('road id must be a string');
    } else if (roadIds.has(road.id)) {
      fail(`duplicate road id: ${road.id}`);
    } else {
      roadIds.add(road.id);
    }
    if (!ROAD_KINDS.includes(road.kind)) fail(`invalid road kind: ${road.kind}`);
    if (road.kind === 'bridge') bridgeRoads += 1;
    if (!(road.width > 0)) fail(`road ${road.id} width must be positive`);
    if (!Array.isArray(road.points) || road.points.length < 2) {
      fail(`road ${road.id} needs at least two points`);
      continue;
    }
    let shapeOk = true;
    for (const point of road.points) {
      if (
        !Array.isArray(point) ||
        point.length !== 2 ||
        !Number.isFinite(point[0]) ||
        !Number.isFinite(point[1])
      ) {
        fail(`road ${road.id} has an invalid point`);
        shapeOk = false;
        continue;
      }
      if (Math.abs(point[0]) > HALF || Math.abs(point[1]) > HALF) {
        fail(`road ${road.id} leaves the tile`);
      }
    }
    if (shapeOk) {
      for (let i = 0; i < road.points.length - 1; i += 1) {
        const [x1, z1] = road.points[i];
        const [x2, z2] = road.points[i + 1];
        if (x1 !== x2 && z1 !== z2) {
          fail(`road ${road.id} is not axis-aligned`);
          shapeOk = false;
          break;
        }
      }
    }
    if (shapeOk) validRoads.push(road);
  }
  if (bridgeRoads !== 1) fail('exactly one bridge road is required');
  const bridgeRoad = roads.find((road) => road && road.kind === 'bridge');
  if (bridgeRoad && bridge && waterCellsValid) {
    try {
      if (JSON.stringify(bridgeRoad.points) !== JSON.stringify(bridgeRoadPoints(bridge))) {
        fail('bridge road must match water.bridge');
      }
    } catch {
      fail('bridge road points are invalid');
    }
  }
  for (const road of validRoads) {
    if (road.kind === 'bridge') continue;
    for (const segment of segmentsOf(road)) {
      if (segmentCrossesWater(segment, water.cells)) {
        fail(`non-bridge road ${road.id} crosses water`);
        break;
      }
    }
  }
  if (!validRoads.some((road) => road.kind === 'bridge')) {
    fail('bridge road is missing from the network');
  }
  if (validRoads.length && !roadsAreConnected(validRoads)) {
    fail('road network is not a single connected component');
  }
  const ring = validRoads.find(
    (road) =>
      road.points.length >= 5 &&
      road.points[0][0] === road.points[road.points.length - 1][0] &&
      road.points[0][1] === road.points[road.points.length - 1][1],
  );
  if (!ring) fail('plaza ring road is required');
  for (const kind of ['old-town', 'modern', 'park', 'harbour']) {
    let reached = false;
    for (const district of districts) {
      if (!district || district.kind !== kind || !Array.isArray(district.cells)) continue;
      for (const [cx, cz] of district.cells) {
        if (!inGrid(cx, cz)) continue;
        if (pointOnRoad(cellCenter(cx), cellCenter(cz), validRoads, 0)) {
          reached = true;
          break;
        }
      }
      if (reached) break;
    }
    if (!reached) fail(`road network does not reach the ${kind} district`);
  }
  if (!validRoads.some((road) => road.kind === 'bridge')) {
    fail('road network does not reach the bridge');
  } else {
    const plazaReached = validRoads.some((road) => road === ring);
    if (!plazaReached) fail('road network does not reach the plaza');
  }

  validateBuildings(
    spec,
    validRoads,
    water,
    waterSet,
    districtCell,
    paletteColors,
    fail,
  );
  const buildingBoxes = (Array.isArray(spec.buildings) ? spec.buildings : [])
    .filter(
      (building) =>
        building &&
        Number.isFinite(building.x) &&
        Number.isFinite(building.z) &&
        Array.isArray(building.footprint) &&
        building.footprint.length === 2 &&
        building.footprint[0] > 0 &&
        building.footprint[1] > 0,
    )
    .map(footprintBox);
  validateProps(
    spec,
    validRoads,
    waterSet,
    districtCell,
    buildingBoxes,
    paletteColors,
    fail,
  );
  validateTraffic(spec, validRoads, waterSet, paletteColors, fail);

  return done();
}
