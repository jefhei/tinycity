import test from 'node:test';
import assert from 'node:assert/strict';

import palette from '../src/data/palette.js';
import { CANONICAL_SEEDS, SWEEP } from '../src/core/seeds.js';
import generateCity from '../src/generate/index.js';
import {
  cellAtWorld,
  distanceToRoads,
  footprintBox,
  modernTop,
  oldTownRoofline,
  overlapBoxes,
  pointOnRoad,
  roadSegments,
} from '../src/generate/buildings.js';
import { CELL, GRID, HALF, inGrid } from '../src/generate/tile.js';

const TEST_SEEDS = [...new Set([...CANONICAL_SEEDS, ...SWEEP])];

const CONTEXTS = TEST_SEEDS.map((seed) => {
  const spec = generateCity(seed);
  const waterSet = new Set(spec.water.cells.map(([cx, cz]) => `${cx},${cz}`));
  const districtCell = new Map();
  for (const district of spec.districts) {
    for (const [cx, cz] of district.cells) {
      districtCell.set(`${cx},${cz}`, district.kind);
    }
  }
  return {
    seed,
    spec,
    waterSet,
    districtCell,
    buildingBoxes: spec.buildings.map(footprintBox),
  };
});

const PALETTE_COLORS = new Set();
function collectColors(value) {
  if (typeof value === 'string') {
    PALETTE_COLORS.add(value);
  } else if (value && typeof value === 'object') {
    for (const child of Object.values(value)) collectColors(child);
  }
}
collectColors(palette);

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

function footprintHitsRoad(box, roads) {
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

function pointInAnyBox(x, z, boxes) {
  return boxes.some(
    (box) => x > box.x0 && x < box.x1 && z > box.z0 && z < box.z1,
  );
}

function pointInWater(x, z, waterSet) {
  const cell = cellAtWorld(x, z);
  return Boolean(cell && waterSet.has(`${cell.cx},${cell.cz}`));
}

function pointDistanceToBox(x, z, box) {
  const dx = Math.max(box.x0 - x, 0, x - box.x1);
  const dz = Math.max(box.z0 - z, 0, z - box.z1);
  return Math.hypot(dx, dz);
}

function expectBuildingShape(building) {
  assert.equal(typeof building.id, 'string');
  assert.ok(
    [
      'house',
      'townhouse',
      'modern',
      'clocktower',
      'markethall',
      'lighthouse',
      'fountain',
    ].includes(building.kind),
  );
  assert.ok(Number.isFinite(building.x) && Number.isFinite(building.z));
  assert.ok([0, 90, 180, 270].includes(building.rotation));
  assert.ok(Number.isInteger(building.floors) && building.floors >= 0);
  assert.ok(
    Array.isArray(building.footprint) &&
      building.footprint.length === 2 &&
      building.footprint[0] > 0 &&
      building.footprint[1] > 0,
  );
  assert.ok(['gable', 'hip', 'flat', 'spire'].includes(building.roof));
  assert.ok(PALETTE_COLORS.has(building.palette.wall));
  assert.ok(PALETTE_COLORS.has(building.palette.roof));
}

test('full CitySpec exposes all §7.1 sections with sorted stable ids and cells', () => {
  for (const { seed, spec, waterSet, districtCell } of CONTEXTS) {
    assert.equal(spec.version, 1, `seed ${seed}`);
    assert.equal(spec.seed, seed >>> 0);
    assert.deepEqual(spec.tile, { size: 48, depth: 5, grid: 24, cell: 2 });
    assert.ok(Array.isArray(spec.water.cells));
    assert.ok(spec.water.bridge);
    assert.ok(Array.isArray(spec.roads));
    assert.ok(Array.isArray(spec.districts));
    assert.ok(Array.isArray(spec.buildings));
    assert.ok(Array.isArray(spec.props));
    assert.ok(spec.traffic && Array.isArray(spec.traffic.routes));

    const buildingIds = spec.buildings.map((building) => building.id);
    assert.deepEqual(buildingIds, [...buildingIds].sort());
    assert.equal(new Set(buildingIds).size, buildingIds.length);
    for (const id of buildingIds) assert.match(id, /^b\d{3}$/);

    const propIds = spec.props.map((prop) => prop.id);
    assert.deepEqual(propIds, [...propIds].sort());
    assert.equal(new Set(propIds).size, propIds.length);
    for (const id of propIds) assert.match(id, /^p\d{3}$/);

    const routeIds = spec.traffic.routes.map((route) => route.id);
    assert.equal(new Set(routeIds).size, routeIds.length);
    for (const id of routeIds) assert.match(id, /^r\d+$/);
    const vehicleIds = spec.traffic.routes.flatMap((route) =>
      route.vehicles.map((vehicle) => vehicle.id),
    );
    assert.equal(new Set(vehicleIds).size, vehicleIds.length);
    for (const id of vehicleIds) assert.match(id, /^v\d{3}$/);

    assert.equal(spec.districts.length, 4);
    const districtKinds = new Set();
    let cellTotal = 0;
    for (const district of spec.districts) {
      assert.match(district.id, /^d[0-3]$/);
      districtKinds.add(district.kind);
      assert.ok(district.cells.length > 0);
      const keys = [];
      for (const [cx, cz] of district.cells) {
        assert.ok(inGrid(cx, cz));
        assert.ok(!waterSet.has(`${cx},${cz}`));
        assert.equal(districtCell.get(`${cx},${cz}`), district.kind);
        keys.push(cz * GRID + cx);
      }
      assert.deepEqual(keys, [...keys].sort((a, b) => a - b));
      cellTotal += district.cells.length;
    }
    assert.deepEqual([...districtKinds].sort(), [
      'harbour',
      'modern',
      'old-town',
      'park',
    ]);
    assert.equal(cellTotal + spec.water.cells.length, GRID * GRID);
  }
});

test('building counts, landmark rules and modern heights hold', () => {
  for (const { seed, spec } of CONTEXTS) {
    const counts = {};
    for (const building of spec.buildings) {
      expectBuildingShape(building);
      counts[building.kind] = (counts[building.kind] || 0) + 1;
    }
    const oldHouses = spec.buildings.filter(
      (building) => building.kind === 'house' || building.kind === 'townhouse',
    );
    assert.ok(oldHouses.length >= 25, `seed ${seed}: houses ${oldHouses.length}`);
    assert.ok(
      (counts.modern || 0) >= 2 && (counts.modern || 0) <= 5,
      `seed ${seed}: modern ${counts.modern}`,
    );
    assert.equal(counts.clocktower || 0, 1, `seed ${seed}`);
    assert.ok((counts.markethall || 0) >= 1, `seed ${seed}`);
    assert.equal(counts.fountain || 0, 1, `seed ${seed}`);
    assert.equal(
      counts.lighthouse || 0,
      spec.water.kind === 'bay' ? 1 : 0,
      `seed ${seed}: lighthouse for ${spec.water.kind}`,
    );

    for (const house of oldHouses) {
      assert.ok(house.floors >= 1 && house.floors <= 3);
      assert.ok(house.roof === 'gable' || house.roof === 'hip');
    }
    const tallestRoofline = Math.max(...oldHouses.map(oldTownRoofline));
    for (const modern of spec.buildings.filter(
      (building) => building.kind === 'modern',
    )) {
      assert.ok(modern.floors >= 4 && modern.floors <= 10);
      assert.equal(modern.roof, 'flat');
      assert.ok(
        modernTop(modern) >= 2 * tallestRoofline,
        `seed ${seed}: modern top ${modernTop(modern)} < 2x ${tallestRoofline}`,
      );
      assert.ok(modern.floors >= 2 * Math.max(...oldHouses.map((h) => h.floors)));
    }
  }
});

test('buildings respect margin, frontage, zoning, palette and no-overlap rules', () => {
  for (const { seed, spec, waterSet, districtCell, buildingBoxes } of CONTEXTS) {
    const boxes = [];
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
      const box = footprintBox(building);
      assert.ok(
        box.x0 >= -23 &&
          box.x1 <= 23 &&
          box.z0 >= -23 &&
          box.z1 <= 23,
        `seed ${seed}: building ${building.id} breaches margin`,
      );
      for (const other of boxes) {
        assert.ok(
          !overlapBoxes(box, other),
          `seed ${seed}: building ${building.id} overlaps another`,
        );
      }
      boxes.push(box);
      assert.ok(
        !footprintHitsRoad(box, spec.roads),
        `seed ${seed}: building ${building.id} overlaps a road`,
      );
      assert.ok(
        distanceToRoads(building.x, building.z, spec.roads) <= 3 + 1e-9,
        `seed ${seed}: building ${building.id} has no frontage`,
      );
      const center = cellAtWorld(building.x, building.z);
      assert.ok(center);
      assert.equal(
        districtCell.get(`${center.cx},${center.cz}`),
        expectedDistrict[building.kind],
        `seed ${seed}: ${building.id} is in the wrong district`,
      );
      for (const [cx, cz] of overlappingCells(box)) {
        assert.ok(
          !waterSet.has(`${cx},${cz}`),
          `seed ${seed}: building ${building.id} is on water`,
        );
        if (building.kind !== 'fountain') {
          assert.notEqual(
            districtCell.get(`${cx},${cz}`),
            'park',
            `seed ${seed}: building ${building.id} overlaps park cells`,
          );
        }
      }
      expectBuildingShape(building);
    }
    assert.equal(boxes.length, buildingBoxes.length);
  }
});

test('props meet the minimum counts and placement rules', () => {
  for (const { seed, spec, waterSet, districtCell, buildingBoxes } of CONTEXTS) {
    const counts = {};
    for (const prop of spec.props) {
      assert.ok(
        ['tree', 'conifer', 'lamp', 'bench', 'stall', 'crate', 'bollard', 'car', 'boat'].includes(
          prop.kind,
        ),
      );
      assert.ok(Number.isFinite(prop.x) && Number.isFinite(prop.z));
      assert.ok([0, 90, 180, 270].includes(prop.rotation));
      assert.ok(Number.isInteger(prop.variant) && prop.variant >= 0);
      assert.ok(
        Math.abs(prop.x) <= 23 && Math.abs(prop.z) <= 23,
        `seed ${seed}: prop ${prop.id} outside margin`,
      );
      counts[prop.kind] = (counts[prop.kind] || 0) + 1;
      const onWater = pointInWater(prop.x, prop.z, waterSet);
      if (prop.kind === 'boat') {
        assert.ok(onWater, `seed ${seed}: boat ${prop.id} is not on water`);
      } else if (prop.kind === 'car') {
        assert.ok(
          pointOnRoad(prop.x, prop.z, spec.roads, 0),
          `seed ${seed}: car ${prop.id} is not on a road`,
        );
      } else {
        assert.ok(!onWater, `seed ${seed}: ${prop.kind} ${prop.id} is on water`);
        assert.ok(
          !pointOnRoad(prop.x, prop.z, spec.roads, 0.01),
          `seed ${seed}: ${prop.kind} ${prop.id} is on a road`,
        );
        assert.ok(
          !pointInAnyBox(prop.x, prop.z, buildingBoxes),
          `seed ${seed}: ${prop.kind} ${prop.id} is inside a building`,
        );
        const cell = cellAtWorld(prop.x, prop.z);
        if (cell && districtCell.get(`${cell.cx},${cell.cz}`) === 'park') {
          assert.ok(
            ['tree', 'conifer', 'bench'].includes(prop.kind),
            `seed ${seed}: ${prop.kind} ${prop.id} is in the park`,
          );
        }
      }
    }
    assert.ok((counts.boat || 0) >= 3, `seed ${seed}: boats`);
    assert.ok((counts.lamp || 0) >= 20, `seed ${seed}: lamps`);
    assert.ok((counts.stall || 0) >= 4, `seed ${seed}: stalls`);
    const trees = (counts.tree || 0) + (counts.conifer || 0);
    assert.ok(trees >= 30, `seed ${seed}: trees ${trees}`);
    const parkTrees = spec.props.filter((prop) => {
      if (prop.kind !== 'tree' && prop.kind !== 'conifer') return false;
      const cell = cellAtWorld(prop.x, prop.z);
      return Boolean(cell && districtCell.get(`${cell.cx},${cell.cz}`) === 'park');
    });
    assert.ok(parkTrees.length >= 6, `seed ${seed}: park trees`);

    const market = spec.buildings.find((building) => building.kind === 'markethall');
    assert.ok(market);
    const marketBox = footprintBox(market);
    for (const stall of spec.props.filter((prop) => prop.kind === 'stall')) {
      assert.ok(
        pointDistanceToBox(stall.x, stall.z, marketBox) <= 3,
        `seed ${seed}: stall ${stall.id} is not at the market hall`,
      );
    }
  }
});

test('traffic routes are loops with road/water vehicles and clean ids', () => {
  for (const { seed, spec, waterSet } of CONTEXTS) {
    assert.ok(spec.traffic.routes.length >= 3);
    let hasCar = false;
    let hasBoat = false;
    for (const route of spec.traffic.routes) {
      assert.equal(route.loop, true, `seed ${seed}: route ${route.id} is not a loop`);
      assert.ok(route.points.length >= 6, `seed ${seed}: route ${route.id} waypoints`);
      assert.ok(route.vehicles.length >= 1, `seed ${seed}: route ${route.id} vehicles`);
      const kinds = new Set(route.vehicles.map((vehicle) => vehicle.kind));
      assert.equal(kinds.size, 1, `seed ${seed}: route ${route.id} mixes vehicle kinds`);
      const [kind] = kinds;
      if (kind === 'car') hasCar = true;
      if (kind === 'boat') hasBoat = true;
      for (const vehicle of route.vehicles) {
        assert.ok(vehicle.kind === 'car' || vehicle.kind === 'boat');
        assert.ok(vehicle.offset >= 0 && vehicle.offset < 1);
        assert.ok(vehicle.speed > 0);
        assert.ok(PALETTE_COLORS.has(vehicle.color));
      }
      for (const [x, z] of route.points) {
        assert.ok(Math.abs(x) <= 24 && Math.abs(z) <= 24);
        if (kind === 'boat') {
          assert.ok(
            pointInWater(x, z, waterSet),
            `seed ${seed}: boat route ${route.id} leaves water at ${x},${z}`,
          );
        } else {
          assert.ok(
            pointOnRoad(x, z, spec.roads, 0.1),
            `seed ${seed}: car route ${route.id} leaves road at ${x},${z}`,
          );
        }
      }
    }
    assert.ok(hasCar, `seed ${seed}: no car route`);
    assert.ok(hasBoat, `seed ${seed}: no boat route`);
  }
});
