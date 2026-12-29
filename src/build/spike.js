/** Builds the complete M0-T2 spike scene from its generated layout. */
import * as THREE from 'three';
import { buildHousing } from './housing.js';
import { buildRoads } from './roads.js';
import { buildSkyDome } from './sky.js';
import { buildClouds } from './clouds.js';
import { buildTile } from './tile.js';
import { buildWater } from './water.js';

export function buildSpikeCity(spec) {
  const root = new THREE.Group();
  root.name = `tinycity-${spec.seed}`;

  const kits = {
    tile: buildTile(spec),
    water: buildWater(spec),
    roads: buildRoads(spec),
    housing: buildHousing(spec),
    sky: buildSkyDome(),
    clouds: buildClouds(spec),
  };
  root.add(kits.tile, kits.water, kits.roads, kits.housing, kits.sky, kits.clouds);

  return {
    root,
    kits,
    dispose() {
      root.traverse((object) => {
        if (!object.isMesh) return;
        object.geometry?.dispose();
        if (Array.isArray(object.material)) {
          for (const material of object.material) material.dispose();
        } else {
          object.material?.dispose();
        }
      });
      if (root.parent) root.parent.remove(root);
    },
  };
}
