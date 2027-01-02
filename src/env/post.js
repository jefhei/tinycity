/** Tilt-shift, soft bloom and light vignette driven by the §10 quality ladder. */
import * as THREE from 'three';

const QUALITY_PRESETS = {
  low: {
    tiltPasses: 0,
    tiltStrength: 0,
    bloom: false,
    bloomIntensity: 0,
    vignette: 0.12,
  },
  med: {
    tiltPasses: 1,
    tiltStrength: 0.009,
    bloom: true,
    bloomIntensity: 0.24,
    vignette: 0.16,
  },
  high: {
    tiltPasses: 2,
    tiltStrength: 0.011,
    bloom: true,
    bloomIntensity: 0.28,
    vignette: 0.16,
  },
};

const FULLSCREEN_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const COMPOSITE_FRAGMENT = `
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  uniform vec2 uResolution;
  uniform float uFocus;
  uniform float uBand;
  uniform float uTiltStrength;
  uniform float uTiltPasses;
  uniform float uBloomIntensity;
  uniform float uVignette;
  varying vec2 vUv;

  vec3 sceneAt(vec2 uv) {
    return texture2D(tScene, uv).rgb;
  }

  void main() {
    vec2 resolution = max(uResolution, vec2(1.0));
    float aspect = resolution.x / resolution.y;
    float dist = abs(vUv.y - uFocus);
    float amount = smoothstep(uBand, 0.5, dist);
    vec3 color = sceneAt(vUv);

    if (amount > 0.001 && uTiltPasses > 0.5) {
      vec2 radius = vec2(uTiltStrength / aspect, uTiltStrength) * amount;
      vec3 acc;
      if (uTiltPasses > 1.5) {
        vec2 inner = radius;
        vec2 outer = radius * 1.75;
        acc = color * 0.16;
        acc += sceneAt(vUv + vec2(inner.x, 0.0)) * 0.08;
        acc += sceneAt(vUv - vec2(inner.x, 0.0)) * 0.08;
        acc += sceneAt(vUv + vec2(0.0, inner.y)) * 0.08;
        acc += sceneAt(vUv - vec2(0.0, inner.y)) * 0.08;
        acc += sceneAt(vUv + inner * 0.7071) * 0.08;
        acc += sceneAt(vUv - inner * 0.7071) * 0.08;
        acc += sceneAt(vUv + vec2(inner.x, -inner.y) * 0.7071) * 0.08;
        acc += sceneAt(vUv + vec2(-inner.x, inner.y) * 0.7071) * 0.08;
        acc += sceneAt(vUv + vec2(outer.x, 0.0)) * 0.025;
        acc += sceneAt(vUv - vec2(outer.x, 0.0)) * 0.025;
        acc += sceneAt(vUv + vec2(0.0, outer.y)) * 0.025;
        acc += sceneAt(vUv - vec2(0.0, outer.y)) * 0.025;
        acc += sceneAt(vUv + outer * 0.7071) * 0.025;
        acc += sceneAt(vUv - outer * 0.7071) * 0.025;
        acc += sceneAt(vUv + vec2(outer.x, -outer.y) * 0.7071) * 0.025;
        acc += sceneAt(vUv + vec2(-outer.x, outer.y) * 0.7071) * 0.025;
      } else {
        acc = color * 0.2;
        acc += sceneAt(vUv + vec2(radius.x, 0.0)) * 0.1;
        acc += sceneAt(vUv - vec2(radius.x, 0.0)) * 0.1;
        acc += sceneAt(vUv + vec2(0.0, radius.y)) * 0.1;
        acc += sceneAt(vUv - vec2(0.0, radius.y)) * 0.1;
        acc += sceneAt(vUv + radius * 0.7071) * 0.1;
        acc += sceneAt(vUv - radius * 0.7071) * 0.1;
        acc += sceneAt(vUv + vec2(radius.x, -radius.y) * 0.7071) * 0.1;
        acc += sceneAt(vUv + vec2(-radius.x, radius.y) * 0.7071) * 0.1;
      }
      color = acc;
    }

    if (uBloomIntensity > 0.0) {
      color += texture2D(tBloom, vUv).rgb * uBloomIntensity;
    }

    vec2 vignettePoint = vUv - 0.5;
    vignettePoint.x *= aspect;
    float vignette =
      1.0 - uVignette * smoothstep(0.35, 0.85, length(vignettePoint));
    color *= vignette;

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const EXTRACT_FRAGMENT = `
  uniform sampler2D tScene;
  uniform float uThreshold;
  varying vec2 vUv;

  void main() {
    vec3 color = texture2D(tScene, vUv).rgb;
    float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
    float contribution = max(luminance - uThreshold, 0.0) / max(luminance, 0.0001);
    gl_FragColor = vec4(color * contribution, 1.0);
  }
`;

const BLUR_FRAGMENT = `
  uniform sampler2D tDiffuse;
  uniform vec2 uDirection;
  uniform vec2 uTexelSize;
  varying vec2 vUv;

  void main() {
    vec2 step = uDirection * uTexelSize;
    vec3 color = texture2D(tDiffuse, vUv).rgb * 0.227;
    color += texture2D(tDiffuse, vUv + step * 1.3846).rgb * 0.3162;
    color += texture2D(tDiffuse, vUv - step * 1.3846).rgb * 0.3162;
    color += texture2D(tDiffuse, vUv + step * 3.2308).rgb * 0.0702;
    color += texture2D(tDiffuse, vUv - step * 3.2308).rgb * 0.0702;
    gl_FragColor = vec4(color, 1.0);
  }
`;

export function createTiltShiftPipeline(renderer) {
  const sceneTarget = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false,
  });
  const bloomTargetA = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
  });
  const bloomTargetB = bloomTargetA.clone();

  const postScene = new THREE.Scene();
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const compositeMaterial = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: sceneTarget.texture },
      tBloom: { value: bloomTargetA.texture },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uFocus: { value: 0.5 },
      uBand: { value: 0.18 },
      uTiltStrength: { value: 0.009 },
      uTiltPasses: { value: 1 },
      uBloomIntensity: { value: 0.24 },
      uVignette: { value: 0.16 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: FULLSCREEN_VERTEX,
    fragmentShader: COMPOSITE_FRAGMENT,
  });
  const extractMaterial = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: sceneTarget.texture },
      uThreshold: { value: 0.8 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: FULLSCREEN_VERTEX,
    fragmentShader: EXTRACT_FRAGMENT,
  });
  const blurMaterial = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: bloomTargetA.texture },
      uDirection: { value: new THREE.Vector2(1, 0) },
      uTexelSize: { value: new THREE.Vector2(1, 1) },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: FULLSCREEN_VERTEX,
    fragmentShader: BLUR_FRAGMENT,
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), compositeMaterial);
  quad.frustumCulled = false;
  postScene.add(quad);

  let quality = 'med';
  let disposed = false;

  function setQuality(nextQuality) {
    quality = QUALITY_PRESETS[nextQuality] ? nextQuality : 'med';
    const preset = QUALITY_PRESETS[quality];
    compositeMaterial.uniforms.uTiltPasses.value = preset.tiltPasses;
    compositeMaterial.uniforms.uTiltStrength.value = preset.tiltStrength;
    compositeMaterial.uniforms.uBloomIntensity.value = preset.bloomIntensity;
    compositeMaterial.uniforms.uVignette.value = preset.vignette;
  }

  setQuality('med');

  return {
    target: sceneTarget,
    postScene,
    postCamera,
    material: compositeMaterial,
    getQuality: () => quality,
    setQuality,
    setSize(width, height) {
      const w = Math.max(1, Math.floor(width));
      const h = Math.max(1, Math.floor(height));
      sceneTarget.setSize(w, h);
      const bw = Math.max(1, Math.floor(w / 2));
      const bh = Math.max(1, Math.floor(h / 2));
      bloomTargetA.setSize(bw, bh);
      bloomTargetB.setSize(bw, bh);
      compositeMaterial.uniforms.uResolution.value.set(w, h);
      blurMaterial.uniforms.uTexelSize.value.set(1 / bw, 1 / bh);
    },
    render(scene, camera) {
      if (disposed) return;
      const preset = QUALITY_PRESETS[quality];

      renderer.setRenderTarget(sceneTarget);
      renderer.render(scene, camera);

      if (preset.bloom) {
        quad.material = extractMaterial;
        renderer.setRenderTarget(bloomTargetA);
        renderer.render(postScene, postCamera);

        quad.material = blurMaterial;
        blurMaterial.uniforms.tDiffuse.value = bloomTargetA.texture;
        blurMaterial.uniforms.uDirection.value.set(1, 0);
        renderer.setRenderTarget(bloomTargetB);
        renderer.render(postScene, postCamera);

        blurMaterial.uniforms.tDiffuse.value = bloomTargetB.texture;
        blurMaterial.uniforms.uDirection.value.set(0, 1);
        renderer.setRenderTarget(bloomTargetA);
        renderer.render(postScene, postCamera);
      }

      quad.material = compositeMaterial;
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCamera);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      sceneTarget.dispose();
      bloomTargetA.dispose();
      bloomTargetB.dispose();
      compositeMaterial.dispose();
      extractMaterial.dispose();
      blurMaterial.dispose();
      quad.geometry.dispose();
    },
  };
}
