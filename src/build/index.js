/** City builder spine. M1-T4 terrain/water/backdrop plus M2-T1 roads. */
import * as THREE from 'three';
import palette from '../data/palette.js';
import { build as buildTile } from './tile.js';
import { build as buildWater } from './water.js';
import { build as buildRoads } from './roads.js';
import { build as buildHousing } from './housing.js';
import { build as buildSky } from './sky.js';
import { build as buildClouds } from './clouds.js';

export function buildCity(spec, ctx = {}) {
  const root = new THREE.Group();
  const state = {
    time: 0,
    weather: 'clear',
    quality: ctx.quality ?? 'med',
  };
  let kits = null;
  let disposed = false;

  function disposeKits() {
    if (!kits) return;
    for (const kit of Object.values(kits)) kit.dispose?.();
    for (const kit of Object.values(kits)) root.remove(kit.group);
    kits = null;
  }

  function mount(nextSpec) {
    const context = {
      ...ctx,
      palette: ctx.palette ?? palette,
      quality: state.quality,
    };
    kits = {
      tile: buildTile(nextSpec, context),
      water: buildWater(nextSpec, context),
      roads: buildRoads(nextSpec, context),
      housing: buildHousing(nextSpec, context),
      sky: buildSky(nextSpec, context),
      clouds: buildClouds(nextSpec, context),
    };
    root.name = `tinycity-${nextSpec.seed}`;
    root.add(
      kits.tile.group,
      kits.water.group,
      kits.roads.group,
      kits.housing.group,
      kits.sky.group,
      kits.clouds.group,
    );
  }

  mount(spec);

  return {
    root,
    get kits() {
      return kits;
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
