#!/usr/bin/env node
// Capture a seed screenshot (and the page's metrics) from dist/tinycity.html.
import { mkdtempSync, rmSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  connectToPage,
  findChrome,
  launchChrome,
  sleep,
  waitFrames,
  withTimeout,
} from './lib/browser.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const artifactPath = path.join(root, 'dist/tinycity.html');
const SHADER_ERROR = /THREE\.WebGLProgram:\s*Shader Error|Shader Error/i;

function parseArgs(argv) {
  const opts = {
    seed: 42,
    out: 'docs/shots/spike-seed-42.png',
    width: 1600,
    height: 900,
    settle: 350,
    timeout: 30000,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--seed') opts.seed = Number(argv[++i]);
    else if (arg === '--out') opts.out = argv[++i];
    else if (arg === '--width') opts.width = Number(argv[++i]);
    else if (arg === '--height') opts.height = Number(argv[++i]);
    else if (arg === '--settle') opts.settle = Number(argv[++i]);
    else if (arg === '--timeout') opts.timeout = Number(argv[++i]);
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/shots.mjs [--seed <n>] [--out <png>] [--width <px>] [--height <px>]');
      process.exit(0);
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  if (!Number.isInteger(opts.seed) || opts.seed < 0 || opts.seed > 0xffffffff) {
    throw new Error(`invalid seed: ${opts.seed}`);
  }
  if (!Number.isFinite(opts.width) || !Number.isFinite(opts.height) || opts.width < 1 || opts.height < 1) {
    throw new Error('width and height must be positive numbers');
  }
  return opts;
}

function formatArgs(args = []) {
  return args
    .map((arg) => arg.value ?? arg.description ?? arg.unserializableValue ?? '')
    .map((value) => (typeof value === 'string' ? value : JSON.stringify(value)))
    .join(' ');
}

let opts;
try {
  opts = parseArgs(process.argv.slice(2));
} catch (error) {
  console.error(`shots: ${error.message}`);
  process.exit(2);
}

const outPath = path.resolve(root, opts.out);
const failures = [];
const errors = [];
let client = null;
let chrome = null;
let userDataDir = null;
let fatal = null;

try {
  try {
    await readFile(artifactPath, 'utf8');
  } catch {
    throw new Error('dist/tinycity.html not found — run `npm run build` first');
  }

  const chromePath = findChrome();
  userDataDir = mkdtempSync(path.join(tmpdir(), 'tinycity-shot-'));
  chrome = launchChrome(chromePath, userDataDir, { width: opts.width, height: opts.height });
  client = await connectToPage(chrome);

  client.on('Runtime.exceptionThrown', (params) => {
    const details = params.exceptionDetails ?? {};
    errors.push({
      kind: 'uncaught exception',
      text: String(details.exception?.description ?? details.text ?? 'Uncaught exception'),
    });
  });
  client.on('Runtime.consoleAPICalled', (params) => {
    const text = formatArgs(params.args ?? []);
    if (params.type === 'error' || params.type === 'assert' || SHADER_ERROR.test(text)) {
      errors.push({ kind: `console.${params.type}`, text });
    }
  });
  client.on('Log.entryAdded', (params) => {
    const entry = params.entry ?? {};
    if (entry.level === 'error' || SHADER_ERROR.test(entry.text ?? '')) {
      errors.push({
        kind: `log.${entry.level}`,
        text: `${entry.text ?? ''}${entry.url ? ` (${entry.url})` : ''}`,
      });
    }
  });

  await client.send('Runtime.enable');
  await client.send('Log.enable');
  await client.send('Page.enable');
  await client.send('Emulation.setDeviceMetricsOverride', {
    width: opts.width,
    height: opts.height,
    deviceScaleFactor: 1,
    mobile: false,
  });

  const loaded = new Promise((resolve) => client.on('Page.loadEventFired', resolve));
  const navigation = await client.send('Page.navigate', {
    url: pathToFileURL(artifactPath).href,
  });
  if (navigation.errorText) throw new Error(`Navigation failed: ${navigation.errorText}`);
  await withTimeout(loaded, 30000, 'Timed out waiting for the page load event');

  const deadline = Date.now() + opts.timeout;
  let ready = false;
  while (Date.now() < deadline) {
    try {
      const result = await client.send('Runtime.evaluate', {
        expression: 'window.__TINYCITY_READY__ === true',
        returnByValue: true,
      });
      if (result.result?.value === true) {
        ready = true;
        break;
      }
    } catch {
      /* execution context may be swapped during navigation */
    }
    await sleep(100);
  }
  if (!ready) throw new Error(`window.__TINYCITY_READY__ was not set within ${opts.timeout} ms`);

  if (opts.seed !== 42) {
    const result = await client.send('Runtime.evaluate', {
      expression: `(() => window.__TINYCITY_TEST__.applyScenario({ seed: ${opts.seed} }))()`,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    }
  }
  await waitFrames(client, 3);
  await sleep(opts.settle);

  const metricsResult = await client.send('Runtime.evaluate', {
    expression: 'window.__TINYCITY_METRICS__ || null',
    returnByValue: true,
  });
  const metrics = metricsResult.result?.value ?? null;

  const screenshot = await client.send('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: false,
  });
  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, Buffer.from(screenshot.data, 'base64'));

  const stderr = chrome.getStderr();
  if (SHADER_ERROR.test(stderr)) {
    const line = stderr.split('\n').find((entry) => SHADER_ERROR.test(entry));
    errors.push({ kind: 'shader error', text: line?.trim() ?? 'shader error in Chrome stderr' });
  }
  for (const error of errors) {
    failures.push(`${error.kind}: ${error.text}`);
  }
  console.log(`shot: ${path.relative(root, outPath)} (seed ${opts.seed}, ${opts.width}x${opts.height})`);
  if (metrics) console.log(`metrics: ${JSON.stringify(metrics)}`);
} catch (error) {
  fatal = error;
} finally {
  try {
    client?.close();
  } catch {
    /* already closed */
  }
  try {
    await chrome?.stop();
  } catch {
    /* ignore cleanup failures */
  }
  try {
    if (userDataDir) rmSync(userDataDir, { recursive: true, force: true });
  } catch {
    /* ignore cleanup failures */
  }
}

if (fatal) failures.push(fatal.message);
if (failures.length) {
  console.log('FAIL');
  for (const failure of [...new Set(failures)]) console.log(`  ✗ ${failure}`);
  process.exitCode = 1;
} else {
  console.log('PASS');
}
