#!/usr/bin/env node
// Static scan for the single-file artifact contract (PRD §7.6).
// Exported for the headless gate and tests; exits 1 on any finding when run directly.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ALLOWED_CDN_PREFIXES = [
  'https://unpkg.com/three@0.160.0/',
  'https://cdn.jsdelivr.net/npm/three@0.160.0/',
];

const FORBIDDEN_JS = [
  { name: 'TextureLoader', re: /\bTextureLoader\b/ },
  { name: 'GLTFLoader', re: /\bGLTFLoader\b/ },
  { name: 'AudioLoader', re: /\bAudioLoader\b/ },
  { name: 'FileLoader', re: /\bFileLoader\b/ },
  { name: 'ImageBitmapLoader', re: /\bImageBitmapLoader\b/ },
  { name: 'ImageLoader', re: /\bImageLoader\b/ },
  { name: 'CubeTextureLoader', re: /\bCubeTextureLoader\b/ },
  { name: 'ObjectLoader', re: /\bObjectLoader\b/ },
  { name: 'fetch()', re: /\bfetch\s*\(/ },
  { name: 'XMLHttpRequest', re: /\bXMLHttpRequest\b/ },
  { name: 'new Image()', re: /\bnew\s+Image\s*\(/ },
  { name: 'new Audio()', re: /\bnew\s+Audio\s*\(/ },
  { name: 'src= assignment', re: /\.src\s*=/ },
  { name: 'Worker', re: /\bnew\s+(?:Shared)?Worker\s*\(/ },
  { name: 'WebSocket', re: /\bnew\s+WebSocket\s*\(/ },
  { name: 'service worker', re: /\bnavigator\.serviceWorker\b/ },
];

function allowedUrl(url) {
  const trimmed = url.replace(/[),.;:]+$/, '');
  return ALLOWED_CDN_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
}

function readAttr(attrs, name) {
  const match = attrs.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return match ? match[1] ?? match[2] ?? match[3] : null;
}

function validateImportMap(body, findings) {
  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch (error) {
    findings.push(`importmap is not valid JSON: ${error.message}`);
    return;
  }
  const imports = parsed?.imports;
  if (!imports || typeof imports !== 'object' || Array.isArray(imports)) {
    findings.push('importmap has no "imports" object');
    return;
  }
  for (const key of ['three', 'three/addons/']) {
    if (typeof imports[key] !== 'string') {
      findings.push(`importmap is missing the "${key}" mapping`);
    }
  }
  for (const [key, target] of Object.entries(imports)) {
    if (typeof target !== 'string') {
      findings.push(`importmap target for "${key}" is not a string`);
    } else if (!allowedUrl(target)) {
      findings.push(`importmap target for "${key}" is not an allowed three@0.160.0 CDN URL: ${target}`);
    }
  }
  if (parsed.scopes && typeof parsed.scopes === 'object') {
    for (const [scope, mappings] of Object.entries(parsed.scopes)) {
      if (!mappings || typeof mappings !== 'object') continue;
      for (const target of Object.values(mappings)) {
        if (typeof target === 'string' && !allowedUrl(target)) {
          findings.push(`importmap scope "${scope}" target is not an allowed three@0.160.0 CDN URL: ${target}`);
        }
      }
    }
  }
}

export function scanArtifact(html) {
  const findings = [];
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
  const scriptTagCount = (html.match(/<script\b/gi) ?? []).length;
  if (scriptTagCount !== scripts.length) {
    findings.push('unterminated <script> tag');
  }

  let moduleScripts = 0;
  let importmaps = 0;
  const inlineCode = [];

  for (const match of scripts) {
    const attrs = match[1] || '';
    const body = match[2] || '';
    const type = (readAttr(attrs, 'type') || '').toLowerCase();
    const src = readAttr(attrs, 'src');
    if (src) {
      if (type === 'module') {
        findings.push(`module script has a src attribute (${src}) — must be inline`);
      } else {
        findings.push(`external script src found (${src}) — scripts must be inline`);
      }
    }
    if (type === 'module') {
      if (!src) {
        moduleScripts += 1;
        if (body.trim()) inlineCode.push(body);
      }
    } else if (type === 'importmap') {
      importmaps += 1;
      validateImportMap(body, findings);
    } else {
      findings.push(`unexpected <script> type "${type || 'classic'}" — only inline module + importmap are allowed`);
    }
  }

  if (moduleScripts !== 1) {
    findings.push(`expected exactly 1 inline module script, found ${moduleScripts}`);
  }
  if (importmaps > 1) {
    findings.push(`expected at most 1 inline importmap, found ${importmaps}`);
  }

  const links = [...html.matchAll(/<link\b[^>]*>/gi)];
  for (const match of links) {
    findings.push(`external <link> found (${match[0]}) — CSS and metadata must be inline`);
  }

  if (/<(img|audio|video|source|iframe|object|embed)\b/i.test(html)) {
    findings.push('media/embed element found — the artifact must be asset-free');
  }
  if (/<base\b/i.test(html)) {
    findings.push('<base> element found');
  }
  for (const match of html.matchAll(/<[a-zA-Z][^>]*\bsrc\s*=\s*["']?([^"'\s>]+)/g)) {
    findings.push(`src attribute found (${match[1]}) — the artifact must not reference relative or external files`);
  }

  const styleBodies = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)].map((match) => match[1] || '');
  for (const css of styleBodies) {
    if (/@import\b/i.test(css)) findings.push('CSS @import found — styles must be inline');
    if (/url\s*\(\s*["']?(?:https?:)?\/\//i.test(css)) {
      findings.push('external CSS url() found — no external assets are allowed');
    }
  }
  if ((html.match(/<style\b/gi) ?? []).length !== styleBodies.length) {
    findings.push('unterminated <style> tag');
  }

  const code = inlineCode.join('\n');
  for (const rule of FORBIDDEN_JS) {
    if (rule.re.test(code)) findings.push(`forbidden runtime API in inline code: ${rule.name}`);
  }

  const urls = [...new Set([...html.matchAll(/https?:\/\/[^\s"'<>)`]+/g)].map((match) => match[0]))];
  for (const url of urls) {
    if (!allowedUrl(url)) findings.push(`disallowed URL in artifact: ${url}`);
  }

  const uniqueFindings = [...new Set(findings)];
  return {
    ok: uniqueFindings.length === 0,
    findings: uniqueFindings,
    stats: {
      bytes: Buffer.byteLength(html, 'utf8'),
      moduleScripts,
      importmaps,
      urls,
    },
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const file = path.join(root, 'dist/tinycity.html');
  let html;
  try {
    html = await readFile(file, 'utf8');
  } catch {
    console.error('dist/tinycity.html not found — run `npm run build` first');
    process.exit(1);
  }
  const result = scanArtifact(html);
  console.log(
    `artifact: dist/tinycity.html (${result.stats.bytes} bytes, ${result.stats.moduleScripts} inline module script, ${result.stats.importmaps} importmap)`,
  );
  console.log(`urls: ${result.stats.urls.join(', ') || '(none)'}`);
  if (!result.ok) {
    for (const finding of result.findings) console.log(`  ✗ ${finding}`);
    process.exit(1);
  }
  console.log('PASS — one self-contained file, inline module script, only allowed three@0.160.0 CDN URLs');
}
