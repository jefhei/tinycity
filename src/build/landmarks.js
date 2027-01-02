/** Landmarks: campanile, market hall, lighthouse, fountain, stalls, furniture and boats. */
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import palette from '../data/palette.js';
import { OLD_TOWN_FLOOR_HEIGHT } from '../generate/buildings.js';
import { FlatMeshBuilder, flatMaterial } from './geometry.js';

const DEFAULT_WATER_DEPTH = 0.8;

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

function addLocalGeometry(builder, anchor, frame, geometry, color) {
  if (frame.angle) geometry.rotateY(frame.angle);
  geometry.translate(anchor.x, 0, anchor.z);
  builder.add(geometry, color);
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
  addLocalGeometry(builder, anchor, frame, geometry, color);
}

function addLocalCylinder(
  builder,
  anchor,
  frame,
  radiusTop,
  radiusBottom,
  height,
  x,
  y,
  z,
  color,
  sides = 8,
) {
  const geometry = new THREE.CylinderGeometry(
    radiusTop,
    radiusBottom,
    height,
    sides,
  );
  geometry.translate(x, y, z);
  addLocalGeometry(builder, anchor, frame, geometry, color);
}

function addLocalDisc(
  builder,
  anchor,
  frame,
  radius,
  thickness,
  x,
  y,
  z,
  color,
  axis,
) {
  const geometry = new THREE.CylinderGeometry(radius, radius, thickness, 8);
  if (axis === 'z') geometry.rotateX(Math.PI / 2);
  else if (axis === 'x') geometry.rotateZ(Math.PI / 2);
  geometry.translate(x, y, z);
  addLocalGeometry(builder, anchor, frame, geometry, color);
}

function addLocalQuad(builder, anchor, frame, points, color) {
  builder.addQuad(
    points.map(([x, y, z]) => toWorld(anchor, frame, x, y, z)),
    color,
  );
}

function addLocalTriangle(builder, anchor, frame, points, color) {
  builder.addTriangle(
    points.map(([x, y, z]) => toWorld(anchor, frame, x, y, z)),
    color,
  );
}

function addGableRoof(
  builder,
  anchor,
  frame,
  halfWidth,
  halfDepth,
  baseY,
  roofHeight,
  roofColor,
  gableColor,
  eaves = 0.1,
) {
  const eaveW = halfWidth + eaves;
  const eaveD = halfDepth + eaves;
  const ridgeY = baseY + roofHeight;
  addLocalQuad(
    builder,
    anchor,
    frame,
    [
      [-eaveW, baseY, eaveD],
      [eaveW, baseY, eaveD],
      [eaveW, ridgeY, 0],
      [-eaveW, ridgeY, 0],
    ],
    roofColor,
  );
  addLocalQuad(
    builder,
    anchor,
    frame,
    [
      [eaveW, baseY, -eaveD],
      [-eaveW, baseY, -eaveD],
      [-eaveW, ridgeY, 0],
      [eaveW, ridgeY, 0],
    ],
    roofColor,
  );
  addLocalTriangle(
    builder,
    anchor,
    frame,
    [
      [halfWidth, baseY, eaveD],
      [halfWidth, baseY, -eaveD],
      [halfWidth, ridgeY, 0],
    ],
    gableColor,
  );
  addLocalTriangle(
    builder,
    anchor,
    frame,
    [
      [-halfWidth, baseY, -eaveD],
      [-halfWidth, baseY, eaveD],
      [-halfWidth, ridgeY, 0],
    ],
    gableColor,
  );
  addLocalBox(
    builder,
    anchor,
    frame,
    eaveW * 2 + 0.08,
    0.06,
    0.12,
    0,
    ridgeY + 0.02,
    0,
    palette.roofs[4],
  );
}

function addPyramidRoof(
  builder,
  anchor,
  frame,
  half,
  baseY,
  height,
  color,
  finialColor,
) {
  const apex = baseY + height;
  addLocalTriangle(
    builder,
    anchor,
    frame,
    [
      [-half, baseY, half],
      [half, baseY, half],
      [0, apex, 0],
    ],
    color,
  );
  addLocalTriangle(
    builder,
    anchor,
    frame,
    [
      [half, baseY, -half],
      [-half, baseY, -half],
      [0, apex, 0],
    ],
    color,
  );
  addLocalTriangle(
    builder,
    anchor,
    frame,
    [
      [half, baseY, half],
      [half, baseY, -half],
      [0, apex, 0],
    ],
    color,
  );
  addLocalTriangle(
    builder,
    anchor,
    frame,
    [
      [-half, baseY, -half],
      [-half, baseY, half],
      [0, apex, 0],
    ],
    color,
  );
  addLocalBox(
    builder,
    anchor,
    frame,
    0.08,
    0.46,
    0.08,
    0,
    apex + 0.23,
    0,
    finialColor,
  );
}

function addClockFaces(
  builder,
  building,
  frame,
  halfWidth,
  halfDepth,
  y,
  rimColor,
  faceColor,
) {
  const faces = [
    { axis: 'z', sign: 1, half: halfDepth },
    { axis: 'z', sign: -1, half: halfDepth },
    { axis: 'x', sign: 1, half: halfWidth },
    { axis: 'x', sign: -1, half: halfWidth },
  ];
  for (const face of faces) {
    const rimOffset = face.half + 0.02;
    const faceOffset = face.half + 0.065;
    if (face.axis === 'z') {
      addLocalDisc(
        builder,
        building,
        frame,
        0.46,
        0.05,
        0,
        y,
        face.sign * rimOffset,
        rimColor,
        'z',
      );
      addLocalDisc(
        builder,
        building,
        frame,
        0.38,
        0.05,
        0,
        y,
        face.sign * faceOffset,
        faceColor,
        'z',
      );
      const handZ = face.sign * (faceOffset + 0.03);
      addLocalBox(
        builder,
        building,
        frame,
        0.05,
        0.34,
        0.04,
        0,
        y + 0.1,
        handZ,
        rimColor,
      );
      addLocalBox(
        builder,
        building,
        frame,
        0.24,
        0.05,
        0.04,
        0.09,
        y + 0.02,
        handZ,
        rimColor,
      );
    } else {
      addLocalDisc(
        builder,
        building,
        frame,
        0.46,
        0.05,
        face.sign * rimOffset,
        y,
        0,
        rimColor,
        'x',
      );
      addLocalDisc(
        builder,
        building,
        frame,
        0.38,
        0.05,
        face.sign * faceOffset,
        y,
        0,
        faceColor,
        'x',
      );
      const handX = face.sign * (faceOffset + 0.03);
      addLocalBox(
        builder,
        building,
        frame,
        0.05,
        0.34,
        0.04,
        handX,
        y + 0.1,
        0,
        rimColor,
        { ry: Math.PI / 2 },
      );
      addLocalBox(
        builder,
        building,
        frame,
        0.24,
        0.05,
        0.04,
        handX,
        y + 0.02,
        0.09,
        rimColor,
        { ry: Math.PI / 2 },
      );
    }
  }
}

function addClocktower(builder, building) {
  const frame = makeFrame(building);
  const [width, depth] = building.footprint;
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const wall = building.palette.wall;
  const roofColor = building.palette.roof;
  const trimColor = palette.kerb;
  const shaftHeight = building.floors * OLD_TOWN_FLOOR_HEIGHT;

  addLocalBox(
    builder,
    building,
    frame,
    width + 0.18,
    0.24,
    depth + 0.18,
    0,
    0.12,
    0,
    palette.rock.light,
  );
  addLocalBox(
    builder,
    building,
    frame,
    width,
    shaftHeight,
    depth,
    0,
    shaftHeight / 2,
    0,
    wall,
  );
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addLocalBox(
        builder,
        building,
        frame,
        0.1,
        shaftHeight,
        0.1,
        sx * (halfWidth - 0.05),
        shaftHeight / 2,
        sz * (halfDepth - 0.05),
        palette.rock.light,
      );
    }
  }

  addLocalBox(
    builder,
    building,
    frame,
    0.46,
    0.95,
    0.06,
    0,
    0.48,
    halfDepth + 0.03,
    palette.roofs[4],
  );
  addClockFaces(
    builder,
    building,
    frame,
    halfWidth,
    halfDepth,
    shaftHeight - 1.5,
    palette.roofs[4],
    palette.glow,
  );

  const belfryY = shaftHeight - 0.62;
  for (const sx of [-1, 1]) {
    addLocalBox(
      builder,
      building,
      frame,
      0.36,
      0.46,
      0.06,
      sx * 0,
      belfryY,
      sx * (halfDepth + 0.01),
      palette.roofs[4],
    );
    addLocalBox(
      builder,
      building,
      frame,
      0.06,
      0.46,
      0.36,
      sx * (halfWidth + 0.01),
      belfryY,
      0,
      palette.roofs[4],
    );
  }

  addLocalBox(
    builder,
    building,
    frame,
    width + 0.34,
    0.18,
    depth + 0.34,
    0,
    shaftHeight + 0.09,
    0,
    trimColor,
  );
  addPyramidRoof(
    builder,
    building,
    frame,
    halfWidth + 0.15,
    shaftHeight + 0.18,
    2.1,
    roofColor,
    palette.roofs[4],
  );
}

function addMarkethall(builder, building) {
  const frame = makeFrame(building);
  const [width, depth] = building.footprint;
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const wall = building.palette.wall;
  const roofColor = building.palette.roof;
  const bodyHeight = Math.max(
    1.7,
    building.floors * OLD_TOWN_FLOOR_HEIGHT + 0.3,
  );

  addLocalBox(
    builder,
    building,
    frame,
    width + 0.14,
    0.2,
    depth + 0.14,
    0,
    0.1,
    0,
    palette.rock.light,
  );
  addLocalBox(
    builder,
    building,
    frame,
    width,
    bodyHeight,
    depth,
    0,
    bodyHeight / 2,
    0,
    wall,
  );
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addLocalBox(
        builder,
        building,
        frame,
        0.14,
        bodyHeight,
        0.14,
        sx * (halfWidth - 0.07),
        bodyHeight / 2,
        sz * (halfDepth - 0.07),
        palette.roofs[4],
      );
    }
  }
  for (const x of [-0.8, 0, 0.8]) {
    addLocalBox(
      builder,
      building,
      frame,
      0.58,
      1.05,
      0.06,
      x,
      0.65,
      halfDepth + 0.03,
      palette.roofs[4],
    );
  }

  const stripeCount = 6;
  const stripeWidth = width / stripeCount;
  for (let i = 0; i < stripeCount; i += 1) {
    const x = -halfWidth + stripeWidth * (i + 0.5);
    addLocalBox(
      builder,
      building,
      frame,
      stripeWidth,
      0.06,
      0.44,
      x,
      bodyHeight - 0.08,
      halfDepth + 0.23,
      i % 2 === 0 ? roofColor : palette.sand,
      { rx: 0.18 },
    );
  }

  addGableRoof(
    builder,
    building,
    frame,
    halfWidth,
    halfDepth,
    bodyHeight,
    1.3,
    roofColor,
    wall,
    0.12,
  );
  const ridgeY = bodyHeight + 1.3;
  addLocalBox(
    builder,
    building,
    frame,
    0.55,
    0.32,
    0.55,
    0,
    ridgeY + 0.1,
    0,
    wall,
  );
  addPyramidRoof(
    builder,
    building,
    frame,
    0.4,
    ridgeY + 0.26,
    0.55,
    roofColor,
    palette.roofs[4],
  );
}

function addLighthouse(builder, building) {
  const frame = makeFrame(building);
  const wall = building.palette.wall;
  const roofColor = building.palette.roof;
  const towerHeight = Math.max(
    2.8,
    building.floors * OLD_TOWN_FLOOR_HEIGHT + 0.4,
  );
  const baseHeight = 0.22;
  addLocalCylinder(
    builder,
    building,
    frame,
    0.58,
    0.64,
    baseHeight,
    0,
    baseHeight / 2,
    0,
    palette.rock.light,
  );
  const segments = [
    { fraction: 0.34, color: wall, bottom: 0.48, top: 0.44 },
    { fraction: 0.16, color: roofColor, bottom: 0.44, top: 0.4 },
    { fraction: 0.3, color: wall, bottom: 0.4, top: 0.36 },
    { fraction: 0.2, color: roofColor, bottom: 0.36, top: 0.32 },
  ];
  let y = baseHeight;
  for (const segment of segments) {
    const height = towerHeight * segment.fraction;
    addLocalCylinder(
      builder,
      building,
      frame,
      segment.top,
      segment.bottom,
      height,
      0,
      y + height / 2,
      0,
      segment.color,
      8,
    );
    y += height;
  }
  const topY = y;
  addLocalCylinder(
    builder,
    building,
    frame,
    0.43,
    0.44,
    0.12,
    0,
    topY + 0.06,
    0,
    palette.kerb,
  );
  addLocalCylinder(
    builder,
    building,
    frame,
    0.24,
    0.27,
    0.52,
    0,
    topY + 0.38,
    0,
    palette.glow,
  );
  addLocalCylinder(
    builder,
    building,
    frame,
    0.34,
    0.34,
    0.1,
    0,
    topY + 0.69,
    0,
    palette.kerb,
  );
  addLocalCylinder(
    builder,
    building,
    frame,
    0.02,
    0.34,
    0.55,
    0,
    topY + 1.015,
    0,
    roofColor,
  );
  addLocalBox(
    builder,
    building,
    frame,
    0.07,
    0.35,
    0.07,
    0,
    topY + 1.465,
    0,
    palette.roofs[4],
  );
  addLocalBox(
    builder,
    building,
    frame,
    0.36,
    0.8,
    0.06,
    0,
    0.46,
    0.44,
    palette.roofs[4],
  );
}

function addFountain(builder, building) {
  const frame = makeFrame(building);
  const wall = building.palette.wall;
  const waterColor = building.palette.roof;
  addLocalCylinder(builder, building, frame, 0.72, 0.72, 0.24, 0, 0.12, 0, wall);
  addLocalCylinder(
    builder,
    building,
    frame,
    0.58,
    0.58,
    0.05,
    0,
    0.255,
    0,
    waterColor,
  );
  addLocalCylinder(builder, building, frame, 0.16, 0.2, 0.55, 0, 0.52, 0, wall);
  addLocalCylinder(builder, building, frame, 0.37, 0.29, 0.12, 0, 0.86, 0, wall);
  addLocalCylinder(
    builder,
    building,
    frame,
    0.29,
    0.29,
    0.04,
    0,
    0.94,
    0,
    waterColor,
  );
  addLocalCylinder(
    builder,
    building,
    frame,
    0.05,
    0.06,
    0.34,
    0,
    1.13,
    0,
    palette.water.foam,
    6,
  );
  addLocalCylinder(
    builder,
    building,
    frame,
    0.09,
    0.09,
    0.07,
    0,
    1.34,
    0,
    waterColor,
    6,
  );
}

function addStall(builder, prop) {
  const frame = makeFrame(prop);
  const awningColor = [palette.roofs[0], palette.roofs[1], palette.roofs[3]][
    prop.variant % 3
  ];
  addLocalBox(
    builder,
    prop,
    frame,
    0.68,
    0.48,
    0.38,
    0,
    0.26,
    0,
    palette.sand,
  );
  addLocalBox(
    builder,
    prop,
    frame,
    0.68,
    0.32,
    0.03,
    0,
    0.34,
    0.205,
    awningColor,
  );
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addLocalBox(
        builder,
        prop,
        frame,
        0.06,
        1.04,
        0.06,
        sx * 0.31,
        0.52,
        sz * 0.16,
        palette.roofs[4],
      );
    }
  }
  for (let i = 0; i < 3; i += 1) {
    addLocalBox(
      builder,
      prop,
      frame,
      0.24,
      0.05,
      0.58,
      -0.24 + i * 0.24,
      1.06,
      0.06,
      i % 2 === 0 ? awningColor : palette.plaster[0],
      { rx: 0.2 },
    );
  }
  addLocalBox(
    builder,
    prop,
    frame,
    0.22,
    0.16,
    0.18,
    -0.16,
    0.61,
    0.04,
    palette.cars[prop.variant % palette.cars.length],
  );
  addLocalBox(
    builder,
    prop,
    frame,
    0.18,
    0.13,
    0.16,
    0.18,
    0.59,
    0.02,
    palette.trees[prop.variant % palette.trees.length],
  );
}

function addBench(builder, prop) {
  const frame = makeFrame(prop);
  const seatColor = [palette.sand, palette.rock.light, palette.kerb][
    prop.variant % 3
  ];
  addLocalBox(
    builder,
    prop,
    frame,
    0.78,
    0.08,
    0.32,
    0,
    0.38,
    0,
    seatColor,
  );
  addLocalBox(
    builder,
    prop,
    frame,
    0.78,
    0.28,
    0.06,
    0,
    0.58,
    -0.14,
    seatColor,
  );
  for (const side of [-1, 1]) {
    addLocalBox(
      builder,
      prop,
      frame,
      0.08,
      0.38,
      0.3,
      side * 0.3,
      0.19,
      0,
      palette.roofs[4],
    );
  }
}

function addBollard(builder, prop) {
  const frame = makeFrame(prop);
  const color = [palette.roofs[4], palette.modern.steel, palette.rock.dark][
    prop.variant % 3
  ];
  addLocalCylinder(builder, prop, frame, 0.09, 0.13, 0.46, 0, 0.23, 0, color);
  addLocalCylinder(builder, prop, frame, 0.15, 0.15, 0.08, 0, 0.04, 0, color);
  addLocalCylinder(
    builder,
    prop,
    frame,
    0.11,
    0.11,
    0.06,
    0,
    0.49,
    0,
    palette.kerb,
  );
}

function addCrate(builder, prop, index) {
  const frame = makeFrame(prop);
  if (index % 2 === 1) {
    const wood = [palette.sand, palette.rock.light, palette.kerb][
      prop.variant % 3
    ];
    addLocalCylinder(builder, prop, frame, 0.17, 0.2, 0.5, 0, 0.25, 0, wood);
    for (const y of [0.15, 0.37]) {
      addLocalCylinder(
        builder,
        prop,
        frame,
        0.205,
        0.205,
        0.05,
        0,
        y,
        0,
        palette.roofs[4],
      );
    }
    addLocalCylinder(
      builder,
      prop,
      frame,
      0.16,
      0.16,
      0.03,
      0,
      0.52,
      0,
      palette.rock.dark,
    );
    return;
  }
  const size = 0.46 + 0.04 * (prop.variant % 2);
  const wood = [palette.sand, palette.rock.light, palette.kerb][
    prop.variant % 3
  ];
  addLocalBox(
    builder,
    prop,
    frame,
    size,
    size * 0.88,
    size,
    0,
    (size * 0.88) / 2,
    0,
    wood,
  );
  addLocalBox(
    builder,
    prop,
    frame,
    size + 0.04,
    0.05,
    size + 0.04,
    0,
    size * 0.88 + 0.025,
    0,
    palette.rock.light,
  );
  for (const side of [-1, 1]) {
    addLocalBox(
      builder,
      prop,
      frame,
      0.05,
      size * 0.88,
      size + 0.03,
      side * size * 0.28,
      (size * 0.88) / 2,
      0,
      palette.roofs[4],
    );
  }
}

function addBoat(builder, prop, waterY) {
  const frame = makeFrame(prop);
  const hullColor = [palette.roofs[0], palette.roofs[2], palette.roofs[3]][
    prop.variant % 3
  ];
  const points = [
    [-0.52, 0.11, 0.22],
    [-0.52, 0.11, -0.22],
    [-0.52, -0.08, 0.16],
    [-0.52, -0.08, -0.16],
    [0.1, 0.11, 0.24],
    [0.1, 0.11, -0.24],
    [0.1, -0.08, 0.18],
    [0.1, -0.08, -0.18],
    [0.6, 0.11, 0.02],
    [0.6, 0.11, -0.02],
    [0.56, -0.08, 0.02],
    [0.56, -0.08, -0.02],
  ].map(([x, y, z]) => new THREE.Vector3(x, y + waterY, z));
  const hull = new ConvexGeometry(points);
  addLocalGeometry(builder, prop, frame, hull, hullColor);

  addLocalBox(
    builder,
    prop,
    frame,
    0.58,
    0.035,
    0.27,
    -0.1,
    waterY + 0.13,
    0,
    palette.sand,
  );
  addLocalBox(
    builder,
    prop,
    frame,
    0.05,
    1.0,
    0.05,
    0.06,
    waterY + 0.64,
    0,
    palette.roofs[4],
  );
  if (prop.variant % 3 !== 1) {
    const sail = [
      [0.09, waterY + 1.13, 0],
      [0.09, waterY + 0.36, 0],
      [-0.52, waterY + 0.5, 0],
    ];
    addLocalTriangle(builder, prop, frame, sail, palette.snow);
    addLocalTriangle(
      builder,
      prop,
      frame,
      [sail[0], sail[2], sail[1]],
      palette.snow,
    );
    addLocalBox(
      builder,
      prop,
      frame,
      0.06,
      0.06,
      0.06,
      -0.2,
      waterY + 0.84,
      0,
      palette.kerb,
    );
  }
}

function collectByKind(spec, kind) {
  if (!Array.isArray(spec.buildings)) return [];
  return spec.buildings.filter(
    (building) => building && building.kind === kind,
  );
}

function collectProps(spec, kind) {
  if (!Array.isArray(spec.props)) return [];
  return spec.props.filter((prop) => prop && prop.kind === kind);
}

export function build(spec, ctx = {}) {
  const group = new THREE.Group();
  group.name = 'landmarks-kit';
  const landmarkBuilder = new FlatMeshBuilder();
  const boatBuilder = new FlatMeshBuilder();
  const waterY = -(spec.water?.depth ?? DEFAULT_WATER_DEPTH);

  const clocktowers = collectByKind(spec, 'clocktower');
  const markethalls = collectByKind(spec, 'markethall');
  const lighthouses = collectByKind(spec, 'lighthouse');
  const fountains = collectByKind(spec, 'fountain');
  for (const building of clocktowers) addClocktower(landmarkBuilder, building);
  for (const building of markethalls) addMarkethall(landmarkBuilder, building);
  for (const building of lighthouses) addLighthouse(landmarkBuilder, building);
  for (const building of fountains) addFountain(landmarkBuilder, building);

  const stalls = collectProps(spec, 'stall');
  const benches = collectProps(spec, 'bench');
  const bollards = collectProps(spec, 'bollard');
  const crates = collectProps(spec, 'crate');
  const boatProps = collectProps(spec, 'boat');
  for (const prop of stalls) addStall(landmarkBuilder, prop);
  for (const prop of benches) addBench(landmarkBuilder, prop);
  for (const prop of bollards) addBollard(landmarkBuilder, prop);
  crates.forEach((prop, index) => addCrate(landmarkBuilder, prop, index));
  for (const prop of boatProps) addBoat(boatBuilder, prop, waterY);

  const landmarkGeometry = landmarkBuilder.build();
  const boatGeometry = boatProps.length ? boatBuilder.build() : null;
  let landmarkMesh = null;
  let boatMesh = null;
  if (landmarkGeometry) {
    landmarkMesh = new THREE.Mesh(landmarkGeometry, flatMaterial());
    landmarkMesh.name = 'landmarks';
    landmarkMesh.castShadow = true;
    landmarkMesh.receiveShadow = true;
    group.add(landmarkMesh);
  }
  if (boatGeometry) {
    boatMesh = new THREE.Mesh(boatGeometry, flatMaterial());
    boatMesh.name = 'landmark-boats';
    boatMesh.castShadow = true;
    boatMesh.receiveShadow = true;
    group.add(boatMesh);
  }

  const stats = {
    landmarks:
      clocktowers.length +
      markethalls.length +
      lighthouses.length +
      fountains.length,
    stalls: stalls.length,
    benches: benches.length,
    bollards: bollards.length,
    crates: crates.length,
    boats: boatProps.length,
    geometries: (landmarkMesh ? 1 : 0) + (boatMesh ? 1 : 0),
  };
  let disposed = false;
  return {
    group,
    landmarks: landmarkMesh,
    boats: boatMesh,
    stats,
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const mesh of [landmarkMesh, boatMesh]) {
        if (!mesh) continue;
        mesh.geometry?.dispose();
        mesh.material?.dispose();
        group.remove(mesh);
      }
    },
  };
}
