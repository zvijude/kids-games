// Takes pictures of the bridge scene the way a phone shows it, without opening a window.
//
//   node games/gate-shooter/tools/take-scene-screenshots.mjs <output-directory> [options]
//     --stage=4            the stage to photograph (default: 1)
//     --seconds=2,7.5,14   moments of the stage to freeze and photograph (default: 2,20,45); the good scripted player
//                          of bridge-game/ plays until then, and at 0 the stage still waits for its first touch
//     --boss=charger       makes every boss of the stage brute, charger or thrower (default: the kinds of the stage)
//     --screen=412x915    size of the screen in CSS pixels (default: 375x812)
//     --url=https://..     photographs this deployed page instead of the local source
//     --measure            also starts the stage live with one touch and prints the frame time of its first seconds;
//                          only with the local source
//
// It serves the site with vite inside this process and drives the headless shell that Playwright already installed
// over the DevTools protocol. Everything it starts is stopped at the end, also after a failure.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const HEADLESS_SHELL_BUILDS = ['1260', '1248'];
const READY_TIMEOUT_MS = 60_000;
/** The measurement ends at the first of the two. */
const MEASURED_FRAMES = 600;
const LONGEST_MEASURE_MS = 20_000;
const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

const [outputDirectory, ...optionArguments] = process.argv.slice(2);
if (outputDirectory === undefined || outputDirectory.startsWith('--')) {
  console.error('Usage: node take-scene-screenshots.mjs <output-directory> [--stage=..] [--seconds=..] [--measure]');
  process.exit(2);
}
const options = new Map(
  optionArguments.map((argument) => {
    const separator = argument.indexOf('=');
    return separator < 0 ? [argument.slice(2), ''] : [argument.slice(2, separator), argument.slice(separator + 1)];
  }),
);
const stageNumber = options.get('stage') ?? '1';
const secondsList = (options.get('seconds') ?? '2,20,45').split(',').filter((text) => text !== '');
const bossKind = options.get('boss');
const [screenWidth,screenHeight] = (options.get('screen') ?? '375x812').split('x').map(Number);
const SCREEN = { width: screenWidth, height: screenHeight, deviceScaleFactor: 2, mobile: true };

const IS_WINDOWS = process.platform === 'win32';
/** The server has no graphics card, so there the scene is drawn by the processor: right pictures, slow frames. */
const GRAPHICS_FLAGS = IS_WINDOWS
  ? ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--force_high_performance_gpu']
  : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

function findHeadlessShell() {
  const buildsDirectory = IS_WINDOWS
    ? path.join(process.env.LOCALAPPDATA ?? '', 'ms-playwright')
    : path.join(homedir(), '.cache/ms-playwright');
  const executableInBuild = IS_WINDOWS
    ? 'chrome-headless-shell-win64/chrome-headless-shell.exe'
    : 'chrome-headless-shell-linux64/chrome-headless-shell';
  for (const build of HEADLESS_SHELL_BUILDS) {
    const executable = path.join(buildsDirectory, `chromium_headless_shell-${build}`, executableInBuild);
    if (existsSync(executable)) return executable;
  }
  throw new Error(`No headless shell found under ${buildsDirectory}`);
}

function startHeadlessShell(profileDirectory, extraFlags) {
  const browser = spawn(findHeadlessShell(), [
    '--remote-debugging-port=0',
    `--user-data-dir=${profileDirectory}`,
    ...GRAPHICS_FLAGS,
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
  // The shell may be gone before it answers that it closes, and whoever waits for that answer would wait forever.
  socket.onclose = () => {
    for (const { reject } of waiting.values()) reject(new Error('The headless shell closed the connection'));
    waiting.clear();
  };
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

/** The page marks its first drawn frame on the html element: see markSceneReady in bridge-screen.ts. */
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

const server = await createServer({
  root: repositoryRoot,
  logLevel: 'error',
  // hmr off: a file saved during the run would open the page again in the middle of a picture.
  server: { host: '127.0.0.1', port: 4150, hmr: false },
});
try {
  await server.listen();
  // --url photographs a deployed page instead: only there do the asset paths under the site's sub-folder show.
  const pageAddress = options.get('url') ?? `${server.resolvedUrls.local[0]}games/gate-shooter/index.html`;
  mkdirSync(outputDirectory, { recursive: true });

  await withBrowser([], async (page) => {
    for (const [index, seconds] of secondsList.entries()) {
      const bossInAddress = bossKind === undefined ? '' : `&boss=${bossKind}`;
      await openScene(page, `${pageAddress}?stage=${stageNumber}&seconds=${seconds}${bossInAddress}`);
      if (index === 0) {
        const graphicsCard = await evaluate(
          page,
          `(() => { const gl = document.createElement('canvas').getContext('webgl2');
            return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); })()`,
        );
        console.log('graphics card:', graphicsCard);
      }
      const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
      const bossInName = bossKind === undefined ? '' : `-${bossKind}`;
      const file = path.join(outputDirectory, `stage-${stageNumber}${bossInName}-${seconds.replace('.', '_')}.png`);
      writeFileSync(file, Buffer.from(data, 'base64'));
      console.log(file, JSON.stringify(await evaluate(page, '({ ...document.documentElement.dataset })')));
    }
  });

  if (options.has('measure')) {
    // Without the frame rate limit, so that the time shown is the time a frame takes and not the screen's rate.
    await withBrowser(['--disable-frame-rate-limit', '--disable-gpu-vsync'], async (page) => {
      await openScene(page, pageAddress);
      // The game opens at the saved stage, so the stage to measure is saved first.
      await evaluate(
        page,
        `import('/games/gate-shooter/shooter-saved-progress.ts').then((module) => module.saveStageReached(${stageNumber}))`,
      );
      await openScene(page, pageAddress);
      const middle = { x: Math.round(screenWidth / 2), y: Math.round(screenHeight / 2) };
      await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [middle] });
      await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await new Promise((resolve) => setTimeout(resolve, 3000));
      const measured = await evaluate(
        page,
        `new Promise((resolve) => {
          const times = [];
          const step = (now) => {
            times.push(now);
            // Software drawing makes only a few frames a second, so the time ends the measurement there.
            const isMeasured = times.length > ${MEASURED_FRAMES} || now - times[0] > ${LONGEST_MEASURE_MS};
            if (!isMeasured || times.length < 2) return requestAnimationFrame(step);
            const frames = times.slice(1).map((time, i) => time - times[i]).sort((a, b) => a - b);
            const bytes = performance.getEntriesByType('resource')
              .filter((entry) => entry.name.endsWith('.glb')).reduce((sum, entry) => sum + entry.encodedBodySize, 0);
            resolve({ frames: frames.length, medianMilliseconds: frames[Math.floor(frames.length / 2)],
              slowest1PercentMilliseconds: frames[Math.floor(frames.length * 0.99)],
              averageMilliseconds: (now - times[0]) / frames.length, modelBytes: bytes,
              ...document.documentElement.dataset });
          };
          requestAnimationFrame(step);
        })`,
      );
      console.log('free run on this computer, not on a phone:', JSON.stringify(measured));
    });
  }
} finally {
  // A run on a busy computer once hung after its last picture; nothing is lost by leaving before the server closed.
  await Promise.race([server.close(), new Promise((resolve) => setTimeout(resolve, 3000))]);
}
process.exit(process.exitCode ?? 0);
