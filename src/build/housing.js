/** Old-town house kit: gabled/hip houses, dormers, chimneys and lit windows. */
import * as THREE from 'three';
import palette from '../data/palette.js';
import { createRng } from '../core/rng.js';
import {
  OLD_TOWN_FLOOR_HEIGHT,
  OLD_TOWN_ROOF_HEIGHT,
} from '../generate/buildings.js';
import { FlatMeshBuilder, colorOf, flatMaterial } from './geometry.js';

const EAVES = 0.08;
const HIP_ROOF_HEIGHT = 1.6;
const WINDOW_WIDTH = 0.4;
const WINDOW_HEIGHT = 0.56;
const DOOR_WIDTH = 0.5;
const DOOR_HEIGHT = 0.95;
const LIT_PROBABILITY = 0.9;

const WINDOW_VERTEX_SHADER = `
  attribute float lit;
  varying float vLit;

  void main() {
    vLit = lit;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WINDOW_FRAGMENT_SHADER = `
  uniform float uNight;
  uniform vec3 uGlass;
  uniform vec3 uGlow;
  varying float vLit;

  void main() {
    float night = clamp(uNight, 0.0, 1.0);
    vec3 color = mix(uGlass, uGlow, clamp(vLit, 0.0, 1.0) * night);
    gl_FragColor = vec4(color, 1.0);
  }
`;

class WindowBuilder {
  constructor() {
    this.positions = [];
    this.lit = [];
    this.quads = 0;
    this.litCount = 0;
  }

  addQuad(points, isLit) {
    const [a, b, c, d] = points;
    this.positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    const flag = isLit ? 1 : 0;
    for (let i = 0; i < 6; i += 1) this.lit.push(flag);
    this.quads += 1;
    if (flag) this.litCount += 1;
  }

  build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(this.positions, 3),
    );
    geometry.setAttribute('lit', new THREE.Float32BufferAttribute(this.lit, 1));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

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
  rotationX = 0,
) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  if (rotationX) geometry.rotateX(rotationX);
  geometry.translate(x, y, z);
  if (frame.angle) geometry.rotateY(frame.angle);
  geometry.translate(building.x, 0, building.z);
  builder.add(geometry, color);
}

function addLocalQuad(builder, building, frame, points, color) {
  builder.addQuad(
    points.map(([x, y, z]) => toWorld(building, frame, x, y, z)),
    color,
  );
}

function addLocalTriangle(builder, building, frame, points, color) {
  builder.addTriangle(
    points.map(([x, y, z]) => toWorld(building, frame, x, y, z)),
    color,
  );
}

function collectHouses(spec) {
  if (Array.isArray(spec.buildings)) {
    return spec.buildings.filter(
      (building) =>
        building &&
        (building.kind === 'house' || building.kind === 'townhouse'),
    );
  }
  if (Array.isArray(spec.houses)) {
    return spec.houses.map((house) => ({
      id: house.id,
      kind: 'house',
      x: house.x,
      z: house.z,
      rotation: house.rotation,
      floors: house.floors,
      footprint: [house.width, house.depth],
      roof: house.roof ?? 'gable',
      palette: { wall: house.wall, roof: house.roofColor },
    }));
  }
  return [];
}

function roofProfile(building) {
  const [width, depth] = building.footprint;
  const bodyHeight = building.floors * OLD_TOWN_FLOOR_HEIGHT;
  const roofHeight =
    building.roof === 'hip' ? HIP_ROOF_HEIGHT : OLD_TOWN_ROOF_HEIGHT;
  const halfW = width / 2;
  const halfD = depth / 2;
  const eaveHalfW = halfW + EAVES;
  const eaveHalfD = halfD + EAVES;
  const ridgeHalf =
    building.roof === 'hip' ? Math.max(0, eaveHalfW - eaveHalfD) : eaveHalfW;
  return {
    bodyHeight,
    roofHeight,
    halfW,
    halfD,
    eaveHalfW,
    eaveHalfD,
    ridgeHalf,
    ridgeY: bodyHeight + roofHeight,
    roofYAt(z) {
      return bodyHeight + roofHeight * Math.max(0, 1 - Math.abs(z) / eaveHalfD);
    },
  };
}

function addRoof(builder, building, frame, profile) {
  const roofColor = building.palette.roof;
  const {
    bodyHeight,
    eaveHalfW,
    eaveHalfD,
    ridgeHalf,
    ridgeY,
  } = profile;
  const hip = building.roof === 'hip';

  if (hip) {
    if (ridgeHalf > 0.01) {
      addLocalQuad(
        builder,
        building,
        frame,
        [
          [-eaveHalfW, bodyHeight, eaveHalfD],
          [eaveHalfW, bodyHeight, eaveHalfD],
          [ridgeHalf, ridgeY, 0],
          [-ridgeHalf, ridgeY, 0],
        ],
        roofColor,
      );
      addLocalQuad(
        builder,
        building,
        frame,
        [
          [eaveHalfW, bodyHeight, -eaveHalfD],
          [-eaveHalfW, bodyHeight, -eaveHalfD],
          [-ridgeHalf, ridgeY, 0],
          [ridgeHalf, ridgeY, 0],
        ],
        roofColor,
      );
    } else {
      addLocalTriangle(
        builder,
        building,
        frame,
        [
          [-eaveHalfW, bodyHeight, eaveHalfD],
          [eaveHalfW, bodyHeight, eaveHalfD],
          [0, ridgeY, 0],
        ],
        roofColor,
      );
      addLocalTriangle(
        builder,
        building,
        frame,
        [
          [eaveHalfW, bodyHeight, -eaveHalfD],
          [-eaveHalfW, bodyHeight, -eaveHalfD],
          [0, ridgeY, 0],
        ],
        roofColor,
      );
    }
    addLocalTriangle(
      builder,
      building,
      frame,
      [
        [eaveHalfW, bodyHeight, eaveHalfD],
        [eaveHalfW, bodyHeight, -eaveHalfD],
        [ridgeHalf, ridgeY, 0],
      ],
      roofColor,
    );
    addLocalTriangle(
      builder,
      building,
      frame,
      [
        [-eaveHalfW, bodyHeight, -eaveHalfD],
        [-eaveHalfW, bodyHeight, eaveHalfD],
        [-ridgeHalf, ridgeY, 0],
      ],
      roofColor,
    );
  } else {
    addLocalQuad(
      builder,
      building,
      frame,
      [
        [-eaveHalfW, bodyHeight, eaveHalfD],
        [eaveHalfW, bodyHeight, eaveHalfD],
        [eaveHalfW, ridgeY, 0],
        [-eaveHalfW, ridgeY, 0],
      ],
      roofColor,
    );
    addLocalQuad(
      builder,
      building,
      frame,
      [
        [eaveHalfW, bodyHeight, -eaveHalfD],
        [-eaveHalfW, bodyHeight, -eaveHalfD],
        [-eaveHalfW, ridgeY, 0],
        [eaveHalfW, ridgeY, 0],
      ],
      roofColor,
    );
    addLocalTriangle(
      builder,
      building,
      frame,
      [
        [profile.halfW, bodyHeight, eaveHalfD],
        [profile.halfW, bodyHeight, -eaveHalfD],
        [profile.halfW, ridgeY, 0],
      ],
      building.palette.wall,
    );
    addLocalTriangle(
      builder,
      building,
      frame,
      [
        [-profile.halfW, bodyHeight, -eaveHalfD],
        [-profile.halfW, bodyHeight, eaveHalfD],
        [-profile.halfW, ridgeY, 0],
      ],
      building.palette.wall,
    );
  }

  const ridgeLength = hip ? ridgeHalf * 2 : eaveHalfW * 2;
  if (ridgeLength > 0.05) {
    addLocalBox(
      builder,
      building,
      frame,
      ridgeLength + 0.08,
      0.06,
      0.12,
      0,
      ridgeY + 0.02,
      0,
      palette.roofs[4],
    );
  }
}

function addFacadeWindow(
  bodyBuilder,
  windowBuilder,
  building,
  frame,
  options,
) {
  const { face, offset, bottom, lit, shutterColor } = options;
  const width = options.width ?? WINDOW_WIDTH;
  const height = options.height ?? WINDOW_HEIGHT;
  const halfW = building.footprint[0] / 2;
  const halfD = building.footprint[1] / 2;
  const wHalf = width / 2;
  const y0 = bottom;
  const y1 = bottom + height;
  const shutterWidth = Math.min(0.12, width * 0.28);
  const shutterGap = 0.015;
  const shutterHeight = height + 0.04;
  const shutterY = (y0 + y1) / 2;
  let points;

  if (face === 'front') {
    const z = halfD + 0.022;
    points = [
      [offset - wHalf, y0, z],
      [offset + wHalf, y0, z],
      [offset + wHalf, y1, z],
      [offset - wHalf, y1, z],
    ];
    for (const side of [-1, 1]) {
      const x = offset + side * (wHalf + shutterGap + shutterWidth / 2);
      addLocalBox(
        bodyBuilder,
        building,
        frame,
        shutterWidth,
        shutterHeight,
        0.04,
        x,
        shutterY,
        halfD + 0.012,
        shutterColor,
      );
    }
  } else if (face === 'back') {
    const z = -halfD - 0.022;
    points = [
      [offset + wHalf, y0, z],
      [offset - wHalf, y0, z],
      [offset - wHalf, y1, z],
      [offset + wHalf, y1, z],
    ];
    for (const side of [-1, 1]) {
      const x = offset + side * (wHalf + shutterGap + shutterWidth / 2);
      addLocalBox(
        bodyBuilder,
        building,
        frame,
        shutterWidth,
        shutterHeight,
        0.04,
        x,
        shutterY,
        -halfD - 0.012,
        shutterColor,
      );
    }
  } else if (face === 'right') {
    const x = halfW + 0.022;
    points = [
      [x, y0, offset + wHalf],
      [x, y0, offset - wHalf],
      [x, y1, offset - wHalf],
      [x, y1, offset + wHalf],
    ];
    for (const side of [-1, 1]) {
      const z = offset + side * (wHalf + shutterGap + shutterWidth / 2);
      addLocalBox(
        bodyBuilder,
        building,
        frame,
        0.04,
        shutterHeight,
        shutterWidth,
        halfW + 0.012,
        shutterY,
        z,
        shutterColor,
      );
    }
  } else {
    const x = -halfW - 0.022;
    points = [
      [x, y0, offset - wHalf],
      [x, y0, offset + wHalf],
      [x, y1, offset + wHalf],
      [x, y1, offset - wHalf],
    ];
    for (const side of [-1, 1]) {
      const z = offset + side * (wHalf + shutterGap + shutterWidth / 2);
      addLocalBox(
        bodyBuilder,
        building,
        frame,
        0.04,
        shutterHeight,
        shutterWidth,
        -halfW - 0.012,
        shutterY,
        z,
        shutterColor,
      );
    }
  }

  windowBuilder.addQuad(
    points.map(([x, y, z]) => toWorld(building, frame, x, y, z)),
    lit,
  );
}

function addDormer(
  bodyBuilder,
  windowBuilder,
  building,
  frame,
  profile,
  rng,
) {
  const roofColor = building.palette.roof;
  const wall = building.palette.wall;
  const dormerWidth = 0.52;
  const dormerDepth = 0.42;
  const dormerHeight = 0.58;
  const centerZ = profile.eaveHalfD * 0.56;
  const frontZ = centerZ + dormerDepth / 2;
  const bottom = profile.roofYAt(frontZ) - 0.04;
  const top = bottom + dormerHeight;
  const x =
    building.roof === 'hip'
      ? 0
      : (rng.chance(0.5) ? -1 : 1) * profile.halfW * 0.28;

  addLocalBox(
    bodyBuilder,
    building,
    frame,
    dormerWidth,
    dormerHeight,
    dormerDepth,
    x,
    (bottom + top) / 2,
    centerZ,
    wall,
  );

  const eaveW = dormerWidth / 2 + 0.06;
  const eaveD = dormerDepth / 2 + 0.06;
  const ridgeY = top + 0.26;
  addLocalQuad(
    bodyBuilder,
    building,
    frame,
    [
      [x - eaveW, top, centerZ + eaveD],
      [x + eaveW, top, centerZ + eaveD],
      [x + eaveW, ridgeY, centerZ],
      [x - eaveW, ridgeY, centerZ],
    ],
    roofColor,
  );
  addLocalQuad(
    bodyBuilder,
    building,
    frame,
    [
      [x + eaveW, top, centerZ - eaveD],
      [x - eaveW, top, centerZ - eaveD],
      [x - eaveW, ridgeY, centerZ],
      [x + eaveW, ridgeY, centerZ],
    ],
    roofColor,
  );
  addLocalTriangle(
    bodyBuilder,
    building,
    frame,
    [
      [x + dormerWidth / 2, top, centerZ + eaveD],
      [x + dormerWidth / 2, top, centerZ - eaveD],
      [x + dormerWidth / 2, ridgeY, centerZ],
    ],
    wall,
  );
  addLocalTriangle(
    bodyBuilder,
    building,
    frame,
    [
      [x - dormerWidth / 2, top, centerZ - eaveD],
      [x - dormerWidth / 2, top, centerZ + eaveD],
      [x - dormerWidth / 2, ridgeY, centerZ],
    ],
    wall,
  );

  const windowWidth = 0.3;
  const windowHeight = 0.36;
  const windowBottomY = bottom + 0.14;
  const front = frontZ + 0.022;
  const lit = rng.chance(LIT_PROBABILITY);
  windowBuilder.addQuad(
    [
      toWorld(building, frame, x - windowWidth / 2, windowBottomY, front),
      toWorld(building, frame, x + windowWidth / 2, windowBottomY, front),
      toWorld(
        building,
        frame,
        x + windowWidth / 2,
        windowBottomY + windowHeight,
        front,
      ),
      toWorld(
        building,
        frame,
        x - windowWidth / 2,
        windowBottomY + windowHeight,
        front,
      ),
    ],
    lit,
  );
}

function addHouse(bodyBuilder, windowBuilder, building, index, spec) {
  const frame = makeFrame(building);
  const [width, depth] = building.footprint;
  const halfW = width / 2;
  const halfD = depth / 2;
  const profile = roofProfile(building);
  const bodyHeight = profile.bodyHeight;
  const rng = createRng(
    ((((spec.seed ?? 0) >>> 0) ^ Math.imul(index + 1, 0x9e3779b9)) >>> 0),
  );
  const wall = building.palette.wall;
  const roofColor = building.palette.roof;
  const trimColor = palette.roofs[4];
  const windowBottom = (floor) =>
    floor * OLD_TOWN_FLOOR_HEIGHT + 0.46;
  const nextLit = () => rng.chance(LIT_PROBABILITY);
  const hasSideWindows = rng.chance(0.55);

  addLocalBox(
    bodyBuilder,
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
  addLocalBox(
    bodyBuilder,
    building,
    frame,
    width + 0.06,
    0.18,
    depth + 0.06,
    0,
    0.09,
    0,
    palette.rock.light,
  );

  addLocalBox(
    bodyBuilder,
    building,
    frame,
    DOOR_WIDTH,
    DOOR_HEIGHT,
    0.06,
    0,
    DOOR_HEIGHT / 2,
    halfD + 0.03,
    trimColor,
  );
  addLocalBox(
    bodyBuilder,
    building,
    frame,
    0.72,
    0.1,
    0.28,
    0,
    0.05,
    halfD + 0.16,
    palette.kerb,
  );
  if (rng.chance(0.35)) {
    addLocalBox(
      bodyBuilder,
      building,
      frame,
      0.92,
      0.06,
      0.34,
      0,
      DOOR_HEIGHT + 0.18,
      halfD + 0.17,
      roofColor,
      0.22,
    );
  }

  const frontWindowX = halfW * 0.64;
  const backWindowX = halfW * 0.58;
  for (let floor = 0; floor < building.floors; floor += 1) {
    const bottom = windowBottom(floor);
    for (const x of [-frontWindowX, frontWindowX]) {
      addFacadeWindow(bodyBuilder, windowBuilder, building, frame, {
        face: 'front',
        offset: x,
        bottom,
        lit: nextLit(),
        shutterColor: roofColor,
      });
    }
    for (const x of [-backWindowX, backWindowX]) {
      addFacadeWindow(bodyBuilder, windowBuilder, building, frame, {
        face: 'back',
        offset: x,
        bottom,
        lit: nextLit(),
        shutterColor: roofColor,
      });
    }
    if (hasSideWindows) {
      addFacadeWindow(bodyBuilder, windowBuilder, building, frame, {
        face: 'right',
        offset: 0,
        bottom,
        lit: nextLit(),
        shutterColor: roofColor,
      });
      addFacadeWindow(bodyBuilder, windowBuilder, building, frame, {
        face: 'left',
        offset: 0,
        bottom,
        lit: nextLit(),
        shutterColor: roofColor,
      });
    }
  }

  addRoof(bodyBuilder, building, frame, profile);

  if (building.roof === 'gable' || profile.ridgeHalf >= 0.12) {
    addDormer(
      bodyBuilder,
      windowBuilder,
      building,
      frame,
      profile,
      rng,
    );
  }

  const chimneyX =
    building.roof === 'hip'
      ? profile.ridgeHalf >= 0.05
        ? rng.range(-0.6, 0.6) * profile.ridgeHalf
        : 0
      : (rng.chance(0.5) ? -1 : 1) * halfW * 0.28;
  const chimneyZ = rng.range(-0.12, 0.12) * profile.eaveHalfD;
  const chimneyBottom = profile.roofYAt(chimneyZ) - 0.25;
  const chimneyTop = profile.ridgeY + rng.range(0.15, 0.38);
  const chimneyWidth = rng.range(0.3, 0.4);
  addLocalBox(
    bodyBuilder,
    building,
    frame,
    chimneyWidth,
    chimneyTop - chimneyBottom,
    chimneyWidth,
    chimneyX,
    (chimneyTop + chimneyBottom) / 2,
    chimneyZ,
    palette.rock.light,
  );
  addLocalBox(
    bodyBuilder,
    building,
    frame,
    chimneyWidth + 0.1,
    0.08,
    chimneyWidth + 0.1,
    chimneyX,
    chimneyTop + 0.04,
    chimneyZ,
    trimColor,
  );
}

export function build(spec, ctx = {}) {
  const group = new THREE.Group();
  group.name = 'housing-kit';
  const houses = collectHouses(spec);
  if (!houses.length) {
    return {
      group,
      windows: null,
      windowMaterial: null,
      stats: {
        houses: 0,
        geometries: 0,
        windowMeshes: 0,
        windowQuads: 0,
        litWindows: 0,
      },
      dispose() {},
    };
  }

  const bodyBuilder = new FlatMeshBuilder();
  const windowBuilder = new WindowBuilder();
  houses.forEach((building, index) => {
    addHouse(bodyBuilder, windowBuilder, building, index, spec);
  });

  const bodyGeometry = bodyBuilder.build();
  const bodyMesh = new THREE.Mesh(bodyGeometry, flatMaterial());
  bodyMesh.name = 'housing-body';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;

  const windowGeometry = windowBuilder.build();
  const windowMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uNight: { value: 0 },
      uGlass: { value: colorOf(palette.modern.glass).clone() },
      uGlow: { value: colorOf(palette.glow).clone() },
    },
    vertexShader: WINDOW_VERTEX_SHADER,
    fragmentShader: WINDOW_FRAGMENT_SHADER,
    side: THREE.FrontSide,
  });
  const windowMesh = new THREE.Mesh(windowGeometry, windowMaterial);
  windowMesh.name = 'housing-windows';
  windowMesh.castShadow = false;
  windowMesh.receiveShadow = false;

  group.add(bodyMesh, windowMesh);
  const stats = {
    houses: houses.length,
    geometries: 2,
    windowMeshes: 1,
    windowQuads: windowBuilder.quads,
    litWindows: windowBuilder.litCount,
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
      windowMesh.geometry?.dispose();
      windowMesh.material?.dispose();
      group.remove(bodyMesh, windowMesh);
    },
  };
}

export function buildHousing(spec) {
  return build(spec, {}).group;
}
