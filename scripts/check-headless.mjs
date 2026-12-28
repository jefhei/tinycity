#!/usr/bin/env node
// Headless runtime gate: load dist/tinycity.html in headless Chrome (SwiftShader)
// and fail on any console error, uncaught exception or THREE.WebGLProgram:
// Shader Error. With --seeds/--times/--weather/--views it walks each scenario
// through window.__TINYCITY_TEST__.applyScenario (PRD §8).
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { scanArtifact } from './check-artifact.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const artifactPath = path.join(root, 'dist/tinycity.html');

const CANONICAL_SEEDS = [42, 1337, 2026, 9001];
const DEFAULT_STATE = { seed: 42, timeOfDay: 17, weather: 'clear', view: 'diorama' };
const WEATHERS = ['clear', 'rain', 'snow'];
const VIEWS = ['diorama', 'street', 'aerial', 'harbour', 'modern'];
const SHADER_ERROR = /THREE\.WebGLProgram:\s*Shader Error|Shader Error/i;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const USAGE = `Usage: node scripts/check-headless.mjs [options]

  --seeds    <n,n,...|canonical|all-canonical>  seeds to visit (default 42)
  --times    <h,h,...>                           hours 0..24 (default 17)
  --weather  <clear,rain,snow>                   weather states (default clear)
  --views    <diorama,street,aerial,harbour,modern>  camera views (default diorama)
  --timeout  <ms>                                readiness timeout (default 30000)
  --help                                         show this help

With no scenario flags the gate loads the artifact once and checks the console.`;

function parseCsv(value) {
  return value.split(',').map((token) => token.trim()).filter(Boolean);
}

function parseSeeds(value) {
  const tokens = parseCsv(value);
  if (!tokens.length) throw new Error('--seeds needs at least one seed');
  const seeds = [];
  for (const token of tokens) {
    if (token === 'canonical' || token === 'all-canonical') {
      seeds.push(...CANONICAL_SEEDS);
      continue;
    }
    if (!/^\d+$/.test(token)) throw new Error(`invalid seed: ${token}`);
    const seed = Number(token);
    if (!Number.isSafeInteger(seed) || seed > 0xffffffff) {
      throw new Error(`seed out of uint32 range: ${token}`);
    }
    seeds.push(seed);
  }
  return [...new Set(seeds)];
}

function parseTimes(value) {
  const tokens = parseCsv(value);
  if (!tokens.length) throw new Error('--times needs at least one time');
  return tokens.map((token) => {
    const time = Number(token);
    if (!Number.isFinite(time) || time < 0 || time > 24) {
      throw new Error(`invalid time: ${token}`);
    }
    return time;
  });
}

function parseEnumList(value, allowed, name) {
  const tokens = parseCsv(value);
  if (!tokens.length) throw new Error(`--${name} needs at least one value`);
  for (const token of tokens) {
    if (!allowed.includes(token)) {
      throw new Error(`invalid ${name}: ${token} (expected ${allowed.join('|')})`);
    }
  }
  return tokens;
}

function parseArgs(argv) {
  const opts = {
    seeds: null,
    times: null,
    weather: null,
    views: null,
    timeout: 30000,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    let arg = argv[i];
    let inlineValue;
    if (arg.startsWith('--') && arg.includes('=')) {
      const eq = arg.indexOf('=');
      inlineValue = arg.slice(eq + 1);
      arg = arg.slice(0, eq);
    }
    const readValue = () => {
      if (inlineValue !== undefined) return inlineValue;
      if (i + 1 >= argv.length) throw new Error(`${arg} needs a value`);
      i += 1;
      return argv[i];
    };
    switch (arg) {
      case '--seeds':
        if (opts.seeds) throw new Error('--seeds given more than once');
        opts.seeds = parseSeeds(readValue());
        break;
      case '--times':
        if (opts.times) throw new Error('--times given more than once');
        opts.times = parseTimes(readValue());
        break;
      case '--weather':
      case '--weathers':
        if (opts.weather) throw new Error('--weather given more than once');
        opts.weather = parseEnumList(readValue(), WEATHERS, 'weather');
        break;
      case '--views':
        if (opts.views) throw new Error('--views given more than once');
        opts.views = parseEnumList(readValue(), VIEWS, 'views');
        break;
      case '--timeout': {
        const timeout = Number(readValue());
        if (!Number.isFinite(timeout) || timeout <= 0) throw new Error('--timeout must be a positive number');
        opts.timeout = timeout;
        break;
      }
      case '--help':
      case '-h':
        opts.help = true;
        break;
      default:
        throw new Error(`unknown argument: ${arg}`);
    }
  }
  return opts;
}

function buildScenarios(opts) {
  if (!opts.seeds && !opts.times && !opts.weather && !opts.views) return null;
  const seeds = opts.seeds ?? [DEFAULT_STATE.seed];
  const times = opts.times ?? [DEFAULT_STATE.timeOfDay];
  const weather = opts.weather ?? [DEFAULT_STATE.weather];
  const views = opts.views ?? [DEFAULT_STATE.view];
  const scenarios = [];
  for (const seed of seeds) {
    for (const timeOfDay of times) {
      for (const weatherState of weather) {
        for (const view of views) {
          scenarios.push({ seed, timeOfDay, weather: weatherState, view });
        }
      }
    }
  }
  return scenarios;
}

function findChrome() {
  const candidates = [
    process.env.CHROME_BIN,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error('No Chrome/Chromium binary found (set CHROME_BIN)');
}

function launchChrome(chromePath, userDataDir) {
  const args = [
    '--headless=new',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--enable-unsafe-swiftshader',
    '--enable-logging=stderr',
    '--hide-scrollbars',
    '--mute-audio',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--window-size=1280,720',
    '--force-device-scale-factor=1',
    '--remote-debugging-port=0',
    '--remote-allow-origins=*',
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ];
  const child = spawn(chromePath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  const endpoint = new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('Timed out waiting for Chrome DevTools endpoint')),
      20000,
    );
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const match = stderr.match(/DevTools listening on (ws:\/\/\S+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited before DevTools was ready (code ${code}):\n${stderr.slice(-2000)}`));
    });
  });
  return {
    child,
    endpoint,
    getStderr: () => stderr,
    async stop() {
      if (child.exitCode !== null || child.signalCode !== null) return;
      await new Promise((resolve) => {
        const killer = setTimeout(() => {
          child.kill('SIGKILL');
          resolve();
        }, 2000);
        child.once('exit', () => {
          clearTimeout(killer);
          resolve();
        });
        child.kill('SIGTERM');
      });
    },
  };
}

class CdpClient {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.nextId = 0;
    this.pending = new Map();
    this.handlers = new Map();
    this.ws.addEventListener('message', (event) => {
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      if (message.id) {
        const waiter = this.pending.get(message.id);
        if (!waiter) return;
        this.pending.delete(message.id);
        if (message.error) waiter.reject(new Error(`${waiter.method}: ${message.error.message}`));
        else waiter.resolve(message.result);
      } else if (message.method) {
        for (const handler of this.handlers.get(message.method) ?? []) handler(message.params);
      }
    });
  }

  async open() {
    await new Promise((resolve, reject) => {
      if (this.ws.readyState === WebSocket.OPEN) {
        resolve();
        return;
      }
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', () => reject(new Error('CDP WebSocket connection failed')), {
        once: true,
      });
    });
  }

  send(method, params = {}) {
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, handler) {
    if (!this.handlers.has(method)) this.handlers.set(method, []);
    this.handlers.get(method).push(handler);
  }

  close() {
    try {
      this.ws.close();
    } catch {
      /* already closed */
    }
  }
}

function withTimeout(promise, ms, message) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function formatRemoteArgs(args = []) {
  return args
    .map((arg) => arg.value ?? arg.description ?? arg.unserializableValue ?? '')
    .map((value) => (typeof value === 'string' ? value : JSON.stringify(value)))
    .join(' ');
}

async function waitFrames(client, count = 2) {
  const expression = `new Promise((resolve) => {
    let left = ${count};
    const tick = () => {
      left -= 1;
      if (left <= 0) resolve(true);
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })`;
  const result = await client.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    const description = result.exceptionDetails.exception?.description ?? result.exceptionDetails.text;
    throw new Error(`requestAnimationFrame wait failed: ${description}`);
  }
}

let opts;
try {
  opts = parseArgs(process.argv.slice(2));
} catch (error) {
  console.error(`check-headless: ${error.message}`);
  console.error(USAGE);
  process.exit(2);
}

if (opts.help) {
  console.log(USAGE);
  process.exit(0);
}

const scenarios = buildScenarios(opts);
const failures = [];
const errors = [];
const warnings = [];
let phase = 'load';
let client = null;
let chrome = null;
let userDataDir = null;
let fatal = null;
let readyMs = null;

const addError = (kind, text) => {
  errors.push({ kind, text: String(text).trim(), phase });
};
const addWarning = (kind, text) => {
  warnings.push({ kind, text: String(text).trim(), phase });
};

try {
  let html;
  try {
    html = await readFile(artifactPath, 'utf8');
  } catch {
    throw new Error('dist/tinycity.html not found — run `npm run build` first');
  }

  console.log('=== TINYCITY headless gate ===');
  const scan = scanArtifact(html);
  console.log(
    `artifact scan: ${scan.ok ? 'clean' : 'FAILED'} (${scan.stats.bytes} bytes, ${scan.stats.moduleScripts} inline module script)`,
  );
  if (!scan.ok) {
    for (const finding of scan.findings) console.log(`  - ${finding}`);
    failures.push(...scan.findings.map((finding) => `artifact: ${finding}`));
  }

  const chromePath = findChrome();
  userDataDir = mkdtempSync(path.join(tmpdir(), 'tinycity-chrome-'));
  chrome = launchChrome(chromePath, userDataDir);
  const browserWs = await chrome.endpoint;
  const port = new URL(browserWs).port;

  let pageTarget = null;
  for (let attempt = 0; attempt < 50 && !pageTarget; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await response.json();
      pageTarget = targets.find((target) => target.type === 'page');
    } catch {
      /* Chrome is still starting */
    }
    if (!pageTarget) await sleep(100);
  }
  if (!pageTarget) throw new Error('Could not find a Chrome page target');

  client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.open();

  client.on('Runtime.exceptionThrown', (params) => {
    const details = params.exceptionDetails ?? {};
    const description = details.exception?.description ?? details.text ?? 'Uncaught exception';
    addError('uncaught exception', description);
  });
  client.on('Runtime.consoleAPICalled', (params) => {
    const text = formatRemoteArgs(params.args ?? []);
    if (params.type === 'error' || params.type === 'assert') {
      addError(SHADER_ERROR.test(text) ? 'shader error' : params.type === 'error' ? 'console.error' : 'console.assert', text);
    } else if (SHADER_ERROR.test(text)) {
      addError('shader error', text);
    } else if (params.type === 'warning') {
      addWarning('console.warning', text);
    }
  });
  client.on('Log.entryAdded', (params) => {
    const entry = params.entry ?? {};
    const text = `${entry.text ?? ''}${entry.url ? ` (${entry.url})` : ''}`;
    if (SHADER_ERROR.test(entry.text ?? '')) addError('shader error', text);
    else if (entry.level === 'error') addError('log.error', text);
    else if (entry.level === 'warning') addWarning('log.warning', text);
  });

  await client.send('Runtime.enable');
  await client.send('Log.enable');
  await client.send('Page.enable');
  await client.send('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 720,
    deviceScaleFactor: 1,
    mobile: false,
  });

  const loaded = new Promise((resolve) => client.on('Page.loadEventFired', resolve));
  const pageUrl = pathToFileURL(artifactPath).href;
  const navigation = await client.send('Page.navigate', { url: pageUrl });
  if (navigation.errorText) throw new Error(`Navigation failed: ${navigation.errorText}`);
  await withTimeout(loaded, 30000, 'Timed out waiting for the page load event');

  const readyStartedAt = Date.now();
  const readyDeadline = readyStartedAt + opts.timeout;
  let ready = false;
  while (Date.now() < readyDeadline) {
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
  readyMs = Date.now() - readyStartedAt;
  await sleep(150);

  let walked = 0;
  for (const scenario of scenarios ?? []) {
    phase = `seed=${scenario.seed} time=${scenario.timeOfDay} weather=${scenario.weather} view=${scenario.view}`;
    const expression = `(() => {
      const api = window.__TINYCITY_TEST__;
      if (!api || typeof api.applyScenario !== 'function' || typeof api.getState !== 'function') {
        throw new Error('window.__TINYCITY_TEST__.applyScenario/getState is not available');
      }
      const applied = api.applyScenario(${JSON.stringify(scenario)});
      const state = api.getState();
      return { applied, state };
    })()`;
    const result = await client.send('Runtime.evaluate', { expression, returnByValue: true });
    if (result.exceptionDetails) {
      const description = result.exceptionDetails.exception?.description ?? result.exceptionDetails.text;
      throw new Error(`${phase}: scenario apply failed: ${description}`);
    }
    const value = result.result?.value ?? {};
    for (const [key, expected] of Object.entries(scenario)) {
      for (const [label, actual] of [
        ['applied', value.applied?.[key]],
        ['state', value.state?.[key]],
      ]) {
        const ok =
          typeof expected === 'number'
            ? Math.abs(actual - expected) < 1e-9
            : actual === expected;
        if (!ok) {
          throw new Error(`${phase}: ${label}.${key} expected ${expected}, got ${actual}`);
        }
      }
    }
    await waitFrames(client, 2);
    await sleep(50);
    walked += 1;
  }
  phase = 'post-load';
  await sleep(100);

  const stderr = chrome.getStderr();
  if (!errors.some((error) => SHADER_ERROR.test(error.text))) {
    const shaderLine = stderr.split('\n').find((line) => SHADER_ERROR.test(line));
    if (shaderLine) {
      errors.push({
        kind: 'shader error',
        text: shaderLine.trim(),
        phase: 'chrome-stderr',
      });
    }
  }

  const consoleErrorCount = errors.filter(
    (error) =>
      error.kind === 'console.error' ||
      error.kind === 'console.assert' ||
      error.kind === 'log.error',
  ).length;
  const exceptionCount = errors.filter((error) => error.kind === 'uncaught exception').length;
  const shaderErrorCount = errors.filter((error) => error.kind === 'shader error').length;
  console.log(`ready: ${readyMs === null ? 'no' : `yes (${readyMs} ms to window.__TINYCITY_READY__)`}`);
  console.log(
    `console errors: ${consoleErrorCount}, uncaught exceptions: ${exceptionCount}, shader errors: ${shaderErrorCount}`,
  );
  console.log(
    scenarios
      ? `scenario walk: ${walked}/${scenarios.length} seed/time/weather/view combinations`
      : 'scenario walk: skipped (pass --seeds/--times/--weather/--views to walk)',
  );
  if (warnings.length) console.log(`console warnings (non-fatal): ${warnings.length}`);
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
for (const error of errors) {
  failures.push(`${error.phase}: ${error.kind}: ${error.text}`);
}

if (failures.length) {
  console.log('\nFAIL');
  for (const failure of [...new Set(failures)]) console.log(`  ✗ ${failure}`);
  process.exitCode = 1;
} else {
  console.log('\nPASS');
}
