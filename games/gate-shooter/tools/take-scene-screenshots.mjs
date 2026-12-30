// Takes pictures of the bridge scene the way a phone shows it, without opening a window.
//
//   node games/gate-shooter/tools/take-scene-screenshots.mjs <output-directory> [options]
//     --seconds=2,7.5,14   demo times to freeze and photograph (default: 2,9,16)
//     --squad-x=-2,4.6     one squad position per time, instead of the position the demo starts with
//     --screen=412x915     size of the screen in CSS pixels (default: 375x812)
//     --query=a=b&c=d      extra query parameters for the page
//     --url=https://..     photographs this deployed page instead of the local source
//     --measure            also runs the scene freely for a few seconds and prints its frame time
//
// It serves the site with vite inside this process and drives the headless shell that Playwright already installed
// over the DevTools protocol. Everything it starts is stopped at the end, also after a failure.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const HEADLESS_SHELL_BUILDS = ['1260', '1248'];
const READY_TIMEOUT_MS = 60_000;
const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

const [outputDirectory, ...optionArguments] = process.argv.slice(2);
if (outputDirectory === undefined || outputDirectory.startsWith('--')) {
  console.error('Usage: node take-scene-screenshots.mjs <output-directory> [--seconds=..] [--squad-x=..] [--measure]');
  process.exit(2);
}
const options = new Map(
  optionArguments.map((argument) => {
    const separator = argument.indexOf('=');
    return separator < 0 ? [argument.slice(2), ''] : [argument.slice(2, separator), argument.slice(separator + 1)];
  }),
);
const secondsList = (options.get('seconds') ?? '2,9,16').split(',').filter((text) => text !== '');
const squadXList = (options.get('squad-x') ?? '').split(',').filter((text) => text !== '');
const extraQuery = options.get('query') ?? '';
const [screenWidth, screenHeight] = (options.get('screen') ?? '375x812').split('x').map(Number);
const SCREEN = { width: screenWidth, height: screenHeight, deviceScaleFactor: 2, mobile: true };

function findHeadlessShell() {
  for (const build of HEADLESS_SHELL_BUILDS) {
    const executable = path.join(
      process.env.LOCALAPPDATA ?? '',
      `ms-playwright/chromium_headless_shell-${build}/chrome-headless-shell-win64/chrome-headless-shell.exe`,
    );
    if (existsSync(executable)) return executable;
  }
  throw new Error('No headless shell found under %LOCALAPPDATA%/ms-playwright');
}

function startHeadlessShell(profileDirectory, extraFlags) {
  const browser = spawn(findHeadlessShell(), [
    '--remote-debugging-port=0',
    `--user-data-dir=${profileDirectory}`,
    '--enable-gpu',
    '--use-angle=d3d11',
    '--ignore-gpu-blocklist',
    '--force_high_performance_gpu',
    '--hide-scrollbars',
    ...extraFlags,
    'about:blank',
  ]);
  const address = new Promise((resolve, reject) => {
    let output = '';
    browser.stderr.on('data', (chunk) => {
      output += chunk;
      const match = /DevTools listening on (ws:\S+)/.exec(output);
      if (match) resolve(match[1]);
    });
    browser.on('exit', () => reject(new Error(`The headless shell stopped: ${output}`)));
  });
  return { browser, address };
}

async function connect(address) {
  const socket = new WebSocket(address);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = () => reject(new Error('Could not connect to the headless shell'));
  });
  const waiting = new Map();
  let nextId = 1;
  let sessionId;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id !== undefined) {
      const { resolve, reject } = waiting.get(message.id);
      waiting.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    } else if (message.method === 'Runtime.exceptionThrown') {
      const details = message.params.exceptionDetails;
      console.log('PAGE ERROR', details.exception?.description ?? details.text);
    } else if (message.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(message.params.type)) {
      console.log('PAGE', message.params.type, message.params.args.map((a) => a.value ?? a.description).join(' '));
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      waiting.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  sessionId = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', SCREEN);
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  return { send, close: () => socket.close() };
}

async function evaluate(page, expression) {
  const { result, exceptionDetails } = await page.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}

/** The scene writes its state on the html element: see bridge-scene/scene-status.ts. */
async function openScene(page, url) {
  await page.send('Page.navigate', { url });
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const state = await evaluate(page, 'document.documentElement.dataset.sceneState ?? ""').catch(() => '');
    if (state === 'ready') return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`The scene was not ready in time: ${url}`);
}

/** The browser's files stay locked for a moment after it is gone. */
async function removeProfile(profileDirectory) {
  for (let attempt = 0; attempt < 20; attempt++) {
    try {
      rmSync(profileDirectory, { recursive: true, force: true });
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  console.log(`Could not remove the temporary directory ${profileDirectory}`);
}

async function withBrowser(extraFlags, work) {
  const profileDirectory = mkdtempSync(path.join(tmpdir(), 'scene-screenshots-'));
  const { browser, address } = startHeadlessShell(profileDirectory, extraFlags);
  try {
    const page = await connect(await address);
    try {
      await work(page);
    } finally {
      await page.send('Browser.close').catch(() => {});
      page.close();
    }
  } finally {
    const exited = new Promise((resolve) => (browser.exitCode === null ? browser.once('exit', resolve) : resolve()));
    await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 3000))]);
    browser.kill();
    await removeProfile(profileDirectory);
  }
}

const server = await createServer({ root: repositoryRoot, logLevel: 'error', server: { host: '127.0.0.1', port: 5391 } });
try {
  await server.listen();
  // --url photographs a deployed page instead: only there do the asset paths under the site's sub-folder show.
  const pageAddress = options.get('url') ?? `${server.resolvedUrls.local[0]}games/gate-shooter/index.html`;
  const addressWith = (parameters) =>
    `${pageAddress}?${['look', ...parameters, extraQuery].filter((part) => part !== '').join('&')}`;
  mkdirSync(outputDirectory, { recursive: true });

  await withBrowser([], async (page) => {
    for (const [index, seconds] of secondsList.entries()) {
      const squadX = squadXList[index];
      const parameters = [`seconds=${seconds}`];
      if (squadX !== undefined) parameters.push(`squadX=${squadX}`);
      await openScene(page, addressWith(parameters));
      if (index === 0) {
        const graphicsCard = await evaluate(
          page,
          `(() => { const gl = document.createElement('canvas').getContext('webgl2');
            return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); })()`,
        );
        console.log('graphics card:', graphicsCard);
      }
      const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
      const file = path.join(outputDirectory, `scene-${seconds.replace('.', '_')}.png`);
      writeFileSync(file, Buffer.from(data, 'base64'));
      console.log(file, JSON.stringify(await evaluate(page, '({ ...document.documentElement.dataset })')));
    }
  });

  if (options.has('measure')) {
    // Without the frame rate limit, so that the time shown is the time a frame takes and not the screen's rate.
    await withBrowser(['--disable-frame-rate-limit', '--disable-gpu-vsync'], async (page) => {
      await openScene(page, addressWith([]));
      await new Promise((resolve) => setTimeout(resolve, 3000));
      const measured = await evaluate(
        page,
        `new Promise((resolve) => {
          const times = [];
          const step = (now) => {
            times.push(now);
            if (times.length < 601) return requestAnimationFrame(step);
            const frames = times.slice(1).map((time, i) => time - times[i]).sort((a, b) => a - b);
            const bytes = performance.getEntriesByType('resource')
              .filter((entry) => entry.name.endsWith('.glb')).reduce((sum, entry) => sum + entry.encodedBodySize, 0);
            resolve({ medianMilliseconds: frames[300], slowest1PercentMilliseconds: frames[594],
              averageMilliseconds: (times[600] - times[0]) / 600, modelBytes: bytes,
              ...document.documentElement.dataset });
          };
          requestAnimationFrame(step);
        })`,
      );
      console.log('free run on this computer, not on a phone:', JSON.stringify(measured));
    });
  }
} finally {
  await server.close();
}
process.exit(process.exitCode ?? 0);
