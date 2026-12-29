/** Merged old-town gabled houses with roofs, chimneys, doors and windows. */
import * as THREE from 'three';
import palette from '../data/palette.js';
import { FlatMeshBuilder, flatMaterial } from './geometry.js';

const EAVES = 0.16;

function houseFrame(house) {
  const angle = (house.rotation * Math.PI) / 180;
  return {
    angle,
    cos: Math.cos(angle),
    sin: Math.sin(angle),
  };
}

function toWorld(house, frame, x, y, z) {
  return [
    house.x + x * frame.cos + z * frame.sin,
    y,
    house.z - x * frame.sin + z * frame.cos,
  ];
}

function addLocalBox(builder, house, frame, width, height, depth, x, y, z, color) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  geometry.translate(x, y, z);
  if (frame.angle) geometry.rotateY(frame.angle);
  geometry.translate(house.x, 0, house.z);
  builder.add(geometry, color);
}

function addLocalQuad(builder, house, frame, points, color) {
  builder.addQuad(
    points.map(([x, y, z]) => toWorld(house, frame, x, y, z)),
    color,
  );
}

function addLocalTriangle(builder, house, frame, points, color) {
  builder.addTriangle(
    points.map(([x, y, z]) => toWorld(house, frame, x, y, z)),
    color,
  );
}

function windowColor(houseIndex, floor, slot) {
  const lit = (houseIndex * 7 + floor * 3 + slot * 5) % 10 < 3;
  return lit ? palette.glow : palette.roofs[1];
}

function addHouse(builder, house, index) {
  const frame = houseFrame(house);
  const halfWidth = house.width / 2;
  const halfDepth = house.depth / 2;
  const bodyHeight = house.floors * house.floorHeight;

  addLocalBox(
    builder,
    house,
    frame,
    house.width,
    bodyHeight,
    house.depth,
    0,
    bodyHeight / 2,
    0,
    house.wall,
  );

  const roofHalfWidth = halfWidth + EAVES;
  const roofHalfDepth = halfDepth + EAVES;
  const ridgeY = bodyHeight + house.roofHeight;

  // Front (+z) roof slope.
  addLocalQuad(
    builder,
    house,
    frame,
    [
      [-roofHalfWidth, bodyHeight, roofHalfDepth],
      [roofHalfWidth, bodyHeight, roofHalfDepth],
      [roofHalfWidth, ridgeY, 0],
      [-roofHalfWidth, ridgeY, 0],
    ],
    house.roofColor,
  );
  // Back (-z) roof slope.
  addLocalQuad(
    builder,
    house,
    frame,
    [
      [roofHalfWidth, bodyHeight, -roofHalfDepth],
      [-roofHalfWidth, bodyHeight, -roofHalfDepth],
      [-roofHalfWidth, ridgeY, 0],
      [roofHalfWidth, ridgeY, 0],
    ],
    house.roofColor,
  );
  // Gable ends, in wall colour.
  addLocalTriangle(
    builder,
    house,
    frame,
    [
      [halfWidth, bodyHeight, halfDepth],
      [halfWidth, bodyHeight, -halfDepth],
      [halfWidth, ridgeY, 0],
    ],
    house.wall,
  );
  addLocalTriangle(
    builder,
    house,
    frame,
    [
      [-halfWidth, bodyHeight, -halfDepth],
      [-halfWidth, bodyHeight, halfDepth],
      [-halfWidth, ridgeY, 0],
    ],
    house.wall,
  );

  if (house.chimney) {
    const { x: cx, z: cz, top, width } = house.chimney;
    const roofSurface =
      bodyHeight + house.roofHeight * (1 - Math.abs(cz) / roofHalfDepth);
    const topY = ridgeY + top;
    const bottomY = roofSurface - 0.25;
    addLocalBox(
      builder,
      house,
      frame,
      width,
      topY - bottomY,
      width,
      cx,
      (topY + bottomY) / 2,
      cz,
      palette.rock.light,
    );
  }

  const frontZ = halfDepth + 0.025;
  const backZ = -halfDepth - 0.025;
  const doorWidth = 0.5;
  const doorHeight = 0.95;
  addLocalBox(
    builder,
    house,
    frame,
    doorWidth,
    doorHeight,
    0.05,
    0,
    doorHeight / 2,
    frontZ,
    palette.roofs[4],
  );
  if (house.style === 3) {
    addLocalBox(
      builder,
      house,
      frame,
      0.95,
      0.06,
      0.42,
      0,
      doorHeight + 0.08,
      halfDepth + 0.18,
      palette.roofs[0],
    );
  }

  const windowWidth = 0.42;
  const windowHeight = 0.52;
  const windowThickness = 0.05;
  for (let floor = 0; floor < house.floors; floor += 1) {
    const y = floor * house.floorHeight + house.floorHeight * 0.6;
    const offsetX = house.width * 0.27;
    for (let slot = 0; slot < 2; slot += 1) {
      const x = slot === 0 ? -offsetX : offsetX;
      const color = windowColor(index, floor, slot);
      addLocalBox(
        builder,
        house,
        frame,
        windowWidth,
        windowHeight,
        windowThickness,
        x,
        y,
        frontZ,
        color,
      );
      addLocalBox(
        builder,
        house,
        frame,
        windowWidth,
        windowHeight,
        windowThickness,
        x,
        y,
        backZ,
        color,
      );
    }
    if (house.style >= 1) {
      for (let side = -1; side <= 1; side += 2) {
        addLocalBox(
          builder,
          house,
          frame,
          windowThickness,
          windowHeight,
          windowWidth,
          side * (halfWidth + 0.025),
          y,
          0,
          windowColor(index, floor, side + 2),
        );
      }
    }
  }
}

export function buildHousing(spec) {
  const builder = new FlatMeshBuilder();
  spec.houses.forEach((house, index) => addHouse(builder, house, index));
  const geometry = builder.build();
  const mesh = new THREE.Mesh(geometry, flatMaterial());
  mesh.name = 'housing';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
