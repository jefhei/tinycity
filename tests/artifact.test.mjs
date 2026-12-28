import test from 'node:test';
import assert from 'node:assert/strict';

import { scanArtifact } from '../scripts/check-artifact.mjs';

const IMPORTMAP = `<script type="importmap">
{
  "imports": {
    "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
    "three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/"
  }
}
</script>`;

function artifact({
  head = IMPORTMAP,
  body = '<main id="app"></main>',
  script = '<script type="module">import * as THREE from "three"; window.REV = THREE.REVISION;</script>',
} = {}) {
  return `<!doctype html><html><head>${head}<style>body{margin:0}</style></head><body>${body}${script}</body></html>`;
}

test('a valid single-file artifact scans clean', () => {
  const result = scanArtifact(artifact());
  assert.equal(result.ok, true, result.findings.join('; '));
  assert.equal(result.stats.moduleScripts, 1);
  assert.equal(result.stats.importmaps, 1);
  assert.deepEqual(result.stats.urls, [
    'https://unpkg.com/three@0.160.0/build/three.module.js',
    'https://unpkg.com/three@0.160.0/examples/jsm/',
  ]);
});

test('rejects an external module script', () => {
  const result = scanArtifact(
    artifact({ script: '<script type="module" src="./main.js"></script>' }),
  );
  assert.equal(result.ok, false);
  assert.ok(result.findings.some((finding) => finding.includes('src attribute')));
  assert.ok(result.findings.some((finding) => finding.includes('expected exactly 1 inline module script')));
});

test('rejects a disallowed external URL', () => {
  const result = scanArtifact(
    artifact({
      script:
        '<script type="module">const url = "https://example.com/three@0.160.0/build/three.module.js";</script>',
    }),
  );
  assert.equal(result.ok, false);
  assert.ok(result.findings.some((finding) => finding.includes('disallowed URL')));
});

test('rejects fetch, asset loaders and media elements', () => {
  const result = scanArtifact(
    artifact({
      body: '<img src="x.png">',
      script:
        '<script type="module">fetch("x"); const l = new THREE.TextureLoader(); const g = new GLTFLoader();</script>',
    }),
  );
  assert.equal(result.ok, false);
  assert.ok(result.findings.some((finding) => finding.includes('media/embed element')));
  assert.ok(result.findings.some((finding) => finding.includes('fetch()')));
  assert.ok(result.findings.some((finding) => finding.includes('TextureLoader')));
  assert.ok(result.findings.some((finding) => finding.includes('GLTFLoader')));
});

test('rejects a second script or a non-module script', () => {
  const extra = scanArtifact(
    artifact({
      script:
        '<script type="module">window.REV = "160";</script><script type="module">window.REV = "161";</script>',
    }),
  );
  assert.equal(extra.ok, false);
  assert.ok(extra.findings.some((finding) => finding.includes('expected exactly 1 inline module script')));

  const classic = scanArtifact(
    artifact({ script: '<script>window.REV = "160";</script>' }),
  );
  assert.equal(classic.ok, false);
  assert.ok(classic.findings.some((finding) => finding.includes('unexpected <script> type')));
});

test('requires importmap mappings to use the allowed three@0.160.0 CDN', () => {
  const badCdn = scanArtifact(
    artifact({
      head: IMPORTMAP.replace('https://unpkg.com/three@0.160.0/', 'https://unpkg.com/three@0.161.0/'),
    }),
  );
  assert.equal(badCdn.ok, false);
  assert.ok(badCdn.findings.some((finding) => finding.includes('disallowed URL')));
  assert.ok(badCdn.findings.some((finding) => finding.includes('importmap target')));

  const missingAddons = scanArtifact(
    artifact({
      head: `<script type="importmap">{"imports":{"three":"https://unpkg.com/three@0.160.0/build/three.module.js"}}</script>`,
    }),
  );
  assert.equal(missingAddons.ok, false);
  assert.ok(missingAddons.findings.some((finding) => finding.includes('three/addons/')));
});

test('rejects multiple importmaps and external stylesheets', () => {
  const result = scanArtifact(
    artifact({
      head: `${IMPORTMAP}${IMPORTMAP}<link rel="stylesheet" href="https://unpkg.com/three@0.160.0/style.css">`,
    }),
  );
  assert.equal(result.ok, false);
  assert.ok(result.findings.some((finding) => finding.includes('expected at most 1 inline importmap')));
  assert.ok(result.findings.some((finding) => finding.includes('external <link>')));
});
