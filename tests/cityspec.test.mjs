import test from 'node:test';
import assert from 'node:assert/strict';

import { createRng, mulberry32 } from '../src/core/rng.js';
import { CANONICAL_SEEDS, SWEEP } from '../src/core/seeds.js';
import generateCity from '../src/generate/index.js';

function assertDeterministic(seed) {
  const first = generateCity(seed);
  const second = generateCity(seed);
  assert.equal(
    JSON.stringify(first),
    JSON.stringify(second),
    `seed ${seed} did not produce byte-stable JSON`,
  );
  assert.deepEqual(first, second);
  return first;
}

function assertWaterOnEdge(spec, seed) {
  const last = spec.tile.grid - 1;
  assert.ok(spec.water.cells.length >= 8, `seed ${seed} has too little water`);
  assert.ok(
    spec.water.cells.some(
      ([cx, cz]) => cx === 0 || cx === last || cz === 0 || cz === last,
    ),
    `seed ${seed} water does not touch a tile edge`,
  );
}

function assertTileBounds(spec, seed) {
  assert.equal(spec.tile.size, 48);
  assert.equal(spec.tile.depth, 5);
  assert.equal(spec.tile.grid, 24);
  assert.equal(spec.tile.cell, 2);
  const grid = spec.tile.grid;
  const half = spec.tile.size / 2;
  const inGrid = (cx, cz) =>
    Number.isInteger(cx) &&
    Number.isInteger(cz) &&
    cx >= 0 &&
    cx < grid &&
    cz >= 0 &&
    cz < grid;

  const waterKeys = [];
  const waterSet = new Set();
  for (const [cx, cz] of spec.water.cells) {
    assert.ok(inGrid(cx, cz), `seed ${seed} water cell [${cx}, ${cz}] is outside the grid`);
    waterKeys.push(cz * grid + cx);
    waterSet.add(`${cx},${cz}`);
  }
  assert.deepEqual(
    waterKeys,
    [...waterKeys].sort((a, b) => a - b),
    `seed ${seed} water cells are not sorted`,
  );

  const districtKinds = new Set();
  const districtCells = new Set();
  let districtTotal = 0;
  for (const district of spec.districts) {
    districtKinds.add(district.kind);
    assert.equal(typeof district.id, 'string');
    assert.ok(Array.isArray(district.cells));
    const keys = [];
    for (const [cx, cz] of district.cells) {
      assert.ok(
        inGrid(cx, cz),
        `seed ${seed} ${district.kind} cell [${cx}, ${cz}] is outside the grid`,
      );
      const key = `${cx},${cz}`;
      assert.ok(!waterSet.has(key), `seed ${seed} ${district.kind} cell ${key} is water`);
      assert.ok(!districtCells.has(key), `seed ${seed} district cell ${key} is duplicated`);
      districtCells.add(key);
      keys.push(cz * grid + cx);
    }
    assert.deepEqual(
      keys,
      [...keys].sort((a, b) => a - b),
      `seed ${seed} ${district.kind} cells are not sorted`,
    );
    districtTotal += district.cells.length;
  }
  assert.deepEqual(
    [...districtKinds].sort(),
    ['harbour', 'modern', 'old-town', 'park'],
    `seed ${seed} is missing a district kind`,
  );
  assert.equal(
    districtTotal + spec.water.cells.length,
    grid * grid,
    `seed ${seed} districts do not cover every land cell`,
  );

  assert.ok(spec.roads.length >= 1, `seed ${seed} has no roads`);
  for (const road of spec.roads) {
    assert.equal(typeof road.id, 'string');
    assert.ok(
      road.kind === 'street' || road.kind === 'lane' || road.kind === 'bridge',
    );
    assert.ok(road.width > 0);
    assert.ok(Array.isArray(road.points) && road.points.length >= 2);
    for (const [x, z] of road.points) {
      assert.ok(Number.isFinite(x) && Number.isFinite(z));
      assert.ok(
        Math.abs(x) <= half && Math.abs(z) <= half,
        `seed ${seed} road point [${x}, ${z}] is outside the tile`,
      );
    }
  }
}

test('canonical seeds and sweep fixtures are pinned', () => {
  assert.deepEqual([...CANONICAL_SEEDS], [42, 1337, 2026, 9001]);
  assert.deepEqual(
    [...SWEEP],
    Array.from({ length: 100 }, (_, index) => index + 1),
  );
});

test('generateCity emits the minimal CitySpec shape', () => {
  const spec = generateCity(42);
  assert.equal(spec.version, 1);
  assert.equal(spec.seed, 42);
  assert.deepEqual(spec.tile, { size: 48, depth: 5, grid: 24, cell: 2 });
  assert.ok(['canal', 'river', 'bay'].includes(spec.water.kind));
  assert.ok(Array.isArray(spec.water.cells));
  assert.ok(Array.isArray(spec.roads));
  assert.ok(Array.isArray(spec.districts));
});

test('generateCity is deterministic for canonical seeds and seeds 1..100', () => {
  for (const seed of [...new Set([...CANONICAL_SEEDS, ...SWEEP])]) {
    const spec = assertDeterministic(seed);
    assert.equal(spec.seed, seed >>> 0);
  }
});

test('canonical seeds produce distinct minimal specs', () => {
  const serialized = CANONICAL_SEEDS.map((seed) => JSON.stringify(generateCity(seed)));
  assert.equal(new Set(serialized).size, CANONICAL_SEEDS.length);
});

test('water touches a tile edge on canonical seeds and seeds 1..100', () => {
  for (const seed of [...new Set([...CANONICAL_SEEDS, ...SWEEP])]) {
    assertWaterOnEdge(generateCity(seed), seed);
  }
});

test('cells, districts and roads stay inside the tile bounds', () => {
  for (const seed of [...new Set([...CANONICAL_SEEDS, ...SWEEP])]) {
    assertTileBounds(generateCity(seed), seed);
  }
});

test('mulberry32 and createRng fixtures are deterministic', () => {
  const nextA = mulberry32(42);
  const nextB = mulberry32(42);
  for (let i = 0; i < 8; i += 1) {
    const valueA = nextA();
    assert.equal(valueA, nextB());
    assert.ok(valueA >= 0 && valueA < 1);
  }
  const rngA = createRng(1337);
  const rngB = createRng(1337);
  assert.deepEqual(
    [rngA.int(0, 10), rngA.pick(['a', 'b', 'c']), rngA.chance(0.5), rngA.range(0, 1)],
    [rngB.int(0, 10), rngB.pick(['a', 'b', 'c']), rngB.chance(0.5), rngB.range(0, 1)],
  );
});
