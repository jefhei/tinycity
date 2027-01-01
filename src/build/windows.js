/** Shared per-window lit geometry builder and material for all town kits. */
import * as THREE from 'three';
import palette from '../data/palette.js';
import { colorOf } from './geometry.js';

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

export class WindowBuilder {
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

export function createWindowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uNight: { value: 0 },
      uGlass: { value: colorOf(palette.modern.glass).clone() },
      uGlow: { value: colorOf(palette.glow).clone() },
    },
    vertexShader: WINDOW_VERTEX_SHADER,
    fragmentShader: WINDOW_FRAGMENT_SHADER,
    side: THREE.FrontSide,
  });
}
