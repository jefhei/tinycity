import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { generateSpike } from '../src/generate/spike.js';
import palette from '../src/data/palette.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full) : [full];
  });
}

function rotatedBox(house) {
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

function overlap(a, b) {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;
}

test('generateSpike is deterministic per seed and differs between seeds', () => {
  const a = generateSpike(42);
  const b = generateSpike(42);
  const c = generateSpike(43);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.notEqual(JSON.stringify(a), JSON.stringify(c));
  assert.equal(a.version, 1);
  assert.equal(a.seed, 42);
});

test('spike uses the 48x48 tile on a 24x24 plan grid', () => {
  assert.deepEqual(generateSpike(42).tile, {
    size: 48,
    depth: 5,
    grid: 24,
    cell: 2,
  });
});

test('water is a sorted edge-touching river with a bridge across it', () => {
  const spec = generateSpike(42);
  const { cells, bridge } = spec.water;
  assert.equal(spec.water.kind, 'river');
  assert.ok(cells.length >= 8);
  assert.ok(
    cells.some(([cx, cz]) => cx === 0 || cx === 23 || cz === 0 || cz === 23),
    'water must touch a tile edge',
  );
  assert.ok(cells.every(([cx, cz]) => cx >= 0 && cx < 24 && cz >= 0 && cz < 24));
  const sorted = [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  assert.deepEqual(cells, sorted);

  assert.equal(bridge.axis, 'x');
  assert.ok(bridge.xMin < bridge.xMax);
  assert.ok(bridge.lengthCells >= 1);
  const bridgeRows = new Set([11, 12]);
  const crossing = cells.filter(([, cz]) => bridgeRows.has(cz));
  const minX = Math.min(...crossing.map(([cx]) => -24 + cx * 2));
  const maxX = Math.max(...crossing.map(([cx]) => -24 + cx * 2 + 2));
  assert.ok(bridge.xMin <= minX && bridge.xMax >= maxX, 'deck must span the full river crossing');
});

test('40 gabled palette-only houses fit inside the margin, off water, and never overlap', () => {
  const spec = generateSpike(42);
  assert.equal(spec.houses.length, 40);
  const waterBoxes = spec.water.cells.map(([cx, cz]) => ({
    x0: -24 + cx * 2,
    x1: -24 + cx * 2 + 2,
    z0: -24 + cz * 2,
    z1: -24 + cz * 2 + 2,
  }));
  const ids = new Set();
  const boxes = [];
  for (const house of spec.houses) {
    assert.ok(!ids.has(house.id), `duplicate house id ${house.id}`);
    ids.add(house.id);
    assert.equal(house.roof, 'gable');
    assert.ok(house.floors >= 1 && house.floors <= 3);
    assert.ok(palette.plaster.includes(house.wall));
    assert.ok(palette.roofs.includes(house.roofColor));
    const box = rotatedBox(house);
    assert.ok(
      box.x0 >= -23 && box.x1 <= 23 && box.z0 >= -23 && box.z1 <= 23,
      `house ${house.id} breaches the 1-unit tile margin`,
    );
    assert.ok(
      !waterBoxes.some((water) => overlap(box, water)),
      `house ${house.id} overlaps water`,
    );
    for (const other of boxes) {
      assert.ok(!overlap(box, other), `house ${house.id} overlaps another house`);
    }
    boxes.push(box);
  }
});

test('clouds are generated with low-poly lobes below and around the tile', () => {
  const { clouds } = generateSpike(42);
  assert.ok(clouds.length >= 8);
  assert.ok(clouds.some((cloud) => cloud.y < 0));
  assert.ok(clouds.every((cloud) => cloud.lobes.length >= 3 && cloud.lobes.length <= 5));
});

test('palette holds the locked PRD §4 anchors', () => {
  assert.deepEqual(palette.sky.day, { top: '#bfe3f2', horizon: '#fbe7c6' });
  assert.deepEqual(palette.sky.golden, { top: '#f6b27a', horizon: '#ffd9a0' });
  assert.deepEqual(palette.sky.dusk, { top: '#2a3358', horizon: '#7a6a9a' });
  assert.deepEqual(palette.sky.night, { top: '#141a33', horizon: '#3b4a7a' });
  assert.equal(palette.grass, '#8fbf6a');
  assert.equal(palette.meadowDark, '#6fa659');
  assert.deepEqual(palette.rock, { light: '#b08a6a', dark: '#8a6852' });
  assert.equal(palette.sand, '#e2cfa4');
  assert.deepEqual(palette.water, {
    surface: '#4fa3c7',
    deep: '#2f7fa0',
    foam: '#d8f1f6',
  });
  assert.equal(palette.road, '#6b6f78');
  assert.equal(palette.kerb, '#cfc9bc');
  assert.equal(palette.paving, '#d9c9a8');
  assert.deepEqual(palette.plaster, [
    '#f2e8d5',
    '#e6b566',
    '#d97a5a',
    '#a9c4a0',
    '#8fb0c9',
    '#d9a0a0',
  ]);
  assert.deepEqual(palette.roofs, [
    '#c9604a',
    '#5f6b7a',
    '#7a5a73',
    '#6f8f5f',
    '#3f4450',
  ]);
  assert.deepEqual(palette.modern, {
    glass: '#7fb7d6',
    concrete: '#cfd3d6',
    steel: '#9aa3ab',
  });
  assert.equal(palette.glow, '#ffcf7a');
  assert.equal(palette.snow, '#f4f7fa');
  assert.deepEqual(palette.cars, [
    '#e0554f',
    '#f2c14e',
    '#3fa9a0',
    '#efe3c8',
    '#4f7fc0',
  ]);
  assert.deepEqual(palette.trees, ['#6fa659', '#4f8a4a', '#3f6f52']);
});

test('generator stays pure and no hex colour literal lives under src/generate or src/build', () => {
  const hex = /#[0-9a-fA-F]{3,8}\b/;
  const generateFiles = listFiles(path.join(root, 'src/generate'));
  assert.ok(generateFiles.length > 0);
  for (const file of generateFiles) {
    const text = readFileSync(file, 'utf8');
    assert.ok(!/\bfrom\s+['"]three['"]/.test(text), `${file} imports three`);
    assert.ok(!/\bMath\.random\b/.test(text), `${file} uses Math.random`);
    assert.ok(!/\bDate\b/.test(text), `${file} reads the clock`);
    assert.ok(!hex.test(text), `${file} contains a hex colour literal`);
  }
  const buildFiles = listFiles(path.join(root, 'src/build'));
  assert.ok(buildFiles.length > 0);
  for (const file of buildFiles) {
    const text = readFileSync(file, 'utf8');
    assert.ok(!hex.test(text), `${file} contains a hex colour literal`);
  }
});
