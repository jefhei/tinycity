import test from 'node:test';
import assert from 'node:assert/strict';

import { createRng } from '../src/core/rng.js';
import { CANONICAL_SEEDS, SWEEP } from '../src/core/seeds.js';
import generateCity from '../src/generate/index.js';
import { generateRoads } from '../src/generate/roads.js';
import {
  CELL,
  GRID,
  TILE,
  cellCenter,
  cellEdge,
  createGridState,
  inGrid,
} from '../src/generate/tile.js';
import {
  bridgeRoadPoints,
  findNarrowestBridge,
  generateWater,
} from '../src/generate/water.js';

const TEST_SEEDS = [...new Set([...CANONICAL_SEEDS, ...SWEEP])];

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

function roadsConnected(roads) {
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

function waterRuns(cells) {
  const water = new Set(cells.map(([cx, cz]) => cz * GRID + cx));
  const has = (cx, cz) => inGrid(cx, cz) && water.has(cz * GRID + cx);
  const runs = [];
  for (let cz = 0; cz < GRID; cz += 1) {
    let cx = 0;
    while (cx < GRID) {
      if (!has(cx, cz)) {
        cx += 1;
        continue;
      }
      const start = cx;
      while (cx < GRID && has(cx, cz)) cx += 1;
      runs.push({ axis: 'x', cx: start, cz, lengthCells: cx - start });
    }
  }
  for (let cx = 0; cx < GRID; cx += 1) {
    let cz = 0;
    while (cz < GRID) {
      if (!has(cx, cz)) {
        cz += 1;
        continue;
      }
      const start = cz;
      while (cz < GRID && has(cx, cz)) cz += 1;
      runs.push({ axis: 'z', cx, cz: start, lengthCells: cz - start });
    }
  }
  return runs;
}

function segmentCrossesRect(segment, rect) {
  if (isHorizontal(segment)) {
    if (segment.z1 <= rect.z0 || segment.z1 >= rect.z1) return false;
    const a = Math.min(segment.x1, segment.x2);
    const b = Math.max(segment.x1, segment.x2);
    return Math.max(a, rect.x0) < Math.min(b, rect.x1);
  }
  if (segment.x1 <= rect.x0 || segment.x1 >= rect.x1) return false;
  const a = Math.min(segment.z1, segment.z2);
  const b = Math.max(segment.z1, segment.z2);
  return Math.max(a, rect.z0) < Math.min(b, rect.z1);
}

function assertWaterAndBridge(spec, seed) {
  const { kind, cells, bridge } = spec.water;
  assert.ok(['canal', 'river', 'bay'].includes(kind), `seed ${seed}: bad water kind`);
  assert.ok(cells.length >= 8, `seed ${seed}: water has fewer than 8 cells`);
  const keys = [];
  const waterSet = new Set();
  for (const [cx, cz] of cells) {
    assert.ok(inGrid(cx, cz), `seed ${seed}: water cell [${cx}, ${cz}] is out of grid`);
    keys.push(cz * GRID + cx);
    waterSet.add(`${cx},${cz}`);
  }
  assert.deepEqual(keys, [...keys].sort((a, b) => a - b), `seed ${seed}: water cells unsorted`);
  assert.ok(
    cells.some(([cx, cz]) => cx === 0 || cx === GRID - 1 || cz === 0 || cz === GRID - 1),
    `seed ${seed}: water does not touch a tile edge`,
  );

  const runs = waterRuns(cells);
  const minLength = Math.min(...runs.map((run) => run.lengthCells));
  assert.equal(bridge.lengthCells, minLength, `seed ${seed}: bridge is not at the narrowest point`);
  assert.ok(bridge.axis === 'x' || bridge.axis === 'z');
  assert.ok(
    runs.some(
      (run) =>
        run.axis === bridge.axis &&
        run.cx === bridge.cx &&
        run.cz === bridge.cz &&
        run.lengthCells === bridge.lengthCells,
    ),
    `seed ${seed}: bridge does not sit on a contiguous water run`,
  );
  for (let i = 0; i < bridge.lengthCells; i += 1) {
    const cx = bridge.axis === 'x' ? bridge.cx + i : bridge.cx;
    const cz = bridge.axis === 'x' ? bridge.cz : bridge.cz + i;
    assert.ok(waterSet.has(`${cx},${cz}`), `seed ${seed}: bridge cell [${cx}, ${cz}] is not water`);
  }
  const before =
    bridge.axis === 'x'
      ? [bridge.cx - 1, bridge.cz]
      : [bridge.cx, bridge.cz - 1];
  const after =
    bridge.axis === 'x'
      ? [bridge.cx + bridge.lengthCells, bridge.cz]
      : [bridge.cx, bridge.cz + bridge.lengthCells];
  assert.ok(inGrid(before[0], before[1]) && !waterSet.has(`${before[0]},${before[1]}`));
  assert.ok(inGrid(after[0], after[1]) && !waterSet.has(`${after[0]},${after[1]}`));
  assert.deepEqual(findNarrowestBridge(cells), bridge);
}

function assertRoadGraph(spec, seed) {
  const ids = new Set();
  const bridgeRoads = spec.roads.filter((road) => road.kind === 'bridge');
  assert.equal(bridgeRoads.length, 1, `seed ${seed}: expected exactly one bridge road`);
  const bridgeRoad = bridgeRoads[0];
  assert.deepEqual(bridgeRoad.points, bridgeRoadPoints(spec.water.bridge));

  const waterRects = spec.water.cells.map(([cx, cz]) => {
    const x0 = cellEdge(cx);
    const z0 = cellEdge(cz);
    return { x0, x1: x0 + CELL, z0, z1: z0 + CELL };
  });

  for (const road of spec.roads) {
    assert.match(road.id, /^r\d+$/, `seed ${seed}: bad road id ${road.id}`);
    assert.ok(!ids.has(road.id), `seed ${seed}: duplicate road id ${road.id}`);
    ids.add(road.id);
    assert.ok(road.width > 0, `seed ${seed}: road ${road.id} has non-positive width`);
    assert.ok(
      road.kind === 'street' || road.kind === 'lane' || road.kind === 'bridge',
      `seed ${seed}: road ${road.id} has bad kind`,
    );
    const segments = segmentsOf(road);
    assert.ok(segments.length >= 1);
    for (const segment of segments) {
      assert.ok(
        isHorizontal(segment) || isVertical(segment),
        `seed ${seed}: road ${road.id} is not axis-aligned`,
      );
      for (const [x, z] of [
        [segment.x1, segment.z1],
        [segment.x2, segment.z2],
      ]) {
        assert.ok(Math.abs(x) <= 24 && Math.abs(z) <= 24, `seed ${seed}: road ${road.id} is off-tile`);
      }
      if (road.kind !== 'bridge') {
        assert.ok(
          !waterRects.some((rect) => segmentCrossesRect(segment, rect)),
          `seed ${seed}: non-bridge road ${road.id} crosses water`,
        );
      }
    }
  }

  const ringRoads = spec.roads.filter(
    (road) =>
      road.points.length >= 5 &&
      road.points[0][0] === road.points[road.points.length - 1][0] &&
      road.points[0][1] === road.points[road.points.length - 1][1],
  );
  assert.equal(ringRoads.length, 1, `seed ${seed}: expected one closed plaza ring`);
  assert.equal(ringRoads[0].kind, 'street');

  const bridgeEndpoints = new Set(bridgeRoad.points.map(([x, z]) => `${x},${z}`));
  const touchingMainStreets = spec.roads.filter(
    (road) =>
      road.kind === 'street' &&
      road !== ringRoads[0] &&
      road.points.some(([x, z]) => bridgeEndpoints.has(`${x},${z}`)),
  );
  assert.equal(touchingMainStreets.length, 2, `seed ${seed}: main street must meet both bridge ends`);

  const lanes = spec.roads.filter((road) => road.kind === 'lane');
  assert.ok(lanes.length >= 2, `seed ${seed}: expected at least two lanes`);
  const laneAxis = spec.water.bridge.axis === 'x' ? 0 : 1;
  const laneCoords = lanes.map((road) => road.points[0][laneAxis]);
  assert.ok(
    laneCoords.some((value) => value < 0) && laneCoords.some((value) => value > 0),
    `seed ${seed}: lanes must reach both halves of the tile`,
  );
  assert.ok(roadsConnected(spec.roads), `seed ${seed}: road network is not one connected component`);
}

test('tile helpers describe the 48-unit tile and 24x24 plan grid', () => {
  assert.deepEqual(TILE, { size: 48, depth: 5, grid: 24, cell: 2 });
  assert.equal(GRID, 24);
  assert.equal(CELL, 2);
  assert.equal(cellCenter(0), -23);
  assert.equal(cellCenter(23), 23);
  assert.equal(cellEdge(0), -24);
  assert.equal(cellEdge(24), 24);
  assert.ok(inGrid(0, 0));
  assert.ok(inGrid(23, 23));
  assert.ok(!inGrid(-1, 0));
  assert.ok(!inGrid(24, 0));
  const state = createGridState(42);
  assert.equal(state.cells.length, GRID);
  assert.ok(state.cells.every((row) => row.length === GRID));
  assert.deepEqual(state.tile, TILE);
});

test('tile -> water -> roads pipeline emits the same CitySpec core', () => {
  const state = createGridState(1337);
  const water = generateWater(state, createRng(1337));
  assert.equal(state.waterCells.length, water.cells.length);
  assert.ok(water.cells.every(([cx, cz]) => state.cells[cz][cx].water));
  assert.deepEqual(state.bridge, water.bridge);
  const roads = generateRoads(state, water);
  assert.equal(state.roads, roads);
  assert.ok(state.plaza && Number.isInteger(state.plaza.cx) && Number.isInteger(state.plaza.cz));
  const spec = generateCity(1337);
  assert.deepEqual(spec.water, water);
  assert.deepEqual(spec.roads, roads);
});

test('water supports canal, river and bay with sorted edge-touching cells', () => {
  const kinds = new Set();
  for (const seed of TEST_SEEDS) {
    const spec = generateCity(seed);
    kinds.add(spec.water.kind);
    assertWaterAndBridge(spec, seed);
  }
  assert.deepEqual([...kinds].sort(), ['bay', 'canal', 'river']);
});

test('each seed has one bridge at the narrowest water crossing', () => {
  for (const seed of TEST_SEEDS) {
    const spec = generateCity(seed);
    assertWaterAndBridge(spec, seed);
    const bridgeRoads = spec.roads.filter((road) => road.kind === 'bridge');
    assert.equal(bridgeRoads.length, 1);
    assert.deepEqual(bridgeRoads[0].points, bridgeRoadPoints(spec.water.bridge));
  }
});

test('plaza ring, main street, lanes and bridge form one connected off-water network', () => {
  for (const seed of TEST_SEEDS) {
    assertRoadGraph(generateCity(seed), seed);
  }
});
