/** Sky-dome gradient backdrop. */
import * as THREE from 'three';
import palette from '../data/palette.js';
import { colorOf } from './geometry.js';

export function buildSkyDome() {
  const geometry = new THREE.SphereGeometry(240, 32, 16);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: colorOf(palette.sky.golden.top).clone() },
      uHorizon: { value: colorOf(palette.sky.golden.horizon).clone() },
      uBottom: { value: colorOf(palette.sky.day.top).clone() },
    },
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vDirection = worldPosition.xyz - cameraPosition;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uBottom;
      varying vec3 vDirection;

      void main() {
        vec3 dir = normalize(vDirection);
        float h = dir.y;
        vec3 upper = mix(uHorizon, uTop, smoothstep(0.0, 0.72, h));
        vec3 color = mix(uBottom, upper, smoothstep(-0.35, 0.0, h));
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sky';
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

export function build(spec, ctx = {}) {
  const mesh = buildSkyDome();
  const group = new THREE.Group();
  group.name = 'sky-kit';
  group.add(mesh);
  let disposed = false;
  return {
    group,
    mesh,
    dispose() {
      if (disposed) return;
      disposed = true;
      mesh.geometry?.dispose();
      mesh.material?.dispose();
      group.remove(mesh);
    },
  };
}
