// For the tools that need the real scene: a page of the local source in a browser that opens no window.
//
// It serves the site with vite inside the process of the tool and drives the headless shell that Playwright already
// installed over the DevTools protocol. Everything it starts is stopped at the end, also after a failure and when it
// takes too long.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const HEADLESS_SHELL_BUILDS = ['1260', '1248'];

export const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

const IS_WINDOWS = process.platform === 'win32';
/** The server has no graphics card, so there the scene is drawn by the processor: right pictures, slow frames. */
const GRAPHICS_FLAGS = IS_WINDOWS
  ? ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--force_high_performance_gpu']
  : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

/** hmr off: a file saved during the run would open the page again in the middle of it. */
export function createSiteServer(port, plugins) {
  return createServer({
    root: repositoryRoot,
    logLevel: 'error',
    plugins,
    server: { host: '127.0.0.1', port, hmr: false },
  });
}

/** A run on a busy computer once hung after its work was done; nothing is lost by leaving before the server closed. */
export async function closeSiteServer(server) {
  await Promise.race([server.close(), new Promise((resolve) => setTimeout(resolve, 3000))]);
}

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

async function connect(address, screen) {
  const socket = new WebSocket(address);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = () => reject(new Error('Could not connect to the headless shell'));
  });
  const waiting = new Map();
  const calledFromPage = new Map();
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
    } else if (message.method === 'Runtime.bindingCalled') {
      calledFromPage.get(message.params.name)?.(message.params.payload);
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
  await send('Emulation.setDeviceMetricsOverride', screen);
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  /** From now on `window[name](text)` in the page, also after it is opened again, calls `handle(text)` here. */
  const exposeToPage = async (name, handle) => {
    calledFromPage.set(name, handle);
    await send('Runtime.addBinding', { name });
  };
  return { send, exposeToPage, close: () => socket.close() };
}

/** The value of the expression in the page, which waits for it when it is a promise. */
export async function evaluate(page, expression) {
  const { result, exceptionDetails } = await page.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}

/** For a moment after the browser is gone its files stay locked, and its child processes may write them again. */
async function removeProfile(profileDirectory) {
  for (let attempt = 0; attempt < 20; attempt++) {
    try {
      rmSync(profileDirectory, { recursive: true, force: true });
    } catch {
      // Tried again below.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
    if (!existsSync(profileDirectory)) return;
  }
  console.log(`Could not remove the temporary directory ${profileDirectory}`);
}

/** What stopWhenTooLong has to clean: {browser, profileDirectory} while a browser runs. */
let runningBrowser = null;

/** The timer is not stopped anywhere: the process of the tool ends by process.exit. */
export function stopWhenTooLong(milliseconds) {
  setTimeout(async () => {
    console.error(`Stopped: the run took more than ${milliseconds / 1000} s`);
    if (runningBrowser !== null) {
      runningBrowser.browser.kill('SIGKILL');
      await removeProfile(runningBrowser.profileDirectory);
    }
    process.exit(1);
  }, milliseconds);
}

/** `screen` is what Emulation.setDeviceMetricsOverride takes. */
export async function withBrowser(extraFlags, screen, work) {
  const profileDirectory = mkdtempSync(path.join(tmpdir(), 'gate-shooter-page-'));
  const { browser, address } = startHeadlessShell(profileDirectory, extraFlags);
  runningBrowser = { browser, profileDirectory };
  try {
    const page = await connect(await address, screen);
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
    runningBrowser = null;
  }
}
