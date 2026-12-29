import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CANONICAL_SEEDS, SWEEP } from '../src/core/seeds.js';
import generateCity from '../src/generate/index.js';
import { validateCitySpec } from '../src/generate/validate.js';
import { cellCenter } from '../src/generate/tile.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEST_SEEDS = [...new Set([...CANONICAL_SEEDS, ...SWEEP])];

function sha256(text) {
  return createHash('sha256').update(text).digest('hex');
}

function expectInvalid(mutator, expectedFinding) {
  const broken = structuredClone(generateCity(42));
  mutator(broken);
  const result = validateCitySpec(broken);
  assert.equal(result.ok, false);
  assert.ok(
    result.findings.some((finding) => finding.includes(expectedFinding)),
    `expected "${expectedFinding}" in:\n${result.findings.join('\n')}`,
  );
}

test('every §7.1 invariant passes for canonical seeds and the 1..100 sweep', () => {
  for (const seed of TEST_SEEDS) {
    const spec = generateCity(seed);
    const before = JSON.stringify(spec);
    const result = validateCitySpec(spec);
    assert.equal(
      result.ok,
      true,
      `seed ${seed}:\n${result.findings.join('\n')}`,
    );
    assert.equal(JSON.stringify(spec), before, `validator mutated seed ${seed}`);
  }
});

test('canonical CitySpec SHA-256 hashes match the pinned fixture', () => {
  const fixture = JSON.parse(
    readFileSync(path.join(root, 'tests/fixtures/cityspec-hashes.json'), 'utf8'),
  );
  assert.deepEqual(
    Object.keys(fixture).sort(),
    CANONICAL_SEEDS.map(String).sort(),
  );
  for (const seed of CANONICAL_SEEDS) {
    const hash = sha256(JSON.stringify(generateCity(seed)));
    assert.match(hash, /^[0-9a-f]{64}$/);
    assert.equal(hash, fixture[String(seed)], `seed ${seed} hash drifted`);
  }
});

test('canonical cities are pairwise different', () => {
  const serialized = CANONICAL_SEEDS.map((seed) =>
    JSON.stringify(generateCity(seed)),
  );
  assert.equal(new Set(serialized).size, CANONICAL_SEEDS.length);
  const hashes = serialized.map(sha256);
  assert.equal(new Set(hashes).size, CANONICAL_SEEDS.length);
});

test('validator rejects broken generation rules', () => {
  expectInvalid((spec) => {
    let kept = 0;
    spec.buildings = spec.buildings.filter((building) => {
      if (building.kind === 'house' || building.kind === 'townhouse') {
        kept += 1;
        return kept <= 24;
      }
      return true;
    });
  }, 'fewer than 25 houses/townhouses');

  expectInvalid((spec) => {
    const modern = spec.buildings.find((building) => building.kind === 'modern');
    modern.floors = 2;
  }, 'floors must be 4..10');

  expectInvalid((spec) => {
    const houses = spec.buildings.filter(
      (building) => building.kind === 'house' || building.kind === 'townhouse',
    );
    houses[0].x = houses[1].x;
    houses[0].z = houses[1].z;
  }, 'overlaps another building footprint');

  expectInvalid((spec) => {
    const house = spec.buildings.find(
      (building) => building.kind === 'house' || building.kind === 'townhouse',
    );
    house.x = 100;
  }, 'breaches the 1-unit tile margin');

  expectInvalid((spec) => {
    spec.water.cells = spec.water.cells.filter(
      ([cx, cz]) => cx !== 0 && cx !== 23 && cz !== 0 && cz !== 23,
    );
  }, 'water must touch a tile edge');

  expectInvalid((spec) => {
    spec.roads = spec.roads.filter((road) => road.kind !== 'bridge');
  }, 'single connected component');

  expectInvalid((spec) => {
    const boat = spec.props.find((prop) => prop.kind === 'boat');
    const waterSet = new Set(
      spec.water.cells.map(([cx, cz]) => `${cx},${cz}`),
    );
    let land = null;
    for (const district of spec.districts) {
      for (const [cx, cz] of district.cells) {
        if (!waterSet.has(`${cx},${cz}`)) {
          land = [cx, cz];
          break;
        }
      }
      if (land) break;
    }
    boat.x = cellCenter(land[0]);
    boat.z = cellCenter(land[1]);
  }, 'is not on water');

  expectInvalid((spec) => {
    spec.traffic.routes = spec.traffic.routes.slice(0, 2);
  }, 'at least three traffic routes');

  expectInvalid((spec) => {
    spec.districts[0].cells.reverse();
  }, 'cells must be sorted');
});
