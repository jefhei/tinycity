/** Floating 48x48x5 tile: grass top, quay walls, faceted strata sides, underside. */
import * as THREE from 'three';
import palette from '../data/palette.js';
import { FlatMeshBuilder, flatMaterial } from './geometry.js';

const SIDE_SEGMENTS = 12;
const HALF = 24;
const DEFAULT_WATER_DEPTH = 0.8;

const SIDE_LAYERS = [
  { y: 0, half: 24 },
  { y: -0.55, half: 24.12 },
  { y: -1.3, half: 23.95 },
  { y: -2.1, half: 24.08 },
  { y: -2.9, half: 23.85 },
  { y: -3.8, half: 23.55 },
  { y: -4.6, half: 22.95 },
  { y: -5, half: 22.6 },
];

function hash01(value) {
  const x = Math.sin(value * 12.9898 + 78.233) * 43758.5453;
  return Math.abs(x - Math.floor(x));
}

function grassColor(cx, cz, offset) {
  return hash01(cx * 3.1 + cz * 7.7 + offset) < 0.3 ? palette.meadowDark : palette.grass;
}

function strataColor(side, layer, segment) {
  const value = hash01(side * 13.7 + layer * 5.3 + segment * 2.1);
  if (value < 0.12) return palette.sand;
  return value < 0.56 ? palette.rock.light : palette.rock.dark;
}

function addGrassTop(builder, waterSet) {
  for (let cz = 0; cz < 24; cz += 1) {
    for (let cx = 0; cx < 24; cx += 1) {
      if (waterSet.has(`${cx},${cz}`)) continue;
      const x0 = -HALF + cx * 2;
      const x1 = x0 + 2;
      const z0 = -HALF + cz * 2;
      const z1 = z0 + 2;
      builder.addTriangle(
        [
          [x0, 0, z0],
          [x0, 0, z1],
          [x1, 0, z1],
        ],
        grassColor(cx, cz, 0),
      );
      builder.addTriangle(
        [
          [x0, 0, z0],
          [x1, 0, z1],
          [x1, 0, z0],
        ],
        grassColor(cx, cz, 1.7),
      );
    }
  }
}

function addQuayWalls(builder, waterSet, depth) {
  for (const [cx, cz] of waterSet.values()) {
    const x0 = -HALF + cx * 2;
    const z0 = -HALF + cz * 2;
    const x1 = x0 + 2;
    const z1 = z0 + 2;
    const color = palette.kerb;
    const isLand = (nx, nz) =>
      nx >= 0 && nx < 24 && nz >= 0 && nz < 24 && !waterSet.has(`${nx},${nz}`);
    if (isLand(cx - 1, cz)) {
      builder.addQuad(
        [
          [x0, 0, z0],
          [x0, 0, z1],
          [x0, -depth, z1],
          [x0, -depth, z0],
        ],
        color,
      );
    }
    if (isLand(cx + 1, cz)) {
      builder.addQuad(
        [
          [x1, 0, z1],
          [x1, 0, z0],
          [x1, -depth, z0],
          [x1, -depth, z1],
        ],
        color,
      );
    }
    if (isLand(cx, cz - 1)) {
      builder.addQuad(
        [
          [x1, 0, z0],
          [x0, 0, z0],
          [x0, -depth, z0],
          [x1, -depth, z0],
        ],
        color,
      );
    }
    if (isLand(cx, cz + 1)) {
      builder.addQuad(
        [
          [x0, 0, z1],
          [x1, 0, z1],
          [x1, -depth, z1],
          [x0, -depth, z1],
        ],
        color,
      );
    }
  }
}

function addSideQuad(builder, side, t0, t1, layerTop, layerBottom, color) {
  const { half: halfTop, y: yTop } = layerTop;
  const { half: halfBottom, y: yBottom } = layerBottom;
  if (side === 0) {
    const xa = t0 * halfTop;
    const xb = t1 * halfTop;
    const xaB = t0 * halfBottom;
    const xbB = t1 * halfBottom;
    builder.addQuad(
      [
        [xa, yTop, -halfTop],
        [xb, yTop, -halfTop],
        [xbB, yBottom, -halfBottom],
        [xaB, yBottom, -halfBottom],
      ],
      color,
    );
  } else if (side === 1) {
    const xa = t0 * halfTop;
    const xb = t1 * halfTop;
    const xaB = t0 * halfBottom;
    const xbB = t1 * halfBottom;
    builder.addQuad(
      [
        [xb, yTop, halfTop],
        [xa, yTop, halfTop],
        [xaB, yBottom, halfBottom],
        [xbB, yBottom, halfBottom],
      ],
      color,
    );
  } else if (side === 2) {
    const za = t0 * halfTop;
    const zb = t1 * halfTop;
    const zaB = t0 * halfBottom;
    const zbB = t1 * halfBottom;
    builder.addQuad(
      [
        [halfTop, yTop, za],
        [halfTop, yTop, zb],
        [halfBottom, yBottom, zbB],
        [halfBottom, yBottom, zaB],
      ],
      color,
    );
  } else {
    const za = t0 * halfTop;
    const zb = t1 * halfTop;
    const zaB = t0 * halfBottom;
    const zbB = t1 * halfBottom;
    builder.addQuad(
      [
        [-halfTop, yTop, zb],
        [-halfTop, yTop, za],
        [-halfBottom, yBottom, zaB],
        [-halfBottom, yBottom, zbB],
      ],
      color,
    );
  }
}

function addSides(builder) {
  for (let side = 0; side < 4; side += 1) {
    for (let layer = 0; layer < SIDE_LAYERS.length - 1; layer += 1) {
      const layerTop = SIDE_LAYERS[layer];
      const layerBottom = SIDE_LAYERS[layer + 1];
      for (let segment = 0; segment < SIDE_SEGMENTS; segment += 1) {
        const t0 = -1 + (segment * 2) / SIDE_SEGMENTS;
        const t1 = -1 + ((segment + 1) * 2) / SIDE_SEGMENTS;
        addSideQuad(
          builder,
          side,
          t0,
          t1,
          layerTop,
          layerBottom,
          strataColor(side, layer, segment),
        );
      }
    }
  }
}

function addUnderside(builder) {
  const bottom = SIDE_LAYERS[SIDE_LAYERS.length - 1];
  const half = bottom.half;
  const y = bottom.y;
  const perimeter = [];
  for (let i = 0; i < SIDE_SEGMENTS; i += 1) {
    const t = -1 + (i * 2) / SIDE_SEGMENTS;
    perimeter.push([t * half, y, -half]);
  }
  for (let i = 0; i < SIDE_SEGMENTS; i += 1) {
    const t = -1 + (i * 2) / SIDE_SEGMENTS;
    perimeter.push([half, y, t * half]);
  }
  for (let i = 0; i < SIDE_SEGMENTS; i += 1) {
    const t = -1 + (i * 2) / SIDE_SEGMENTS;
    perimeter.push([-t * half, y, half]);
  }
  for (let i = 0; i < SIDE_SEGMENTS; i += 1) {
    const t = -1 + (i * 2) / SIDE_SEGMENTS;
    perimeter.push([-half, y, -t * half]);
  }
  const center = [0, y - 0.45, 0];
  for (let i = 0; i < perimeter.length; i += 1) {
    const a = perimeter[i];
    const b = perimeter[(i + 1) % perimeter.length];
    const color = hash01(i * 4.3) < 0.5 ? palette.rock.dark : palette.rock.light;
    builder.addTriangle([a, b, center], color);
  }
}

export function buildTile(spec) {
  const builder = new FlatMeshBuilder();
  const waterSet = new Map(
    spec.water.cells.map(([cx, cz]) => [`${cx},${cz}`, [cx, cz]]),
  );
  addGrassTop(builder, waterSet);
  addQuayWalls(builder, waterSet, spec.water.depth ?? DEFAULT_WATER_DEPTH);
  addSides(builder);
  addUnderside(builder);
  const geometry = builder.build();
  const mesh = new THREE.Mesh(geometry, flatMaterial());
  mesh.name = 'tile';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function build(spec, ctx = {}) {
  const mesh = buildTile(spec);
  const group = new THREE.Group();
  group.name = 'tile-kit';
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
