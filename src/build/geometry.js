/** Helpers for merging many transformed, vertex-coloured low-poly parts. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const colorCache = new Map();

/** Palette hex -> linear THREE.Color, cached so vertex colours share objects. */
export function colorOf(hex) {
  let color = colorCache.get(hex);
  if (!color) {
    color = new THREE.Color(hex);
    colorCache.set(hex, color);
  }
  return color;
}

function paint(geometry, hex) {
  const color = colorOf(hex);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** Accumulates geometries with a single vertex-colour attribute, then merges. */
export class FlatMeshBuilder {
  constructor() {
    this.parts = [];
  }

  add(geometry, hex) {
    const prepared = geometry.index ? geometry.toNonIndexed() : geometry;
    if (prepared !== geometry) geometry.dispose();
    prepared.deleteAttribute('uv');
    if (!prepared.getAttribute('normal')) prepared.computeVertexNormals();
    paint(prepared, hex);
    this.parts.push(prepared);
    return prepared;
  }

  addBox(width, height, depth, x, y, z, hex, rotationY = 0) {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    if (rotationY) geometry.rotateY(rotationY);
    geometry.translate(x, y, z);
    return this.add(geometry, hex);
  }

  /** Four corners in counter-clockwise order as seen from the visible side. */
  addQuad(points, hex) {
    const [a, b, c, d] = points;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(
        new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]),
        3,
      ),
    );
    geometry.computeVertexNormals();
    return this.add(geometry, hex);
  }

  addTriangle(points, hex) {
    const [a, b, c] = points;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c]), 3),
    );
    geometry.computeVertexNormals();
    return this.add(geometry, hex);
  }

  build() {
    if (!this.parts.length) return null;
    const merged = mergeGeometries(this.parts, false);
    for (const part of this.parts) part.dispose();
    this.parts.length = 0;
    if (!merged) throw new Error('mergeGeometries failed');
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  }
}

export function flatMaterial() {
  return new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
  });
}
