/** Water plane with a stylised low-poly ripple shader, sky tint and foam edge. */
import * as THREE from 'three';
import palette from '../data/palette.js';
import { colorOf } from './geometry.js';

const HALF = 24;
const GRID = 24;
const CELL = 2;
const DEFAULT_WATER_DEPTH = 0.8;

const VERTEX_SHADER = `
  uniform float uTime;
  attribute float aFoam;
  varying vec3 vWorld;
  varying float vFoam;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    float wave =
      sin(position.x * 0.72 + position.z * 0.18 + uTime * 1.1) * 0.035 +
      sin(position.z * 0.94 - position.x * 0.15 - uTime * 0.8) * 0.035;
    worldPosition.y += wave * (1.0 - aFoam);
    vWorld = worldPosition.xyz;
    vFoam = aFoam;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uWater;
  uniform vec3 uDeep;
  uniform vec3 uSky;
  uniform vec3 uFoamColor;
  varying vec3 vWorld;
  varying float vFoam;

  void main() {
    float rippleA = sin(vWorld.x * 0.55 + vWorld.z * 0.32 + uTime * 0.95);
    float rippleB = sin(vWorld.x * 0.24 - vWorld.z * 0.68 - uTime * 0.7 + 1.7);
    float wave = clamp(rippleA * 0.5 + rippleB * 0.5, -1.0, 1.0) * 0.5 + 0.5;
    float band = floor(wave * 3.0) / 3.0;
    vec3 waterColor = mix(uDeep, uWater, 0.3 + band * 0.7);
    waterColor = mix(waterColor, uSky, 0.12 + 0.1 * band);
    vec3 color = mix(waterColor, uFoamColor, step(0.5, vFoam));
    gl_FragColor = vec4(color, 1.0);
  }
`;

function buildWaterGeometry(cells, depth) {
  const waterSet = new Set(cells.map(([cx, cz]) => `${cx},${cz}`));
  const isLand = (nx, nz) =>
    nx >= 0 && nx < GRID && nz >= 0 && nz < GRID && !waterSet.has(`${nx},${nz}`);
  const positions = [];
  const foam = [];
  const addVertex = (x, y, z, isFoam) => {
    positions.push(x, y, z);
    foam.push(isFoam ? 1 : 0);
  };
  const addTriangle = (a, b, c, isFoam) => {
    addVertex(a[0], a[1], a[2], isFoam);
    addVertex(b[0], b[1], b[2], isFoam);
    addVertex(c[0], c[1], c[2], isFoam);
  };
  const addQuad = (a, b, c, d, isFoam) => {
    addTriangle(a, b, c, isFoam);
    addTriangle(a, c, d, isFoam);
  };

  const y = -depth;
  for (const [cx, cz] of cells) {
    const x0 = -HALF + cx * CELL;
    const z0 = -HALF + cz * CELL;
    const x1 = x0 + CELL;
    const z1 = z0 + CELL;
    addTriangle(
      [x0, y, z0],
      [x0, y, z1],
      [x1, y, z1],
      false,
    );
    addTriangle(
      [x0, y, z0],
      [x1, y, z1],
      [x1, y, z0],
      false,
    );

    const foamY = y + 0.008;
    const foamWidth = 0.16;
    if (isLand(cx - 1, cz)) {
      addQuad(
        [x0, foamY, z0],
        [x0, foamY, z1],
        [x0 + foamWidth, foamY, z1],
        [x0 + foamWidth, foamY, z0],
        true,
      );
    }
    if (isLand(cx + 1, cz)) {
      addQuad(
        [x1 - foamWidth, foamY, z0],
        [x1 - foamWidth, foamY, z1],
        [x1, foamY, z1],
        [x1, foamY, z0],
        true,
      );
    }
    if (isLand(cx, cz - 1)) {
      addQuad(
        [x0, foamY, z0],
        [x0, foamY, z0 + foamWidth],
        [x1, foamY, z0 + foamWidth],
        [x1, foamY, z0],
        true,
      );
    }
    if (isLand(cx, cz + 1)) {
      addQuad(
        [x0, foamY, z1 - foamWidth],
        [x0, foamY, z1],
        [x1, foamY, z1],
        [x1, foamY, z1 - foamWidth],
        true,
      );
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute('aFoam', new THREE.Float32BufferAttribute(foam, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

export function buildWater(spec) {
  const depth = spec.water.depth ?? DEFAULT_WATER_DEPTH;
  const geometry = buildWaterGeometry(spec.water.cells, depth);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWater: { value: colorOf(palette.water.surface).clone() },
      uDeep: { value: colorOf(palette.water.deep).clone() },
      uSky: { value: colorOf(palette.sky.day.top).clone() },
      uFoamColor: { value: colorOf(palette.water.foam).clone() },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    side: THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'water';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

export function build(spec, ctx = {}) {
  const mesh = buildWater(spec);
  const group = new THREE.Group();
  group.name = 'water-kit';
  group.add(mesh);
  let disposed = false;
  return {
    group,
    mesh,
    update(dt) {
      if (disposed || !Number.isFinite(dt)) return;
      mesh.material.uniforms.uTime.value += dt;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      mesh.geometry?.dispose();
      mesh.material?.dispose();
      group.remove(mesh);
    },
  };
}
