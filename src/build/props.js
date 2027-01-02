/** Vegetation, streetlamps, parked cars and builder-derived park hedges. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import palette from '../data/palette.js';
import { createRng } from '../core/rng.js';
import { footprintBox, pointOnRoad } from '../generate/buildings.js';
import { GRID, cellCenter, inGrid } from '../generate/tile.js';
import { FlatMeshBuilder, colorOf, flatMaterial } from './geometry.js';

const HEDGE_TARGET = 10;

function makeFrame(anchor) {
  const angle = (anchor.rotation * Math.PI) / 180;
  return {
    angle,
    cos: Math.cos(angle),
    sin: Math.sin(angle),
  };
}

function toWorld(anchor, frame, x, y, z) {
  return [
    anchor.x + x * frame.cos + z * frame.sin,
    y,
    anchor.z - x * frame.sin + z * frame.cos,
  ];
}

function addLocalBox(
  builder,
  anchor,
  frame,
  width,
  height,
  depth,
  x,
  y,
  z,
  color,
  rotations = {},
) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  if (rotations.rx) geometry.rotateX(rotations.rx);
  if (rotations.ry) geometry.rotateY(rotations.ry);
  if (rotations.rz) geometry.rotateZ(rotations.rz);
  geometry.translate(x, y, z);
  if (frame.angle) geometry.rotateY(frame.angle);
  geometry.translate(anchor.x, 0, anchor.z);
  builder.add(geometry, color);
}

function mergeParts(parts) {
  const normalized = parts.map((geometry) => {
    const prepared = geometry.index ? geometry.toNonIndexed() : geometry;
    if (prepared !== geometry) geometry.dispose();
    prepared.deleteAttribute('uv');
    if (!prepared.getAttribute('normal')) prepared.computeVertexNormals();
    return prepared;
  });
  const merged = mergeGeometries(normalized, false);
  for (const geometry of normalized) geometry.dispose();
  if (!merged) throw new Error('failed to merge prop geometry');
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

function collectProps(spec, kind) {
  if (!Array.isArray(spec.props)) return [];
  return spec.props.filter((prop) => prop && prop.kind === kind);
}

function deriveHedges(spec) {
  const parkSet = new Set();
  const parkCells = [];
  for (const district of spec.districts ?? []) {
    if (!district || district.kind !== 'park' || !Array.isArray(district.cells)) {
      continue;
    }
    for (const [cx, cz] of district.cells) {
      parkSet.add(cz * GRID + cx);
      parkCells.push([cx, cz]);
    }
  }
  if (!parkCells.length) return [];

  const waterSet = new Set(
    (spec.water?.cells ?? []).map(([cx, cz]) => cz * GRID + cx),
  );
  const roads = spec.roads ?? [];
  const buildingBoxes = (spec.buildings ?? []).map(footprintBox);
  const propPoints = (spec.props ?? []).map((prop) => ({
    x: prop.x,
    z: prop.z,
  }));
  const candidates = [];

  for (const [cx, cz] of parkCells) {
    if (waterSet.has(cz * GRID + cx)) continue;
    const x = cellCenter(cx);
    const z = cellCenter(cz);
    if (Math.abs(x) > 21.8 || Math.abs(z) > 21.8) continue;
    const parkAt = (nx, nz) =>
      inGrid(nx, nz) && parkSet.has(nz * GRID + nx);
    const west = parkAt(cx - 1, cz);
    const east = parkAt(cx + 1, cz);
    const north = parkAt(cx, cz - 1);
    const south = parkAt(cx, cz + 1);
    const boundaryX = !west || !east;
    const boundaryZ = !north || !south;
    if (!boundaryX && !boundaryZ) continue;
    if (pointOnRoad(x, z, roads, 0.55)) continue;

    let blocked = false;
    for (const box of buildingBoxes) {
      if (
        x > box.x0 - 0.75 &&
        x < box.x1 + 0.75 &&
        z > box.z0 - 0.75 &&
        z < box.z1 + 0.75
      ) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    for (const point of propPoints) {
      if (Math.hypot(point.x - x, point.z - z) < 0.68) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    const rotation = boundaryX && !boundaryZ ? Math.PI / 2 : 0;
    candidates.push({ x, z, rotation });
  }

  candidates.sort((a, b) => a.z - b.z || a.x - b.x);
  const rng = createRng((((spec.seed ?? 0) >>> 0) ^ 0x51ed270b) >>> 0);
  return rng.shuffle(candidates).slice(0, HEDGE_TARGET);
}

export function build(spec, ctx = {}) {
  const group = new THREE.Group();
  group.name = 'props-kit';
  const meshes = [];
  const geometries = new Set();
  const materials = new Set();
  const addMesh = (mesh) => {
    meshes.push(mesh);
    geometries.add(mesh.geometry);
    materials.add(mesh.material);
    group.add(mesh);
  };
  let lampMaterial = null;

  const roundTrees = collectProps(spec, 'tree');
  if (roundTrees.length) {
    const trunkGeometry = new THREE.CylinderGeometry(0.07, 0.11, 0.66, 6);
    trunkGeometry.translate(0, 0.33, 0);
    const canopyGeometry = new THREE.IcosahedronGeometry(0.62, 1);
    canopyGeometry.scale(1, 1.08, 1);
    canopyGeometry.translate(0, 1.18, 0);
    const trunkMaterial = new THREE.MeshLambertMaterial({
      color: colorOf(palette.rock.dark).clone(),
      flatShading: true,
    });
    const canopyMaterial = new THREE.MeshLambertMaterial({ flatShading: true });
    const trunkMesh = new THREE.InstancedMesh(
      trunkGeometry,
      trunkMaterial,
      roundTrees.length,
    );
    const canopyMesh = new THREE.InstancedMesh(
      canopyGeometry,
      canopyMaterial,
      roundTrees.length,
    );
    trunkMesh.name = 'tree-trunks';
    canopyMesh.name = 'tree-canopies';
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    canopyMesh.castShadow = true;
    canopyMesh.receiveShadow = true;
    trunkMesh.frustumCulled = false;
    canopyMesh.frustumCulled = false;
    const dummy = new THREE.Object3D();
    roundTrees.forEach((prop, index) => {
      const scale = 0.9 + (prop.variant % 3) * 0.14;
      dummy.position.set(prop.x, 0, prop.z);
      dummy.rotation.set(0, (prop.rotation * Math.PI) / 180, 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(index, dummy.matrix);
      canopyMesh.setMatrixAt(index, dummy.matrix);
      canopyMesh.setColorAt(
        index,
        colorOf(palette.trees[prop.variant % 2]).clone(),
      );
    });
    trunkMesh.instanceMatrix.needsUpdate = true;
    canopyMesh.instanceMatrix.needsUpdate = true;
    canopyMesh.instanceColor.needsUpdate = true;
    addMesh(trunkMesh);
    addMesh(canopyMesh);
  }

  const conifers = collectProps(spec, 'conifer');
  if (conifers.length) {
    const trunkGeometry = new THREE.CylinderGeometry(0.06, 0.09, 0.5, 6);
    trunkGeometry.translate(0, 0.25, 0);
    const lower = new THREE.ConeGeometry(0.5, 0.92, 6);
    lower.translate(0, 0.84, 0);
    const upper = new THREE.ConeGeometry(0.36, 0.68, 6);
    upper.translate(0, 1.24, 0);
    const canopyGeometry = mergeParts([lower, upper]);
    const trunkMaterial = new THREE.MeshLambertMaterial({
      color: colorOf(palette.rock.dark).clone(),
      flatShading: true,
    });
    const canopyMaterial = new THREE.MeshLambertMaterial({ flatShading: true });
    const trunkMesh = new THREE.InstancedMesh(
      trunkGeometry,
      trunkMaterial,
      conifers.length,
    );
    const canopyMesh = new THREE.InstancedMesh(
      canopyGeometry,
      canopyMaterial,
      conifers.length,
    );
    trunkMesh.name = 'conifer-trunks';
    canopyMesh.name = 'conifer-canopies';
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    canopyMesh.castShadow = true;
    canopyMesh.receiveShadow = true;
    trunkMesh.frustumCulled = false;
    canopyMesh.frustumCulled = false;
    const dummy = new THREE.Object3D();
    conifers.forEach((prop, index) => {
      const scale = 0.9 + (prop.variant % 3) * 0.14;
      dummy.position.set(prop.x, 0, prop.z);
      dummy.rotation.set(0, (prop.rotation * Math.PI) / 180, 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(index, dummy.matrix);
      canopyMesh.setMatrixAt(index, dummy.matrix);
      canopyMesh.setColorAt(index, colorOf(palette.trees[2]).clone());
    });
    trunkMesh.instanceMatrix.needsUpdate = true;
    canopyMesh.instanceMatrix.needsUpdate = true;
    canopyMesh.instanceColor.needsUpdate = true;
    addMesh(trunkMesh);
    addMesh(canopyMesh);
  }

  const lamps = collectProps(spec, 'lamp');
  if (lamps.length) {
    const postBuilder = new FlatMeshBuilder();
    const bulbPositions = [];
    for (const prop of lamps) {
      const frame = makeFrame(prop);
      const height = 2.0 + (prop.variant % 3) * 0.2;
      const postColor =
        prop.variant % 2 === 0 ? palette.roofs[4] : palette.modern.steel;
      addLocalBox(
        postBuilder,
        prop,
        frame,
        0.28,
        0.08,
        0.28,
        0,
        0.04,
        0,
        palette.rock.dark,
      );
      addLocalBox(
        postBuilder,
        prop,
        frame,
        0.09,
        height,
        0.09,
        0,
        height / 2,
        0,
        postColor,
      );
      addLocalBox(
        postBuilder,
        prop,
        frame,
        0.06,
        0.06,
        0.34,
        0,
        height - 0.05,
        0.15,
        postColor,
      );
      addLocalBox(
        postBuilder,
        prop,
        frame,
        0.2,
        0.1,
        0.2,
        0,
        height - 0.08,
        0.3,
        postColor,
      );
      const bulb = toWorld(prop, frame, 0, height - 0.16, 0.3);
      bulbPositions.push(bulb);
    }
    const postGeometry = postBuilder.build();
    const postMaterial = flatMaterial();
    const postMesh = new THREE.Mesh(postGeometry, postMaterial);
    postMesh.name = 'lamp-posts';
    postMesh.castShadow = true;
    postMesh.receiveShadow = true;
    addMesh(postMesh);

    const bulbGeometry = new THREE.IcosahedronGeometry(0.105, 0);
    lampMaterial = new THREE.MeshLambertMaterial({
      color: colorOf(palette.snow).clone(),
      emissive: colorOf(palette.glow).clone(),
      emissiveIntensity: 0,
      flatShading: true,
    });
    const bulbMesh = new THREE.InstancedMesh(
      bulbGeometry,
      lampMaterial,
      bulbPositions.length,
    );
    bulbMesh.name = 'lamp-bulbs';
    bulbMesh.castShadow = false;
    bulbMesh.receiveShadow = false;
    bulbMesh.frustumCulled = false;
    const dummy = new THREE.Object3D();
    bulbPositions.forEach(([x, y, z], index) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bulbMesh.setMatrixAt(index, dummy.matrix);
    });
    bulbMesh.instanceMatrix.needsUpdate = true;
    addMesh(bulbMesh);
  }

  const cars = collectProps(spec, 'car');
  if (cars.length) {
    const bodyParts = [
      new THREE.BoxGeometry(0.78, 0.16, 0.4).translate(0, 0.23, 0),
      new THREE.BoxGeometry(0.38, 0.16, 0.34).translate(-0.04, 0.39, 0),
    ];
    const trimParts = [];
    const wheelTemplate = new THREE.CylinderGeometry(0.085, 0.085, 0.09, 8);
    wheelTemplate.rotateX(Math.PI / 2);
    for (const x of [-0.24, 0.24]) {
      for (const z of [-0.21, 0.21]) {
        trimParts.push(wheelTemplate.clone().translate(x, 0.1, z));
      }
    }
    wheelTemplate.dispose();
    trimParts.push(
      new THREE.BoxGeometry(0.26, 0.1, 0.02).translate(-0.04, 0.4, 0.171),
      new THREE.BoxGeometry(0.26, 0.1, 0.02).translate(-0.04, 0.4, -0.171),
      new THREE.BoxGeometry(0.02, 0.1, 0.28).translate(0.15, 0.4, 0),
      new THREE.BoxGeometry(0.02, 0.1, 0.28).translate(-0.225, 0.4, 0),
    );
    const bodyGeometry = mergeParts(bodyParts);
    const trimGeometry = mergeParts(trimParts);
    const bodyMaterial = new THREE.MeshLambertMaterial({ flatShading: true });
    const trimMaterial = new THREE.MeshLambertMaterial({
      color: colorOf(palette.roofs[4]).clone(),
      flatShading: true,
    });
    const bodyMesh = new THREE.InstancedMesh(
      bodyGeometry,
      bodyMaterial,
      cars.length,
    );
    const trimMesh = new THREE.InstancedMesh(
      trimGeometry,
      trimMaterial,
      cars.length,
    );
    bodyMesh.name = 'parked-car-bodies';
    trimMesh.name = 'parked-car-trims';
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    trimMesh.castShadow = true;
    trimMesh.receiveShadow = true;
    bodyMesh.frustumCulled = false;
    trimMesh.frustumCulled = false;
    const dummy = new THREE.Object3D();
    cars.forEach((prop, index) => {
      dummy.position.set(prop.x, 0, prop.z);
      dummy.rotation.set(0, (prop.rotation * Math.PI) / 180, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bodyMesh.setMatrixAt(index, dummy.matrix);
      trimMesh.setMatrixAt(index, dummy.matrix);
      bodyMesh.setColorAt(
        index,
        colorOf(palette.cars[prop.variant % palette.cars.length]).clone(),
      );
    });
    bodyMesh.instanceMatrix.needsUpdate = true;
    trimMesh.instanceMatrix.needsUpdate = true;
    bodyMesh.instanceColor.needsUpdate = true;
    addMesh(bodyMesh);
    addMesh(trimMesh);
  }

  const hedges = deriveHedges(spec);
  if (hedges.length) {
    const hedgeBuilder = new FlatMeshBuilder();
    hedges.forEach((hedge, index) => {
      const mainColor = index % 2 === 0 ? palette.trees[1] : palette.trees[0];
      hedgeBuilder.addBox(
        1.0,
        0.44,
        0.4,
        hedge.x,
        0.22,
        hedge.z,
        mainColor,
        hedge.rotation,
      );
      hedgeBuilder.addBox(
        0.78,
        0.18,
        0.3,
        hedge.x,
        0.53,
        hedge.z,
        palette.trees[0],
        hedge.rotation,
      );
    });
    const hedgeGeometry = hedgeBuilder.build();
    const hedgeMesh = new THREE.Mesh(hedgeGeometry, flatMaterial());
    hedgeMesh.name = 'park-hedges';
    hedgeMesh.castShadow = true;
    hedgeMesh.receiveShadow = true;
    addMesh(hedgeMesh);
  }

  const stats = {
    trees: roundTrees.length,
    conifers: conifers.length,
    lamps: lamps.length,
    cars: cars.length,
    hedges: hedges.length,
    geometries: meshes.length,
  };
  let disposed = false;
  return {
    group,
    lampMaterial,
    stats,
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const geometry of geometries) geometry?.dispose();
      for (const material of materials) material?.dispose();
      for (const mesh of meshes) group.remove(mesh);
      geometries.clear();
      materials.clear();
      meshes.length = 0;
    },
  };
}
