// Plays the game itself, as it is opened on a phone, and tells what the player meets at the end of a stage. The good
// player decides, and a finger on the touch screen of a headless browser does what he decides.
//
//   node games/gate-shooter/tools/play-real-page.mjs <output-directory> [options]
//     --stage=4            the stage whose end is played, reached and saved before the page opens (default: 1)
//     --seed=1             another order of layouts (default: 1)
//     --port=4155          the port of the local server (default: 4154)
//
// What has to happen, in this order; the exit status is 1 when something else does, or when it takes too long:
//   1. The page opens at the saved stage and waits for a touch.
//   2. The stage is won after its last boss fell and the road was cleared, the next one opens by itself and is saved.
//   3. In the next stage, after the last boss fell, he goes to the gate lane with one level left and lets the horde
//      come: the stage is lost, a line says why, and the same stage starts again.
//   4. The page is opened again: it goes on from the saved stage, under the same key.
// A picture of each is left in the output directory. A stage he loses before its last boss fell is played again, as on
// the phone.
//
// Only one frame in FRAMES_FOR_EACH_DRAWN is really drawn: a processor that draws them all plays several times slower
// than a phone, and the finger would then come late.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  closeSiteServer,
  createSiteServer,
  evaluate,
  repositoryRoot,
  stopWhenTooLong,
  withBrowser,
} from './headless-page.mjs';
import { readToolOptions } from './read-tool-options.mjs';

const SCREEN = { width: 375, height: 812, deviceScaleFactor: 2, mobile: true };
const FRAMES_FOR_EACH_DRAWN = 25;
const LONGEST_RUN_MS = 1_200_000;
const LONGEST_WAIT_MS = 500_000;
const FINGER_START = { x: 187, y: 600 };
const PROGRESS_KEY = 'gate-shooter-progress-rules-4';

const [outputDirectory, ...optionArguments] = process.argv.slice(2);
if (outputDirectory === undefined || outputDirectory.startsWith('--')) {
  console.error('Usage: node play-real-page.mjs <output-directory> [--stage=..] [--seed=..] [--port=..]');
  process.exit(2);
}
const options = readToolOptions(optionArguments, ['stage', 'seed', 'port']);
const firstStage = Number(options.get('stage') ?? '1');
const seed = Number(options.get('seed') ?? '1');

/** The lines of bridge-screen.ts that the page needs changed, each with what stands there while this tool plays. */
const CHANGED_LINES = [
  // Not a seeded Math.random for the whole page: three.js makes its ids from it, and the soldier comes out black.
  [
    'const session = new StageSession(stageNumberToOpen(loadShooterSavedProgress()), Math.random);',
    `const session = new StageSession(stageNumberToOpen(loadShooterSavedProgress()), window.layoutRandom);
     window.playedSession = session;
     window.roadUnitsPerCssPixel = renderer.roadUnitsPerCssPixel;`,
  ],
  ['const result = session.advance(frameSeconds);', 'window.beforeAdvance?.(frameSeconds);\n    const result = session.advance(frameSeconds);'],
  [
    '    renderer.draw(session.readDrawnView(), sceneSeconds);',
    '    if (isFirstFrame || window.isFrameDrawn()) renderer.draw(session.readDrawnView(), sceneSeconds);',
  ],
];

const screenFile = path.join(repositoryRoot, 'games/gate-shooter/bridge-screen.ts');
for (const [line] of CHANGED_LINES) {
  // Looked at here and not when the page asks for it: there the error would only show as a page that is never ready.
  if (!readFileSync(screenFile, 'utf8').includes(line)) throw new Error(`This line is no longer in ${screenFile}: ${line}`);
}
const changedScreenPlugin = {
  name: 'played-screen',
  enforce: 'pre',
  transform: (code, id) =>
    id.endsWith('/bridge-screen.ts') ? CHANGED_LINES.reduce((text, [line, played]) => text.replace(line, played), code) : null,
};

/** Runs in the page before its own scripts, and is sent there as text: it may use nothing of this file. */
function preparePage(randomSeed, framesForEachDrawn) {
  let state = randomSeed * 7919;
  window.layoutRandom = () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
  let frames = 0;
  window.isDrawnNow = false;
  window.isFrameDrawn = () => window.isDrawnNow || frames++ % framesForEachDrawn === 0;
}

/** Runs in the page once it is ready, and is sent there as text. The finger itself is moved from outside, by sendFinger. */
async function letPlayerDecide(fingerStartX) {
  const { createGoodPlayer } = await import('/games/gate-shooter/bridge-game/scripted-players.ts');
  const { PANEL_X } = await import('/games/gate-shooter/bridge-scene/bridge-layout.ts');
  const session = window.playedSession;
  const log = [];
  window.playLog = log;
  window.isHordeLetThrough = false;
  let simulation = null;
  let player = null;
  let wantedX = 0;
  /** Where the finger started on the screen is where the soldier stood then. */
  let startX = 0;
  let fingerX = fingerStartX;
  let wasClearing = false;
  let phase = 'waiting';
  const note = (text) => log.push(`stage ${session.stageNumber}: ${text}`);
  window.beforeAdvance = (frameSeconds) => {
    if (session.simulation !== simulation) {
      simulation = session.simulation;
      player = createGoodPlayer(log.length + 1);
      startX = simulation.soldierTargetX;
      wantedX = startX;
      fingerX = fingerStartX;
      wasClearing = false;
      phase = simulation.phase;
      // The soldier of a new stage stands in the middle again, and a finger that did not would leave the screen.
      if (log.length > 0) window.sendFinger('again');
      note(`opened, ${phase}`);
    }
    if (simulation.phase !== phase) {
      phase = simulation.phase;
      const line = document.querySelector('.loss-line').textContent;
      note(`${phase}${phase === 'lost' ? `, cause ${simulation.lossCause}` : ''}${line === '' ? '' : `, ${line}`}`);
    }
    if (phase !== 'running') return;
    const { soldier, zombies } = simulation.view;
    if (simulation.isClearingRoad && !wasClearing) {
      wasClearing = true;
      note(`the last boss fell, power ${soldier.power}, ${zombies.count} enemies still come`);
      if (window.isHordeLetThrough) soldier.power = 1;
    }
    const seen = new Proxy(simulation, {
      get(target, name) {
        if (name === 'soldierTargetX') return wantedX;
        if (name === 'moveSoldier') return (x) => (wantedX = x);
        return Reflect.get(target, name, target);
      },
    });
    if (wasClearing && window.isHordeLetThrough) wantedX = PANEL_X;
    else for (let step = 0; step < Math.round(frameSeconds * 60); step++) player(seen);
    const nextFingerX = fingerStartX + (wantedX - startX) / window.roadUnitsPerCssPixel();
    if (Math.abs(nextFingerX - fingerX) < 0.01) return;
    fingerX = nextFingerX;
    window.sendFinger(String(fingerX));
  };
}

stopWhenTooLong(LONGEST_RUN_MS);
mkdirSync(outputDirectory, { recursive: true });
const server = await createSiteServer(Number(options.get('port') ?? 4154), [changedScreenPlugin]);
let isAsExpected = false;
try {
  await server.listen();
  const address = `${server.resolvedUrls.local[0]}games/gate-shooter/index.html`;
  await withBrowser([], SCREEN, async (page) => {
    isAsExpected = await play(page, address);
  });
} catch (error) {
  console.error(error);
} finally {
  await closeSiteServer(server);
}
console.log(isAsExpected ? 'as expected' : 'NOT as expected');
process.exit(isAsExpected ? 0 : 1);

async function play(page, address) {
  let shownLines = 0;
  const readLog = async () => {
    const log = await evaluate(page, 'window.playLog ?? []');
    for (const line of log.slice(shownLines)) console.log(line);
    shownLines = log.length;
    return log;
  };
  const waitFor = async (what, expression) => {
    const deadline = Date.now() + LONGEST_WAIT_MS;
    while (Date.now() < deadline) {
      await readLog();
      if (await evaluate(page, `Boolean(${expression})`)) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(`Did not happen in time: ${what}`);
  };
  const takePicture = async (name) => {
    // The next frames are really drawn, so that the picture is of this moment.
    await evaluate(page, `new Promise((resolve) => { window.isDrawnNow = true;
      requestAnimationFrame(() => requestAnimationFrame(resolve)); })`);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    await evaluate(page, 'window.isDrawnNow = false');
    writeFileSync(path.join(outputDirectory, `${name}.png`), Buffer.from(data, 'base64'));
  };
  const open = async () => {
    await page.send('Page.navigate', { url: address });
    await waitFor('the first frame', "document.documentElement.dataset.sceneState === 'ready'");
    shownLines = 0;
  };
  const expectEqual = (what, value, expected) => {
    console.log(`${what}: ${value}`);
    if (value !== expected) throw new Error(`${what} is ${value} and not ${expected}`);
  };
  const readSaved = () => evaluate(page, `localStorage.getItem('${PROGRESS_KEY}')`);
  const savedAt = (stageNumber) => JSON.stringify({ highestStageReached: stageNumber });
  const nextStage = firstStage + 1;

  await page.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(${preparePage})(${seed}, ${FRAMES_FOR_EACH_DRAWN});`,
  });
  await open();
  if (firstStage > 1) {
    await evaluate(page, `localStorage.setItem('${PROGRESS_KEY}', '${savedAt(firstStage)}')`);
    await open();
  }
  expectEqual('the page opens at stage', await evaluate(page, 'playedSession.stageNumber'), firstStage);
  expectEqual('before the touch the stage is', await evaluate(page, 'playedSession.simulation.phase'), 'waiting');
  const touch = (type, touchPoints) => page.send('Input.dispatchTouchEvent', { type, touchPoints });
  await page.exposeToPage('sendFinger', (text) => {
    // Not waited for: the browser takes them in the order in which they are sent.
    if (text === 'again') {
      void touch('touchEnd', []);
      void touch('touchStart', [FINGER_START]);
    } else void touch('touchMove', [{ x: Number(text), y: FINGER_START.y }]);
  });
  await evaluate(page, `(${letPlayerDecide})(${FINGER_START.x})`);
  await touch('touchStart', [FINGER_START]);

  await waitFor('the last boss falls', 'playedSession.simulation.isClearingRoad');
  await takePicture('1-last-boss-fell');
  await waitFor('the win card', "!document.querySelector('.win-card').hidden");
  await takePicture('2-won');
  expectEqual('saved at the win', await readSaved(), savedAt(nextStage));
  await evaluate(page, 'window.isHordeLetThrough = true');
  await waitFor('the next stage', `playedSession.stageNumber === ${nextStage} && playedSession.simulation.phase === 'running'`);
  await takePicture('3-next-stage');

  await waitFor('the last boss of the next stage falls', 'playedSession.simulation.isClearingRoad');
  const lostSimulation = 'window.lostSimulation';
  await evaluate(page, `${lostSimulation} = playedSession.simulation, 0`);
  await waitFor('its end', `${lostSimulation}.phase !== 'running'`);
  expectEqual('after the last boss fell he', await evaluate(page, `${lostSimulation}.phase`), 'lost');
  await takePicture('4-lost');
  await waitFor('the same stage again', `playedSession.simulation !== ${lostSimulation}`);
  expectEqual('after the loss starts stage', await evaluate(page, 'playedSession.stageNumber'), nextStage);
  expectEqual('it is', await evaluate(page, 'playedSession.simulation.phase'), 'running');

  await touch('touchEnd', []);
  await open();
  expectEqual('opened again, the page opens at stage', await evaluate(page, 'playedSession.stageNumber'), nextStage);
  expectEqual('before the touch the stage is', await evaluate(page, 'playedSession.simulation.phase'), 'waiting');
  expectEqual('saved', await readSaved(), savedAt(nextStage));
  await takePicture('5-opened-again');
  return true;
}
