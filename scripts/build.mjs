#!/usr/bin/env node
// Bundle src/main.js with esbuild (Three.js URL imports stay external) and
// inline the JS + CSS into a single dist/tinycity.html (PRD §7.6).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const templatePath = path.join(root, 'index.html');
const cssPath = path.join(root, 'src/styles.css');
const entryPath = path.join(root, 'src/main.js');
const outDir = path.join(root, 'dist');
const outFile = path.join(outDir, 'tinycity.html');

const STYLE_TAG = /<link\s+rel="stylesheet"\s+href="\.\/src\/styles\.css"\s*\/?>/i;
const SCRIPT_TAG = /<script\s+type="module"\s+src="\.\/src\/main\.js"\s*><\/script>/i;

const template = await readFile(templatePath, 'utf8');
if (!STYLE_TAG.test(template)) {
  throw new Error('index.html template is missing the dev stylesheet link');
}
if (!SCRIPT_TAG.test(template)) {
  throw new Error('index.html template is missing the dev module script tag');
}

const css = await readFile(cssPath, 'utf8');

const result = await build({
  entryPoints: [entryPath],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'browser',
  target: 'es2020',
  external: ['three', 'three/addons/*', 'https://*', 'http://*'],
  minify: false,
  legalComments: 'none',
  logLevel: 'warning',
});

const output = result.outputFiles?.[0];
if (!output) throw new Error('esbuild produced no output');

const js = output.text.replace(/<\/script/gi, '<\\/script');
const safeCss = css.replace(/<\/style/gi, '<\\/style');

const html = template
  .replace(STYLE_TAG, () => `<style>\n${safeCss}\n</style>`)
  .replace(SCRIPT_TAG, () => `<script type="module">\n${js}\n</script>`);

if (/<script\b[^>]*\btype=["']module["'][^>]*\bsrc=/i.test(html)) {
  throw new Error('Built artifact still references an external module script');
}
if (/<link\b[^>]*\bhref\s*=/i.test(html)) {
  throw new Error('Built artifact still references an external stylesheet');
}

await mkdir(outDir, { recursive: true });
await writeFile(outFile, html, 'utf8');

const raw = Buffer.byteLength(html, 'utf8');
const gz = gzipSync(html).length;
console.log(
  `built dist/tinycity.html — ${(raw / 1024).toFixed(1)} KB (${(gz / 1024).toFixed(1)} KB gzip), module JS ${(Buffer.byteLength(js) / 1024).toFixed(1)} KB`,
);
