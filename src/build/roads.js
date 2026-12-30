/** Road ribbons with kerbs, plaza paving and the single detailed bridge. */
import * as THREE from 'three';
import palette from '../data/palette.js';
import { FlatMeshBuilder, flatMaterial } from './geometry.js';

const KERB_EXTRA = 0.36;
const PLAZA_Y = 0.006;
const KERB_Y = 0.012;
const ROAD_Y = 0.024;
const DECK_TOP = 0.03;
const DECK_THICKNESS = 0.3;
const BRIDGE_ROAD_Y = DECK_TOP + 0.008;
const PIER_BOTTOM = -1.35;
const RAIL_BEAM_Y = DECK_TOP + 0.26 + 0.25;
const POST_Y = DECK_TOP + 0.25;
const POST_HEIGHT = 0.5;

function addTopQuad(builder, x0, z0, x1, z1, y, color) {
  builder.addQuad(
    [
      [x0, y, z0],
      [x0, y, z1],
      [x1, y, z1],
      [x1, y, z0],
    ],
    color,
  );
}

function addRibbonSegment(builder, a, b, width, y, color) {
  const half = width / 2;
  if (a[1] === b[1]) {
    const x0 = Math.min(a[0], b[0]);
    const x1 = Math.max(a[0], b[0]);
    addTopQuad(builder, x0, a[1] - half, x1, a[1] + half, y, color);
    return;
  }
  const z0 = Math.min(a[1], b[1]);
  const z1 = Math.max(a[1], b[1]);
  addTopQuad(builder, a[0] - half, z0, a[0] + half, z1, y, color);
}

function addVertexPatch(builder, x, z, width, y, color) {
  const half = width / 2;
  addTopQuad(builder, x - half, z - half, x + half, z + half, y, color);
}

function isClosed(points) {
  if (points.length < 5) return false;
  const first = points[0];
  const last = points[points.length - 1];
  return first[0] === last[0] && first[1] === last[1];
}

function addRoadRibbon(builder, road) {
  const kerbWidth = road.width + KERB_EXTRA;
  for (let i = 0; i < road.points.length - 1; i += 1) {
    const a = road.points[i];
    const b = road.points[i + 1];
    addRibbonSegment(builder, a, b, kerbWidth, KERB_Y, palette.kerb);
    addRibbonSegment(builder, a, b, road.width, ROAD_Y, palette.road);
  }

  const vertices = isClosed(road.points)
    ? road.points.slice(0, -1)
    : road.points;
  for (const [x, z] of vertices) {
    addVertexPatch(builder, x, z, kerbWidth, KERB_Y, palette.kerb);
    addVertexPatch(builder, x, z, road.width, ROAD_Y, palette.road);
  }
}

function findPlazaRing(roads) {
  return roads.find(
    (road) =>
      road.kind === 'street' &&
      road.points.length >= 5 &&
      isClosed(road.points),
  );
}

function addPlazaPaving(builder, roads) {
  const ring = findPlazaRing(roads);
  if (!ring) return;

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of ring.points.slice(0, -1)) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }

  const half = ring.width / 2;
  const x0 = minX + half;
  const x1 = maxX - half;
  const z0 = minZ + half;
  const z1 = maxZ - half;
  if (x1 - x0 < 0.2 || z1 - z0 < 0.2) return;

  const cols = Math.max(1, Math.round((x1 - x0) / 2));
  const rows = Math.max(1, Math.round((z1 - z0) / 2));
  const tileW = (x1 - x0) / cols;
  const tileD = (z1 - z0) / rows;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const xA = x0 + col * tileW;
      const zA = z0 + row * tileD;
      const color = (row + col) % 2 === 0 ? palette.paving : palette.sand;
      addTopQuad(builder, xA, zA, xA + tileW, zA + tileD, PLAZA_Y, color);
    }
  }
}

function addBridge(builder, road) {
  const [a, b] = road.points;
  if (!a || !b) return;
  const horizontal = a[1] === b[1];
  const minX = Math.min(a[0], b[0]);
  const maxX = Math.max(a[0], b[0]);
  const minZ = Math.min(a[1], b[1]);
  const maxZ = Math.max(a[1], b[1]);
  const length = horizontal ? maxX - minX : maxZ - minZ;
  if (!(length > 0)) return;

  const centerX = (a[0] + b[0]) / 2;
  const centerZ = (a[1] + b[1]) / 2;
  const deckWidth = road.width + 0.6;
  const deckY = DECK_TOP - DECK_THICKNESS / 2;
  const roadHalf = road.width / 2;

  if (horizontal) {
    builder.addBox(
      length,
      DECK_THICKNESS,
      deckWidth,
      centerX,
      deckY,
      centerZ,
      palette.kerb,
    );
    addTopQuad(
      builder,
      minX,
      centerZ - roadHalf,
      maxX,
      centerZ + roadHalf,
      BRIDGE_ROAD_Y,
      palette.road,
    );
  } else {
    builder.addBox(
      deckWidth,
      DECK_THICKNESS,
      length,
      centerX,
      deckY,
      centerZ,
      palette.kerb,
    );
    addTopQuad(
      builder,
      centerX - roadHalf,
      minZ,
      centerX + roadHalf,
      maxZ,
      BRIDGE_ROAD_Y,
      palette.road,
    );
  }

  const deckBottom = DECK_TOP - DECK_THICKNESS;
  const pierHeight = deckBottom - PIER_BOTTOM;
  const pierY = (deckBottom + PIER_BOTTOM) / 2;
  for (const fraction of [0.25, 0.75]) {
    if (horizontal) {
      const x = minX + length * fraction;
      builder.addBox(
        0.55,
        pierHeight,
        deckWidth - 0.5,
        x,
        pierY,
        centerZ,
        palette.rock.dark,
      );
    } else {
      const z = minZ + length * fraction;
      builder.addBox(
        deckWidth - 0.5,
        pierHeight,
        0.55,
        centerX,
        pierY,
        z,
        palette.rock.dark,
      );
    }
  }

  const railOffset = deckWidth / 2 - 0.09;
  const postCount = Math.max(3, Math.round(length / 1.05) + 1);
  for (let side = -1; side <= 1; side += 2) {
    if (horizontal) {
      const z = centerZ + side * railOffset;
      builder.addBox(
        length,
        0.09,
        0.09,
        centerX,
        RAIL_BEAM_Y,
        z,
        palette.kerb,
      );
      for (let i = 0; i < postCount; i += 1) {
        const x = minX + (length * i) / (postCount - 1);
        builder.addBox(0.1, POST_HEIGHT, 0.1, x, POST_Y, z, palette.kerb);
      }
    } else {
      const x = centerX + side * railOffset;
      builder.addBox(
        0.09,
        0.09,
        length,
        x,
        RAIL_BEAM_Y,
        centerZ,
        palette.kerb,
      );
      for (let i = 0; i < postCount; i += 1) {
        const z = minZ + (length * i) / (postCount - 1);
        builder.addBox(0.1, POST_HEIGHT, 0.1, x, POST_Y, z, palette.kerb);
      }
    }
  }
}

function collectRoads(spec) {
  const roads = Array.isArray(spec.roads) ? [...spec.roads] : [];
  if (
    !roads.some((road) => road.kind === 'bridge') &&
    spec.water &&
    spec.water.bridge
  ) {
    const bridge = spec.water.bridge;
    if (
      Number.isFinite(bridge.xMin) &&
      Number.isFinite(bridge.xMax) &&
      Number.isFinite(bridge.z)
    ) {
      roads.push({
        id: 'bridge-legacy',
        kind: 'bridge',
        width: bridge.width ?? 2.4,
        points: [
          [bridge.xMin, bridge.z],
          [bridge.xMax, bridge.z],
        ],
      });
    }
  }
  return roads;
}

export function buildRoads(spec) {
  const builder = new FlatMeshBuilder();
  const roads = collectRoads(spec);
  for (const road of roads) {
    if (road.kind === 'bridge') continue;
    addRoadRibbon(builder, road);
  }
  addPlazaPaving(builder, roads);
  for (const road of roads) {
    if (road.kind === 'bridge') addBridge(builder, road);
  }
  const geometry = builder.build();
  const mesh = new THREE.Mesh(geometry, flatMaterial());
  mesh.name = 'roads';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function build(spec, ctx = {}) {
  const mesh = buildRoads(spec);
  const group = new THREE.Group();
  group.name = 'roads-kit';
  group.add(mesh);
  let disposed = false;
  return {
    group,
    mesh,
    dispose() {
      if (disposed) return;
      disposed = true;
      mesh.geometry?.dispose();
      mesh.material?.dispose();
      group.remove(mesh);
    },
  };
}
