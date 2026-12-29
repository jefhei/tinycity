/** Road ribbons with kerbs and the single bridge spanning the river. */
import * as THREE from 'three';
import palette from '../data/palette.js';
import { FlatMeshBuilder, flatMaterial } from './geometry.js';

const ROAD_Y = 0.024;

function roadQuad(builder, road, width, y, color) {
  const [a, b] = road.points;
  const horizontal = a[1] === b[1];
  const half = width / 2;
  if (horizontal) {
    const x0 = Math.min(a[0], b[0]);
    const x1 = Math.max(a[0], b[0]);
    const z0 = a[1] - half;
    const z1 = a[1] + half;
    builder.addQuad(
      [
        [x0, y, z0],
        [x0, y, z1],
        [x1, y, z1],
        [x1, y, z0],
      ],
      color,
    );
  } else {
    const z0 = Math.min(a[1], b[1]);
    const z1 = Math.max(a[1], b[1]);
    const x0 = a[0] - half;
    const x1 = a[0] + half;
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
}

function addRoads(builder, roads) {
  for (const road of roads) {
    roadQuad(builder, road, road.width + 0.36, 0.012, palette.kerb);
    roadQuad(builder, road, road.width, ROAD_Y, palette.road);
  }
}

function addBridge(builder, bridge, mainRoadWidth) {
  const length = bridge.xMax - bridge.xMin;
  const centerX = (bridge.xMin + bridge.xMax) / 2;
  const centerZ = bridge.z;
  const deckTop = 0.03;
  const deckThickness = 0.3;
  const deckY = deckTop - deckThickness / 2;

  builder.addBox(length, deckThickness, bridge.width, centerX, deckY, centerZ, palette.kerb);
  const halfRoad = mainRoadWidth / 2;
  builder.addQuad(
    [
      [bridge.xMin, deckTop + 0.008, centerZ - halfRoad],
      [bridge.xMin, deckTop + 0.008, centerZ + halfRoad],
      [bridge.xMax, deckTop + 0.008, centerZ + halfRoad],
      [bridge.xMax, deckTop + 0.008, centerZ - halfRoad],
    ],
    palette.road,
  );

  const deckBottom = deckTop - deckThickness;
  const pierY = (deckBottom - 1.35) / 2;
  const pierHeight = deckBottom - -1.35;
  for (const fraction of [0.25, 0.75]) {
    const x = bridge.xMin + length * fraction;
    builder.addBox(0.55, pierHeight, bridge.width - 0.5, x, pierY, centerZ, palette.rock.dark);
  }

  const railZ = bridge.width / 2 - 0.09;
  const railY = deckTop + 0.26;
  const postY = deckTop + 0.25;
  const postHeight = 0.5;
  const postCount = Math.max(3, Math.round(length / 1.05) + 1);
  for (let side = -1; side <= 1; side += 2) {
    const z = centerZ + side * railZ;
    builder.addBox(length, 0.09, 0.09, centerX, railY + 0.25, z, palette.kerb);
    for (let i = 0; i < postCount; i += 1) {
      const x = bridge.xMin + (length * i) / (postCount - 1);
      builder.addBox(0.1, postHeight, 0.1, x, postY, z, palette.kerb);
    }
  }
}

export function buildRoads(spec) {
  const builder = new FlatMeshBuilder();
  addRoads(builder, spec.roads);
  const mainRoad = spec.roads.find((road) => road.kind === 'street');
  addBridge(builder, spec.water.bridge, mainRoad?.width ?? 2.4);
  const geometry = builder.build();
  const mesh = new THREE.Mesh(geometry, flatMaterial());
  mesh.name = 'roads';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
