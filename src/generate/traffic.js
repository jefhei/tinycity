/** Cars on road loops and boats on a water loop (PRD F13, §7.1). */
import palette from '../data/palette.js';
import { cellCenter } from './tile.js';

function findRing(roads) {
  return roads.find(
    (road) =>
      road.points.length >= 5 &&
      road.points[0][0] === road.points[road.points.length - 1][0] &&
      road.points[0][1] === road.points[road.points.length - 1][1],
  );
}

function ringBounds(ring) {
  const xs = ring.points.map(([x]) => x);
  const zs = ring.points.map(([, z]) => z);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const z0 = Math.min(...zs);
  const z1 = Math.max(...zs);
  return { x0, x1, z0, z1, xMid: (x0 + x1) / 2, zMid: (z0 + z1) / 2 };
}

function carLoops(ring, bridgeAxis) {
  const { x0, x1, z0, z1, xMid, zMid } = ringBounds(ring);
  const outer = [
    [x0, z0],
    [xMid, z0],
    [x1, z0],
    [x1, zMid],
    [x1, z1],
    [xMid, z1],
    [x0, z1],
    [x0, zMid],
  ];
  if (bridgeAxis === 'x') {
    const upper = [
      [x0, z0],
      [xMid, z0],
      [x1, z0],
      [x1, zMid],
      [xMid, zMid],
      [x0, zMid],
    ];
    const lower = [
      [x0, zMid],
      [xMid, zMid],
      [x1, zMid],
      [x1, z1],
      [xMid, z1],
      [x0, z1],
    ];
    return [outer, upper, lower];
  }
  const left = [
    [x0, z0],
    [x0, zMid],
    [x0, z1],
    [xMid, z1],
    [xMid, zMid],
    [xMid, z0],
  ];
  const right = [
    [xMid, z0],
    [xMid, zMid],
    [xMid, z1],
    [x1, z1],
    [x1, zMid],
    [x1, z0],
  ];
  return [outer, left, right];
}

function boatLoop(water) {
  const xs = water.cells.map(([cx]) => cx);
  const zs = water.cells.map(([, cz]) => cz);
  const minCx = Math.min(...xs);
  const maxCx = Math.max(...xs);
  const minCz = Math.min(...zs);
  const maxCz = Math.max(...zs);
  const xMin = cellCenter(minCx);
  const xMax = cellCenter(maxCx);
  const zMin = cellCenter(minCz);
  const zMax = cellCenter(maxCz);
  const xMid = (xMin + xMax) / 2;
  const zMid = (zMin + zMax) / 2;
  return [
    [xMin, zMin],
    [xMid, zMin],
    [xMax, zMin],
    [xMax, zMid],
    [xMax, zMax],
    [xMid, zMax],
    [xMin, zMax],
    [xMin, zMid],
  ];
}

function makeVehicles(routeKind, count, rng, nextVehicleId, speedRange) {
  const vehicles = [];
  const base = rng.range(0, 1);
  for (let i = 0; i < count; i += 1) {
    const offset = (base + i / count + rng.range(0, 0.06)) % 1;
    vehicles.push({
      id: `v${String(nextVehicleId.value).padStart(3, '0')}`,
      kind: routeKind,
      offset,
      speed: rng.range(speedRange[0], speedRange[1]),
      color: rng.pick(palette.cars),
    });
    nextVehicleId.value += 1;
  }
  return vehicles;
}

export function generateTraffic(state, water, roads, districts, rng) {
  const ring = findRing(roads);
  if (!ring) throw new Error('plaza ring missing before traffic routes');
  const loops = carLoops(ring, water.bridge.axis);
  const routeSpecs = loops.map((points) => ({
    kind: 'car',
    points,
    loop: true,
    vehicleCount: rng.int(2, 3),
    speedRange: [0.03, 0.06],
  }));
  routeSpecs.push({
    kind: 'boat',
    points: boatLoop(water),
    loop: true,
    vehicleCount: rng.int(2, 3),
    speedRange: [0.012, 0.025],
  });

  const nextVehicleId = { value: 0 };
  const routes = routeSpecs.map((route, index) => ({
    id: `r${index}`,
    points: route.points,
    loop: route.loop,
    vehicles: makeVehicles(
      route.kind,
      route.vehicleCount,
      rng,
      nextVehicleId,
      route.speedRange,
    ),
  }));
  const traffic = { routes };
  state.traffic = traffic;
  return traffic;
}
