/** Deterministic instanced low-poly cloud blobs below and around the tile. */
import * as THREE from 'three';
import palette from '../data/palette.js';
import { createRng } from '../core/rng.js';

const CLOUD_BLOBS = 40;
const CLUSTER_COUNT = 10;

function cloudMatrices(seed) {
  const rng = createRng(((seed >>> 0) ^ 0x9e3779b9) >>> 0);
  const clusters = [];
  for (let i = 0; i < CLUSTER_COUNT; i += 1) {
    const below = i < 6;
    const angle = (i / CLUSTER_COUNT) * Math.PI * 2 + rng.range(-0.25, 0.25);
    const radius = below ? rng.range(12, 34) : rng.range(38, 58);
    const y = below ? rng.range(-20, -12) : rng.range(-5, 6);
    clusters.push({
      angle,
      radius,
      y,
      scale: below ? rng.range(1.8, 3.0) : rng.range(2.2, 3.8),
    });
  }

  const dummy = new THREE.Object3D();
  const matrices = [];
  for (let i = 0; i < CLOUD_BLOBS; i += 1) {
    const cluster = clusters[i % CLUSTER_COUNT];
    const scale = cluster.scale * rng.range(0.7, 1.25);
    dummy.position.set(
      Math.cos(cluster.angle) * cluster.radius +
        rng.range(-1.3, 1.3) * cluster.scale,
      cluster.y + rng.range(-0.35, 0.35) * cluster.scale,
      Math.sin(cluster.angle) * cluster.radius +
        rng.range(-1.3, 1.3) * cluster.scale,
    );
    dummy.rotation.set(
      rng.range(0, Math.PI),
      rng.range(0, Math.PI),
      rng.range(0, Math.PI),
    );
    dummy.scale.set(
      scale * rng.range(0.9, 1.4),
      scale * rng.range(0.45, 0.8),
      scale * rng.range(0.9, 1.3),
    );
    dummy.updateMatrix();
    matrices.push(dummy.matrix.clone());
  }
  return matrices;
}

export function buildClouds(spec) {
  const geometry = new THREE.IcosahedronGeometry(1, 0);
  const material = new THREE.MeshLambertMaterial({
    color: palette.snow,
    flatShading: true,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, CLOUD_BLOBS);
  const matrices = cloudMatrices(spec.seed ?? 0);
  for (let i = 0; i < matrices.length; i += 1) {
    mesh.setMatrixAt(i, matrices[i]);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.name = 'clouds';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.userData.blobCount = CLOUD_BLOBS;
  return mesh;
}

export function build(spec, ctx = {}) {
  const mesh = buildClouds(spec);
  const group = new THREE.Group();
  group.name = 'clouds-kit';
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
