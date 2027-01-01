/** Modern district kit: set-back glazed blocks with rooftop units and antennae. */
import * as THREE from 'three';
import palette from '../data/palette.js';
import { createRng } from '../core/rng.js';
import { MODERN_FLOOR_HEIGHT } from '../generate/buildings.js';
import { FlatMeshBuilder, flatMaterial } from './geometry.js';
import { WindowBuilder, createWindowMaterial } from './windows.js';

const LIT_PROBABILITY = 0.9;
const WINDOW_BOTTOM = 0.54;
const WINDOW_HEIGHT = 0.92;
const PANE_MARGIN = 0.28;
const PANE_GAP = 0.07;
const TIER_INSETS = [0, 0.32, 0.58];
const LEDGE_OVERHANG = 0.12;

function makeFrame(building) {
  const angle = (building.rotation * Math.PI) / 180;
  return {
    angle,
    cos: Math.cos(angle),
    sin: Math.sin(angle),
  };
}

function toWorld(building, frame, x, y, z) {
  return [
    building.x + x * frame.cos + z * frame.sin,
    y,
    building.z - x * frame.sin + z * frame.cos,
  ];
}

function addLocalBox(
  builder,
  building,
  frame,
  width,
  height,
  depth,
  x,
  y,
  z,
  color,
) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  geometry.translate(x, y, z);
  if (frame.angle) geometry.rotateY(frame.angle);
  geometry.translate(building.x, 0, building.z);
  builder.add(geometry, color);
}

function collectModern(spec) {
  if (!Array.isArray(spec.buildings)) return [];
  return spec.buildings.filter(
    (building) => building && building.kind === 'modern',
  );
}

function addWindowBand(
  windowBuilder,
  building,
  frame,
  halfWidth,
  halfDepth,
  yBottom,
  rng,
) {
  const yTop = yBottom + WINDOW_HEIGHT;
  const addFace = (face) => {
    const halfSpan = face === 'front' || face === 'back' ? halfWidth : halfDepth;
    const span = halfSpan * 2 - PANE_MARGIN * 2;
    if (span <= 0.2) return;
    const paneCount = Math.max(2, Math.round(span / 0.72));
    const paneWidth = (span - PANE_GAP * (paneCount - 1)) / paneCount;
    if (!(paneWidth > 0.08)) return;
    for (let i = 0; i < paneCount; i += 1) {
      const start = -span / 2 + i * (paneWidth + PANE_GAP);
      const end = start + paneWidth;
      const lit = rng.chance(LIT_PROBABILITY);
      let points;
      if (face === 'front') {
        const z = halfDepth + 0.026;
        points = [
          [start, yBottom, z],
          [end, yBottom, z],
          [end, yTop, z],
          [start, yTop, z],
        ];
      } else if (face === 'back') {
        const z = -halfDepth - 0.026;
        points = [
          [end, yBottom, z],
          [start, yBottom, z],
          [start, yTop, z],
          [end, yTop, z],
        ];
      } else if (face === 'right') {
        const x = halfWidth + 0.026;
        points = [
          [x, yBottom, end],
          [x, yBottom, start],
          [x, yTop, start],
          [x, yTop, end],
        ];
      } else {
        const x = -halfWidth - 0.026;
        points = [
          [x, yBottom, start],
          [x, yBottom, end],
          [x, yTop, end],
          [x, yTop, start],
        ];
      }
      windowBuilder.addQuad(
        points.map(([x, y, z]) => toWorld(building, frame, x, y, z)),
        lit,
      );
    }
  };
  addFace('front');
  addFace('back');
  addFace('right');
  addFace('left');
}

function addEntrance(bodyBuilder, building, frame, depth, trimColor) {
  const frontZ = depth / 2;
  addLocalBox(
    bodyBuilder,
    building,
    frame,
    0.95,
    1.55,
    0.08,
    0,
    0.78,
    frontZ + 0.04,
    palette.roofs[4],
  );
  addLocalBox(
    bodyBuilder,
    building,
    frame,
    1.35,
    0.12,
    0.42,
    0,
    1.82,
    frontZ + 0.18,
    trimColor,
  );
}

function addRooftop(
  bodyBuilder,
  building,
  frame,
  topWidth,
  topDepth,
  roofTopY,
  trimColor,
  rng,
) {
  const usableWidth = Math.max(0.5, topWidth - 0.5);
  const unitCount = rng.int(1, 3);
  const unitGap = 0.14;
  const unitWidth = Math.max(
    0.32,
    Math.min(0.7, (usableWidth - unitGap * (unitCount - 1)) / unitCount),
  );
  const unitDepth = Math.max(0.35, Math.min(0.65, topDepth - 0.45));
  for (let i = 0; i < unitCount; i += 1) {
    const x =
      -usableWidth / 2 +
      unitWidth / 2 +
      i * (unitWidth + unitGap) +
      rng.range(-0.04, 0.04);
    const z = rng.range(-0.12, 0.12);
    const height = rng.range(0.38, 0.62);
    const unitColor = rng.chance(0.5)
      ? palette.modern.steel
      : palette.modern.concrete;
    addLocalBox(
      bodyBuilder,
      building,
      frame,
      unitWidth,
      height,
      unitDepth,
      x,
      roofTopY + height / 2,
      z,
      unitColor,
    );
    addLocalBox(
      bodyBuilder,
      building,
      frame,
      unitWidth * 0.55,
      0.06,
      unitDepth * 0.55,
      x,
      roofTopY + height + 0.03,
      z,
      palette.roofs[4],
    );
  }

  const antennaCount = rng.int(1, 2);
  const corners = [
    [-(topWidth / 2 - 0.2), -(topDepth / 2 - 0.18)],
    [topWidth / 2 - 0.2, -(topDepth / 2 - 0.18)],
    [-(topWidth / 2 - 0.2), topDepth / 2 - 0.18],
    [topWidth / 2 - 0.2, topDepth / 2 - 0.18],
  ];
  const startCorner = rng.int(0, 3);
  for (let i = 0; i < antennaCount; i += 1) {
    const [x, z] = corners[(startCorner + i * 2) % corners.length];
    const height = rng.range(1.7, 3.0);
    const mastColor = palette.roofs[4];
    addLocalBox(
      bodyBuilder,
      building,
      frame,
      0.07,
      height,
      0.07,
      x,
      roofTopY + height / 2,
      z,
      mastColor,
    );
    const crossY = roofTopY + height * 0.72;
    addLocalBox(
      bodyBuilder,
      building,
      frame,
      0.46,
      0.05,
      0.05,
      x,
      crossY,
      z,
      mastColor,
    );
    addLocalBox(
      bodyBuilder,
      building,
      frame,
      0.05,
      0.05,
      0.46,
      x,
      crossY,
      z,
      mastColor,
    );
  }
}

function addModernBlock(bodyBuilder, windowBuilder, building, index, spec) {
  const frame = makeFrame(building);
  const [width, depth] = building.footprint;
  const floors = building.floors;
  const seed =
    (((spec.seed ?? 0) >>> 0) ^ Math.imul(index + 1, 0x85ebca6b)) >>> 0;
  const rng = createRng(seed);
  const wallColor = building.palette.wall;
  const roofColor = building.palette.roof;
  const trimColor =
    wallColor === palette.modern.concrete
      ? palette.modern.steel
      : palette.modern.concrete;

  const lowerFloors = Math.max(1, Math.min(3, Math.floor(floors / 3)));
  const topFloors = Math.max(
    1,
    Math.min(2, floors - lowerFloors - 1),
  );
  const middleFloors = Math.max(0, floors - lowerFloors - topFloors);
  const tierFloors = [lowerFloors, middleFloors, topFloors];

  let floorOffset = 0;
  let topWidth = width;
  let topDepth = depth;
  for (let tier = 0; tier < tierFloors.length; tier += 1) {
    const tierFloorCount = tierFloors[tier];
    if (tierFloorCount <= 0) continue;
    const inset = TIER_INSETS[tier];
    const tierWidth = width - inset * 2;
    const tierDepth = depth - inset * 2;
    const tierHeight = tierFloorCount * MODERN_FLOOR_HEIGHT;
    const baseY = floorOffset * MODERN_FLOOR_HEIGHT;
    addLocalBox(
      bodyBuilder,
      building,
      frame,
      tierWidth,
      tierHeight,
      tierDepth,
      0,
      baseY + tierHeight / 2,
      0,
      wallColor,
    );
    for (let floor = 0; floor < tierFloorCount; floor += 1) {
      const yBottom =
        (floorOffset + floor) * MODERN_FLOOR_HEIGHT + WINDOW_BOTTOM;
      addWindowBand(
        windowBuilder,
        building,
        frame,
        tierWidth / 2,
        tierDepth / 2,
        yBottom,
        rng,
      );
    }
    if (tier < tierFloors.length - 1) {
      addLocalBox(
        bodyBuilder,
        building,
        frame,
        tierWidth + LEDGE_OVERHANG,
        0.14,
        tierDepth + LEDGE_OVERHANG,
        0,
        baseY + tierHeight - 0.07,
        0,
        trimColor,
      );
    } else {
      topWidth = tierWidth;
      topDepth = tierDepth;
    }
    floorOffset += tierFloorCount;
  }

  const totalHeight = floors * MODERN_FLOOR_HEIGHT;
  addLocalBox(
    bodyBuilder,
    building,
    frame,
    topWidth + LEDGE_OVERHANG,
    0.18,
    topDepth + LEDGE_OVERHANG,
    0,
    totalHeight + 0.09,
    0,
    roofColor,
  );
  addEntrance(bodyBuilder, building, frame, depth, trimColor);
  addRooftop(
    bodyBuilder,
    building,
    frame,
    topWidth,
    topDepth,
    totalHeight + 0.18,
    trimColor,
    rng,
  );
}

export function build(spec, ctx = {}) {
  const group = new THREE.Group();
  group.name = 'modern-kit';
  const blocks = collectModern(spec);
  if (!blocks.length) {
    return {
      group,
      windows: null,
      windowMaterial: null,
      stats: {
        blocks: 0,
        geometries: 0,
        windowMeshes: 0,
        windowQuads: 0,
        litWindows: 0,
      },
      dispose() {},
    };
  }

  const bodyBuilder = new FlatMeshBuilder();
  const ownsWindows = !ctx.windowSink;
  const windowBuilder = ctx.windowSink ?? new WindowBuilder();
  const quadsBefore = windowBuilder.quads;
  const litBefore = windowBuilder.litCount;
  blocks.forEach((building, index) => {
    addModernBlock(bodyBuilder, windowBuilder, building, index, spec);
  });
  const windowQuads = windowBuilder.quads - quadsBefore;
  const litWindows = windowBuilder.litCount - litBefore;

  const bodyGeometry = bodyBuilder.build();
  const bodyMesh = new THREE.Mesh(bodyGeometry, flatMaterial());
  bodyMesh.name = 'modern-body';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;

  let windowMesh = null;
  let windowMaterial = null;
  if (ownsWindows) {
    const windowGeometry = windowBuilder.build();
    windowMaterial = createWindowMaterial();
    windowMesh = new THREE.Mesh(windowGeometry, windowMaterial);
    windowMesh.name = 'modern-windows';
    windowMesh.castShadow = false;
    windowMesh.receiveShadow = false;
    group.add(bodyMesh, windowMesh);
  } else {
    group.add(bodyMesh);
  }
  const stats = {
    blocks: blocks.length,
    geometries: ownsWindows ? 2 : 1,
    windowMeshes: ownsWindows ? 1 : 0,
    windowQuads,
    litWindows,
  };
  let disposed = false;
  return {
    group,
    windows: windowMesh,
    windowMaterial,
    stats,
    dispose() {
      if (disposed) return;
      disposed = true;
      bodyMesh.geometry?.dispose();
      bodyMesh.material?.dispose();
      group.remove(bodyMesh);
      if (windowMesh) {
        windowMesh.geometry?.dispose();
        windowMesh.material?.dispose();
        group.remove(windowMesh);
      }
    },
  };
}

export function buildModern(spec) {
  return build(spec, {}).group;
}
