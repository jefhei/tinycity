/** Trees, lamps, stalls, park/quay furniture, boats and parked cars (PRD F8-F9). */
import {
  cellAtWorld,
  footprintBox,
  frontageCandidates,
  pointOnRoad,
  roadSegments,
} from './buildings.js';
import { GRID, HALF, cellCenter } from './tile.js';

const MAX_COORD = HALF - 1.5;

function withinMargin(x, z) {
  return Math.abs(x) <= MAX_COORD && Math.abs(z) <= MAX_COORD;
}

function pointDistanceToBox(x, z, box) {
  const dx = Math.max(box.x0 - x, 0, x - box.x1);
  const dz = Math.max(box.z0 - z, 0, z - box.z1);
  return Math.hypot(dx, dz);
}

function pointInAnyBox(x, z, boxes, pad) {
  return boxes.some(
    (box) =>
      x > box.x0 - pad &&
      x < box.x1 + pad &&
      z > box.z0 - pad &&
      z < box.z1 + pad,
  );
}

function nearExistingProp(x, z, props, minDistance) {
  return props.some(
    (prop) => Math.hypot(x - prop.x, z - prop.z) < minDistance,
  );
}

function pointIsWater(state, x, z) {
  const cell = cellAtWorld(x, z);
  return Boolean(cell && state.cells[cell.cz][cell.cx].water);
}

function pointDistrict(state, x, z) {
  const cell = cellAtWorld(x, z);
  return cell ? state.cells[cell.cz][cell.cx].district : null;
}

function isFreePoint(state, roads, boxes, props, x, z, options = {}) {
  if (!withinMargin(x, z)) return false;
  if (pointIsWater(state, x, z)) return false;
  if (pointOnRoad(x, z, roads, 0.05)) return false;
  if (!options.allowPark && pointDistrict(state, x, z) === 'park') return false;
  if (pointInAnyBox(x, z, boxes, options.boxPad ?? 0.25)) return false;
  if (nearExistingProp(x, z, props, options.minDistance ?? 0.75)) return false;
  return true;
}

function addProp(props, kind, x, z, rotation, variant) {
  const prop = { kind, x, z, rotation, variant };
  props.push(prop);
  return prop;
}

function placeStalls(state, roads, boxes, props, rng) {
  const market = state.buildings.find((building) => building.kind === 'markethall');
  if (!market) throw new Error('market hall missing before stalls');
  const box = footprintBox(market);
  const candidates = [];
  for (let z = box.z0 - 1.6; z <= box.z1 + 1.6; z += 0.4) {
    for (let x = box.x0 - 1.6; x <= box.x1 + 1.6; x += 0.4) {
      const distance = pointDistanceToBox(x, z, box);
      if (distance >= 0.65 && distance <= 1.6) candidates.push({ x, z });
    }
  }
  let count = 0;
  for (const { x, z } of rng.shuffle(candidates)) {
    if (count >= 5) break;
    if (!isFreePoint(state, roads, boxes, props, x, z, { minDistance: 0.75 })) {
      continue;
    }
    addProp(
      props,
      'stall',
      x,
      z,
      rng.pick([0, 90, 180, 270]),
      rng.int(0, 2),
    );
    count += 1;
  }
  if (count < 4) throw new Error(`only ${count} market stalls could be placed`);
}

function placeBenches(state, roads, boxes, props, rng) {
  const fountain = state.buildings.find((building) => building.kind === 'fountain');
  if (!fountain) throw new Error('park fountain missing before benches');
  const box = footprintBox(fountain);
  const candidates = [];
  for (let z = box.z0 - 2.2; z <= box.z1 + 2.2; z += 0.35) {
    for (let x = box.x0 - 2.2; x <= box.x1 + 2.2; x += 0.35) {
      const distance = pointDistanceToBox(x, z, box);
      if (distance >= 0.7 && distance <= 2.1) candidates.push({ x, z });
    }
  }
  let count = 0;
  for (const { x, z } of rng.shuffle(candidates)) {
    if (count >= 4) break;
    if (pointDistrict(state, x, z) !== 'park') continue;
    if (
      !isFreePoint(state, roads, boxes, props, x, z, {
        allowPark: true,
        minDistance: 0.8,
      })
    ) {
      continue;
    }
    addProp(
      props,
      'bench',
      x,
      z,
      rng.pick([0, 90, 180, 270]),
      rng.int(0, 2),
    );
    count += 1;
  }
}

function placeQuayProps(state, roads, boxes, props, rng) {
  const cells = [];
  for (let cz = 1; cz < GRID - 1; cz += 1) {
    for (let cx = 1; cx < GRID - 1; cx += 1) {
      const cell = state.cells[cz][cx];
      if (cell.district !== 'harbour' || cell.water || cell.road) continue;
      cells.push([cx, cz]);
    }
  }
  const shuffled = rng.shuffle(cells);
  let cursor = 0;
  const placeKind = (kind, count) => {
    const selected = [];
    while (selected.length < count && cursor < shuffled.length) {
      const [cx, cz] = shuffled[cursor];
      cursor += 1;
      const cell = state.cells[cz][cx];
      if (cell.water || cell.road) continue;
      const x = cellCenter(cx);
      const z = cellCenter(cz);
      if (!isFreePoint(state, roads, boxes, props, x, z, { minDistance: 0.75 })) {
        continue;
      }
      addProp(
        props,
        kind,
        x,
        z,
        rng.pick([0, 90, 180, 270]),
        rng.int(0, 2),
      );
      selected.push({ x, z });
    }
    return selected;
  };
  placeKind('bollard', 5);
  placeKind('crate', 3);
}

function placeBoats(state, water, boxes, props, rng) {
  const bridgeCells = new Set();
  for (let i = 0; i < water.bridge.lengthCells; i += 1) {
    const cx = water.bridge.axis === 'x' ? water.bridge.cx + i : water.bridge.cx;
    const cz = water.bridge.axis === 'x' ? water.bridge.cz : water.bridge.cz + i;
    bridgeCells.add(cz * GRID + cx);
  }
  const cells = water.cells.filter(
    ([cx, cz]) =>
      cx >= 1 &&
      cx < GRID - 1 &&
      cz >= 1 &&
      cz < GRID - 1 &&
      !bridgeCells.has(cz * GRID + cx),
  );
  let count = 0;
  for (const [cx, cz] of rng.shuffle(cells)) {
    if (count >= 4) break;
    const x = cellCenter(cx);
    const z = cellCenter(cz);
    if (nearExistingProp(x, z, props, 1.5)) continue;
    if (pointInAnyBox(x, z, boxes, 0.2)) continue;
    addProp(
      props,
      'boat',
      x,
      z,
      rng.pick([0, 90, 180, 270]),
      rng.int(0, 2),
    );
    count += 1;
  }
  if (count < 3) throw new Error(`only ${count} boats could be placed`);
}

function placeParkedCars(state, roads, boxes, props, rng) {
  const candidates = [];
  for (const segment of roadSegments(roads)) {
    if (segment.road.kind === 'bridge') continue;
    const step = 6;
    const margin = 2;
    if (segment.horizontal) {
      const low = Math.min(segment.x1, segment.x2);
      const high = Math.max(segment.x1, segment.x2);
      for (let anchor = low + margin; anchor <= high - margin + 1e-9; anchor += step) {
        for (const side of [-1, 1]) {
          const lateral = segment.width / 2 - 0.35;
          candidates.push({
            x: anchor,
            z: segment.z1 + side * lateral,
            rotation: 0,
          });
        }
      }
    } else {
      const low = Math.min(segment.z1, segment.z2);
      const high = Math.max(segment.z1, segment.z2);
      for (let anchor = low + margin; anchor <= high - margin + 1e-9; anchor += step) {
        for (const side of [-1, 1]) {
          const lateral = segment.width / 2 - 0.35;
          candidates.push({
            x: segment.x1 + side * lateral,
            z: anchor,
            rotation: 90,
          });
        }
      }
    }
  }
  let count = 0;
  for (const candidate of rng.shuffle(candidates)) {
    if (count >= 4) break;
    const { x, z, rotation } = candidate;
    if (!withinMargin(x, z)) continue;
    if (pointIsWater(state, x, z)) continue;
    if (!pointOnRoad(x, z, roads, 0)) continue;
    if (pointInAnyBox(x, z, boxes, 0.15)) continue;
    if (nearExistingProp(x, z, props, 0.9)) continue;
    addProp(props, 'car', x, z, rotation, rng.int(0, 4));
    count += 1;
  }
}

function placeLamps(state, roads, boxes, props, rng) {
  const candidates = rng.shuffle(
    frontageCandidates(state, roads, { step: 4, margin: 1 }),
  );
  let count = 0;
  for (const candidate of candidates) {
    if (count >= 26) break;
    const offset = candidate.roadHalf + 0.14;
    const x =
      candidate.orientation === 'horizontal'
        ? candidate.anchor
        : candidate.fixed + candidate.side * offset;
    const z =
      candidate.orientation === 'horizontal'
        ? candidate.fixed + candidate.side * offset
        : candidate.anchor;
    if (
      !isFreePoint(state, roads, boxes, props, x, z, {
        minDistance: 0.65,
        boxPad: 0.04,
      })
    ) {
      continue;
    }
    addProp(props, 'lamp', x, z, candidate.rotation, rng.int(0, 2));
    count += 1;
  }
  if (count < 20) throw new Error(`only ${count} streetlamps could be placed`);
}

function placeTrees(state, roads, boxes, props, rng) {
  const parkCells = [];
  const otherCells = [];
  for (let cz = 1; cz < GRID - 1; cz += 1) {
    for (let cx = 1; cx < GRID - 1; cx += 1) {
      const cell = state.cells[cz][cx];
      if (cell.water || cell.road) continue;
      if (cell.district === 'park') parkCells.push([cx, cz]);
      else otherCells.push([cx, cz]);
    }
  }
  const shuffledPark = rng.shuffle(parkCells);
  const shuffledOther = rng.shuffle(otherCells);
  let parkCount = 0;
  let total = 0;

  const tryTree = ([cx, cz]) => {
    const x = cellCenter(cx);
    const z = cellCenter(cz);
    if (
      !isFreePoint(state, roads, boxes, props, x, z, {
        allowPark: true,
        minDistance: 0.8,
      })
    ) {
      return false;
    }
    const kind = rng.chance(0.7) ? 'tree' : 'conifer';
    addProp(
      props,
      kind,
      x,
      z,
      rng.pick([0, 90, 180, 270]),
      rng.int(0, 2),
    );
    total += 1;
    return true;
  };

  let parkIndex = 0;
  let otherIndex = 0;
  while (parkCount < 12 && parkIndex < shuffledPark.length) {
    if (tryTree(shuffledPark[parkIndex])) parkCount += 1;
    parkIndex += 1;
  }
  while (total < 40 && otherIndex < shuffledOther.length) {
    tryTree(shuffledOther[otherIndex]);
    otherIndex += 1;
  }
  while (total < 40 && parkIndex < shuffledPark.length) {
    if (tryTree(shuffledPark[parkIndex])) parkCount += 1;
    parkIndex += 1;
  }
  if (total < 30) throw new Error(`only ${total} trees could be placed`);
  if (parkCount < 6) throw new Error(`only ${parkCount} park trees could be placed`);
}

export function generateProps(state, water, roads, districts, rng) {
  const props = [];
  const boxes = state.buildings.map(footprintBox);
  placeStalls(state, roads, boxes, props, rng);
  placeBenches(state, roads, boxes, props, rng);
  placeQuayProps(state, roads, boxes, props, rng);
  placeBoats(state, water, boxes, props, rng);
  placeParkedCars(state, roads, boxes, props, rng);
  placeLamps(state, roads, boxes, props, rng);
  placeTrees(state, roads, boxes, props, rng);
  state.props = props;
  return props;
}
