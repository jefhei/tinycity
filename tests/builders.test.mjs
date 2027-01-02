import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { CANONICAL_SEEDS } from '../src/core/seeds.js';
import generateCity from '../src/generate/index.js';
import { buildCity } from '../src/build/index.js';
import { createTiltShiftPipeline } from '../src/env/post.js';

test('buildCity satisfies the builder contract and disposes cleanly', () => {
  for (const seed of CANONICAL_SEEDS) {
    const scene = new THREE.Scene();
    const before = scene.children.length;
    const city = buildCity(generateCity(seed), { quality: 'med' });
    let meshes = 0;
    city.root.traverse((object) => {
      if (object.isMesh) meshes += 1;
    });
    assert.ok(meshes >= 1, `seed ${seed}: root must contain at least one mesh`);
    for (const method of [
      'update',
      'setTime',
      'setWeather',
      'setQuality',
      'rebuild',
      'dispose',
    ]) {
      assert.equal(typeof city[method], 'function', `seed ${seed}: ${method}`);
    }
    scene.add(city.root);
    assert.equal(scene.children.length, before + 1);
    assert.doesNotThrow(() => city.update(0.016, {}));
    assert.doesNotThrow(() => city.setTime(12));
    assert.doesNotThrow(() => city.setWeather('clear', true));
    assert.doesNotThrow(() => city.setQuality('low'));
    city.dispose();
    assert.equal(scene.children.length, before);
    assert.equal(city.root.children.length, 0);
    assert.doesNotThrow(() => city.dispose());
  }
});

test('every kit dispose is idempotent and rebuild replaces the window mesh', () => {
  const city = buildCity(generateCity(42), { quality: 'med' });
  for (const kit of Object.values(city.kits)) {
    assert.equal(typeof kit.dispose, 'function');
    assert.doesNotThrow(() => kit.dispose());
    assert.doesNotThrow(() => kit.dispose());
  }
  assert.doesNotThrow(() => city.dispose());

  const rebuilt = buildCity(generateCity(42), { quality: 'med' });
  const firstWindows = rebuilt.windows;
  rebuilt.rebuild(generateCity(1337));
  assert.notEqual(rebuilt.windows, firstWindows);
  assert.equal(rebuilt.windowStats.windowMeshes, 1);
  rebuilt.dispose();
});

test('housing and modern windows merge into one single lit mesh', () => {
  for (const seed of CANONICAL_SEEDS) {
    const city = buildCity(generateCity(seed), { quality: 'med' });
    assert.equal(city.windowStats.windowMeshes, 1, `seed ${seed}`);
    const windowMeshes = [];
    city.root.traverse((object) => {
      if (object.isMesh && object.name === 'city-windows') windowMeshes.push(object);
    });
    assert.equal(windowMeshes.length, 1, `seed ${seed}`);
    const mesh = windowMeshes[0];
    assert.equal(mesh, city.windows);
    const lit = mesh.geometry.getAttribute('lit');
    const positions = mesh.geometry.getAttribute('position');
    assert.ok(lit);
    assert.equal(lit.itemSize, 1);
    assert.equal(positions.count % 6, 0);
    const quads = positions.count / 6;
    assert.equal(quads, city.windowStats.windowQuads);
    let litVertices = 0;
    for (let i = 0; i < lit.count; i += 1) {
      const value = lit.getX(i);
      assert.ok(value === 0 || value === 1);
      litVertices += value;
    }
    assert.equal(litVertices / 6, city.windowStats.litWindows);
    assert.ok(city.windowStats.litWindows / quads >= 0.8, `seed ${seed} lit ratio`);
    assert.equal(
      city.kits.housing.stats.windowQuads + city.kits.modern.stats.windowQuads,
      quads,
    );
    assert.ok(city.kits.housing.stats.windowQuads > 0);
    assert.ok(city.kits.modern.stats.windowQuads > 0);
    assert.equal(city.windowMaterial.uniforms.uNight.value, 0);
    assert.equal(city.kits.props.lampMaterial.emissiveIntensity, 0);
    city.dispose();
  }

  const first = buildCity(generateCity(42), { quality: 'med' });
  const second = buildCity(generateCity(42), { quality: 'med' });
  assert.deepEqual(
    Array.from(first.windows.geometry.getAttribute('lit').array),
    Array.from(second.windows.geometry.getAttribute('lit').array),
  );
  first.dispose();
  second.dispose();
});

test('post pipeline exposes the quality hooks for tilt-shift, bloom and vignette', () => {
  const post = createTiltShiftPipeline({});
  assert.equal(post.getQuality(), 'med');
  post.setQuality('high');
  assert.equal(post.getQuality(), 'high');
  assert.equal(post.material.uniforms.uTiltPasses.value, 2);
  assert.ok(post.material.uniforms.uBloomIntensity.value > 0);
  assert.ok(post.material.uniforms.uVignette.value > 0);
  post.setQuality('low');
  assert.equal(post.getQuality(), 'low');
  assert.equal(post.material.uniforms.uTiltPasses.value, 0);
  assert.equal(post.material.uniforms.uBloomIntensity.value, 0);
  assert.ok(post.material.uniforms.uVignette.value > 0);
  post.setSize(640, 360);
  assert.equal(post.target.width, 640);
  assert.equal(post.target.height, 360);
  assert.deepEqual(post.material.uniforms.uResolution.value.toArray(), [640, 360]);
  assert.doesNotThrow(() => post.dispose());
  assert.doesNotThrow(() => post.dispose());
});
