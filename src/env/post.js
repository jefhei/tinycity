/** Half-resolution-free tilt-shift hybrid pipeline: render to an HDR target, then blur by screen-Y band. */
import * as THREE from 'three';

export function createTiltShiftPipeline(renderer) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false,
  });
  const postScene = new THREE.Scene();
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: target.texture },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uFocus: { value: 0.5 },
      uBand: { value: 0.18 },
      uStrength: { value: 0.01 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uResolution;
      uniform float uFocus;
      uniform float uBand;
      uniform float uStrength;
      varying vec2 vUv;

      void main() {
        float dist = abs(vUv.y - uFocus);
        float amount = smoothstep(uBand, 0.5, dist);
        float radius = amount * uStrength;
        float aspect = uResolution.x / uResolution.y;
        vec2 offset = vec2(radius / aspect, radius);
        vec3 color = texture2D(tDiffuse, vUv).rgb;
        if (amount > 0.001) {
          vec3 acc = color * 0.2;
          acc += texture2D(tDiffuse, vUv + vec2(offset.x, 0.0)).rgb * 0.1;
          acc += texture2D(tDiffuse, vUv + vec2(-offset.x, 0.0)).rgb * 0.1;
          acc += texture2D(tDiffuse, vUv + vec2(0.0, offset.y)).rgb * 0.1;
          acc += texture2D(tDiffuse, vUv + vec2(0.0, -offset.y)).rgb * 0.1;
          acc += texture2D(tDiffuse, vUv + vec2(offset.x, offset.y) * 0.7071).rgb * 0.1;
          acc += texture2D(tDiffuse, vUv + vec2(-offset.x, offset.y) * 0.7071).rgb * 0.1;
          acc += texture2D(tDiffuse, vUv + vec2(offset.x, -offset.y) * 0.7071).rgb * 0.1;
          acc += texture2D(tDiffuse, vUv + vec2(-offset.x, -offset.y) * 0.7071).rgb * 0.1;
          color = acc;
        }
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  postScene.add(quad);

  return {
    target,
    postScene,
    postCamera,
    material,
    setSize(width, height) {
      target.setSize(width, height);
      material.uniforms.uResolution.value.set(width, height);
    },
    render(scene, camera) {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCamera);
    },
    dispose() {
      target.dispose();
      material.dispose();
      quad.geometry.dispose();
    },
  };
}
