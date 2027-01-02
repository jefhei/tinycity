/** City builder spine. Terrain, water, roads, houses, modern blocks and sky. */
import * as THREE from 'three';
import palette from '../data/palette.js';
import { build as buildTile } from './tile.js';
import { build as buildWater } from './water.js';
import { build as buildRoads } from './roads.js';
import { build as buildHousing } from './housing.js';
import { build as buildModern } from './modern.js';
import { build as buildLandmarks } from './landmarks.js';
import { build as buildProps } from './props.js';
import { build as buildSky } from './sky.js';
import { build as buildClouds } from './clouds.js';
import { WindowBuilder, createWindowMaterial } from './windows.js';

export function buildCity(spec, ctx = {}) {
  const root = new THREE.Group();
  const state = {
    time: 0,
    weather: 'clear',
    quality: ctx.quality ?? 'med',
  };
  let kits = null;
  let windowLayer = null;
  let disposed = false;

  function disposeKits() {
    if (kits) {
      for (const kit of Object.values(kits)) kit.dispose?.();
      for (const kit of Object.values(kits)) root.remove(kit.group);
      kits = null;
    }
    if (windowLayer) {
      windowLayer.mesh.geometry?.dispose();
      windowLayer.mesh.material?.dispose();
      root.remove(windowLayer.mesh);
      windowLayer = null;
    }
  }

  function mount(nextSpec) {
    const windowBuilder = new WindowBuilder();
    const context = {
      ...ctx,
      palette: ctx.palette ?? palette,
      quality: state.quality,
      windowSink: windowBuilder,
    };
    kits = {
      tile: buildTile(nextSpec, context),
      water: buildWater(nextSpec, context),
      roads: buildRoads(nextSpec, context),
      housing: buildHousing(nextSpec, context),
      modern: buildModern(nextSpec, context),
      landmarks: buildLandmarks(nextSpec, context),
      props: buildProps(nextSpec, context),
      sky: buildSky(nextSpec, context),
      clouds: buildClouds(nextSpec, context),
    };
    root.name = `tinycity-${nextSpec.seed}`;
    root.add(
      kits.tile.group,
      kits.water.group,
      kits.roads.group,
      kits.housing.group,
      kits.modern.group,
      kits.landmarks.group,
      kits.props.group,
      kits.sky.group,
      kits.clouds.group,
    );

    const windowGeometry = windowBuilder.build();
    if (windowBuilder.quads > 0) {
      const windowMaterial = createWindowMaterial();
      const windowMesh = new THREE.Mesh(windowGeometry, windowMaterial);
      windowMesh.name = 'city-windows';
      windowMesh.castShadow = false;
      windowMesh.receiveShadow = false;
      windowLayer = {
        mesh: windowMesh,
        material: windowMaterial,
        stats: {
          windowMeshes: 1,
          windowQuads: windowBuilder.quads,
          litWindows: windowBuilder.litCount,
        },
      };
      root.add(windowMesh);
    } else {
      windowGeometry.dispose();
      windowLayer = null;
    }
  }

  mount(spec);

  return {
    root,
    get kits() {
      return kits;
    },
    get windows() {
      return windowLayer?.mesh ?? null;
    },
    get windowMaterial() {
      return windowLayer?.material ?? null;
    },
    get windowStats() {
      return (
        windowLayer?.stats ?? {
          windowMeshes: 0,
          windowQuads: 0,
          litWindows: 0,
        }
      );
    },
    update(dt, env) {
      if (disposed) return;
      kits?.water?.update?.(dt, env);
    },
    setTime(time) {
      state.time = time;
    },
    setWeather(weather, instant) {
      state.weather = weather;
    },
    setQuality(quality) {
      state.quality = quality;
    },
    rebuild(nextSpec) {
      if (disposed) throw new Error('cannot rebuild a disposed city');
      disposeKits();
      mount(nextSpec);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      disposeKits();
      if (root.parent) root.parent.remove(root);
    },
  };
}
