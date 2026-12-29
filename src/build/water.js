/** River surface and foam edges filling the tile's water cells. */
import * as THREE from 'three';
import palette from '../data/palette.js';
import { FlatMeshBuilder, flatMaterial } from './geometry.js';

const HALF = 24;

function hash01(value) {
  const x = Math.sin(value * 12.9898 + 78.233) * 43758.5453;
  return Math.abs(x - Math.floor(x));
}

function addWaterTop(builder, cells, depth) {
  const waterSet = new Set(cells.map(([cx, cz]) => `${cx},${cz}`));
  const isLand = (nx, nz) =>
    nx >= 0 && nx < 24 && nz >= 0 && nz < 24 && !waterSet.has(`${nx},${nz}`);
  const y = -depth;
  for (const [cx, cz] of cells) {
    const x0 = -HALF + cx * 2;
    const z0 = -HALF + cz * 2;
    const x1 = x0 + 2;
    const z1 = z0 + 2;
    const colorA =
      hash01(cx * 4.7 + cz * 9.1) < 0.28 ? palette.water.deep : palette.water.surface;
    const colorB =
      hash01(cx * 2.3 + cz * 6.5 + 3.7) < 0.22 ? palette.water.deep : palette.water.surface;
    builder.addTriangle(
      [
        [x0, y, z0],
        [x0, y, z1],
        [x1, y, z1],
      ],
      colorA,
    );
    builder.addTriangle(
      [
        [x0, y, z0],
        [x1, y, z1],
        [x1, y, z0],
      ],
      colorB,
    );

    const foamY = y + 0.008;
    const foam = 0.11;
    if (isLand(cx - 1, cz)) {
      builder.addQuad(
        [
          [x0, foamY, z0],
          [x0, foamY, z1],
          [x0 + foam, foamY, z1],
          [x0 + foam, foamY, z0],
        ],
        palette.water.foam,
      );
    }
    if (isLand(cx + 1, cz)) {
      builder.addQuad(
        [
          [x1 - foam, foamY, z0],
          [x1 - foam, foamY, z1],
          [x1, foamY, z1],
          [x1, foamY, z0],
        ],
        palette.water.foam,
      );
    }
    if (isLand(cx, cz - 1)) {
      builder.addQuad(
        [
          [x0, foamY, z0],
          [x0, foamY, z0 + foam],
          [x1, foamY, z0 + foam],
          [x1, foamY, z0],
        ],
        palette.water.foam,
      );
    }
    if (isLand(cx, cz + 1)) {
      builder.addQuad(
        [
          [x0, foamY, z1 - foam],
          [x0, foamY, z1],
          [x1, foamY, z1],
          [x1, foamY, z1 - foam],
        ],
        palette.water.foam,
      );
    }
  }
}

export function buildWater(spec) {
  const builder = new FlatMeshBuilder();
  addWaterTop(builder, spec.water.cells, spec.water.depth);
  const geometry = builder.build();
  const mesh = new THREE.Mesh(geometry, flatMaterial());
  mesh.name = 'water';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}
