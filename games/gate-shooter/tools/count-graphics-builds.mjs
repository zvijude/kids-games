// Counts what the graphics card is asked to build after the first frame of the game: every program and every texture
// that first appears in the middle of a stage freezes the picture there, so none is allowed. What is found is missing
// from bridge-game/warm-up-world-view.ts, or stands there where the order of the scene gives it another shadow program.
//
//   node games/gate-shooter/tools/count-graphics-builds.mjs [options]
//     --stages=4-10        the stages to play (default: every row of STAGE_STRENGTHS)
//     --seeds=1-4          layouts and players (default: 1-4). The good player plays every stage twice: as he is, and
//                          with his power never under 9, so that the end of the stage is reached too and the gates are
//                          still seen on the way to it
//     --port=4153          the port of the local server (default: 4152)
//
// It opens the real renderer in a headless browser, draws the first frame as bridge-screen.ts does, and then plays whole
// stages one after another with the same renderer. The last line says how many were built, and the exit status is 1 when
// any was. From the first frame on nothing is really drawn, and so a stage takes seconds.
import { closeSiteServer, createSiteServer, evaluate, stopWhenTooLong, withBrowser } from './headless-page.mjs';
import { bundleBridgeGame } from './load-bridge-game.mjs';
import { readNumberList, readStageNumbers, readToolOptions } from './read-tool-options.mjs';

const SCREEN = { width: 375, height: 812, deviceScaleFactor: 2, mobile: true };
const PAGE_PATH = '/count-graphics-builds';
/** The first frame is really drawn, and a busy computer needs several times as long as an idle one. */
const LONGEST_RUN_MS = { withoutStages: 300_000, forEachStage: 60_000 };

const options = readToolOptions(process.argv.slice(2), ['stages', 'seeds', 'port']);
const game = await import(await bundleBridgeGame());
const stageNumbers = readStageNumbers(options.get('stages'), game.STAGE_STRENGTHS.length);
const seeds = readNumberList(options.get('seeds') ?? '1-4');

/** A page of the site that holds only a canvas, so that nothing but this tool draws on it. */
const pagePlugin = {
  name: 'page-of-the-count',
  configureServer(server) {
    server.middlewares.use(PAGE_PATH, (_request, response) => {
      response.setHeader('Content-Type', 'text/html');
      response.end('<!doctype html><canvas></canvas>');
    });
  },
};

/**
 * Runs in the page, and is sent there as text: it may use nothing of this file. Leaves `playStage` on the window and
 * returns how many things were built up to the first frame.
 */
async function openRenderer() {
  const at = (file) => import(`/games/gate-shooter/${file}`);
  const [{ createBridgeRenderer }, { loadSceneModels }, { createWarmUpWorldView }, simulations, drawnWorlds, players] =
    await Promise.all(
      [
        'bridge-scene/bridge-renderer.ts',
        'bridge-scene/scene-models.ts',
        'bridge-game/warm-up-world-view.ts',
        'bridge-game/bridge-simulation.ts',
        'bridge-game/drawn-world-view.ts',
        'bridge-game/scripted-players.ts',
      ].map(at),
    );
  const STEP_SECONDS = 1 / 60;
  const SECONDS_AFTER_END = 3.5;
  let built = [];
  let moment = 'before the first frame';
  const graphics = WebGL2RenderingContext.prototype;
  for (const name of ['linkProgram', 'texImage2D', 'texStorage2D']) {
    const original = graphics[name];
    graphics[name] = function (...values) {
      built.push(`${name} ${moment}`);
      return original.apply(this, values);
    };
  }
  const renderer = createBridgeRenderer(document.querySelector('canvas'), await loadSceneModels());
  renderer.setPixelRatio(2);
  renderer.resize(window.innerWidth, window.innerHeight);
  const openStage = (stageNumber, seed) => {
    const simulation = new simulations.BridgeSimulation(stageNumber, seed);
    const drawnWorld = drawnWorlds.createDrawnWorld(simulation.view, simulation.previousPlaces);
    return { simulation, readView: () => drawnWorld.readAt(simulation.blendShare, simulation.drawnSoldierX) };
  };
  for (let time = 0; time < 2; time++) renderer.draw(createWarmUpWorldView(), 0);
  renderer.draw(openStage(1, 1).readView(), 0);
  const builtBefore = built.length;
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) graphics[name] = () => {};

  window.playStage = (stageNumber, seed, lowestPower) => {
    built = [];
    const { simulation, readView } = openStage(stageNumber, seed);
    const player = players.createGoodPlayer(seed);
    let secondsSinceEnd = 0;
    moment = 'at second 0';
    renderer.draw(readView(), 0);
    simulation.start();
    for (let step = 1; secondsSinceEnd < SECONDS_AFTER_END; step++) {
      player(simulation);
      simulation.step(STEP_SECONDS);
      const { soldier } = simulation.view;
      if (simulation.phase === 'running') soldier.power = Math.max(soldier.power, lowestPower);
      else secondsSinceEnd += STEP_SECONDS;
      moment = `at second ${(step * STEP_SECONDS).toFixed(2)}`;
      renderer.draw(readView(), step * STEP_SECONDS);
    }
    return { built, phase: simulation.phase };
  };
  return builtBefore;
}

stopWhenTooLong(LONGEST_RUN_MS.withoutStages + stageNumbers.length * seeds.length * 2 * LONGEST_RUN_MS.forEachStage);
const server = await createSiteServer(Number(options.get('port') ?? 4152), [pagePlugin]);
let builtInStages = 0;
try {
  await server.listen();
  await withBrowser([], SCREEN, async (page) => {
    await page.send('Page.navigate', { url: new URL(PAGE_PATH, server.resolvedUrls.local[0]).href });
    await new Promise((resolve) => setTimeout(resolve, 1000));
    console.log(`built up to the first frame: ${await evaluate(page, `(${openRenderer})()`)}`);
    for (const stageNumber of stageNumbers) {
      const ends = [];
      for (const seed of seeds) {
        for (const lowestPower of [0, 9]) {
          const { built, phase } = await evaluate(page, `playStage(${stageNumber}, ${seed}, ${lowestPower})`);
          ends.push(phase);
          builtInStages += built.length;
          for (const text of new Set(built)) console.log(`  stage ${stageNumber}, seed ${seed}, power from ${lowestPower}: ${text}`);
        }
      }
      console.log(`stage ${stageNumber}: ${ends.join(' ')}`);
    }
  });
} finally {
  await closeSiteServer(server);
}
console.log(`built after the first frame: ${builtInStages}`);
process.exit(builtInStages === 0 ? 0 : 1);
