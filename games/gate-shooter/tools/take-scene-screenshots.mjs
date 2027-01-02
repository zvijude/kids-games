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
//     --port=4151          the port of the local server (default: 4150)
//     --shots=<file.json>  many pictures in one run, instead of --stage, --seconds and --boss: a list of
//                          {"name": "barrier-worn", "stage": 9, "seconds": 15.5}, each also with "screen" and "boss" as
//                          above, and with "after": JavaScript on `view` and `simulation` that sets by hand a state the
//                          good player never reaches, like "view.barrier.strength = 3", and with "part", like
//                          {"x": 137, "y": 410, "width": 100, "height": 150} in CSS pixels, for only that part of the
//                          screen: ten parts as narrow as this one stand in one row. find-picture-moments.mjs finds the
//                          seconds
//
// More than one picture are also put side by side with their names in contact-sheet.png.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {
  closeSiteServer,
  createSiteServer,
  evaluate,
  repositoryRoot,
  stopWhenTooLong,
  withBrowser,
} from './headless-page.mjs';
import { readToolOptions } from './read-tool-options.mjs';

const READY_TIMEOUT_MS = 60_000;
/** The measurement ends at the first of the two. */
const MEASURED_FRAMES = 600;
const LONGEST_MEASURE_MS = 20_000;
/** The whole run hung twice without an end. A busy computer needs several times as long as an idle one. */
const LONGEST_RUN_MS = { withoutPictures: 120_000, forEachPicture: 60_000 };
const CONTACT_SHEET = { width: 2100, highestPicture: 720, nameHeight: 36, gap: 8 };

const [outputDirectory, ...optionArguments] = process.argv.slice(2);
if (outputDirectory === undefined || outputDirectory.startsWith('--')) {
  console.error('Usage: node take-scene-screenshots.mjs <output-directory> [--stage=..] [--seconds=..] [--measure]');
  process.exit(2);
}
const options = readToolOptions(optionArguments, [
  'stage', 'seconds', 'boss', 'screen', 'url', 'measure', 'port', 'shots',
]);
const stageNumber = options.get('stage') ?? '1';
const screenText = options.get('screen') ?? '375x812';
const SCREEN = readScreen(screenText);
const shots = options.has('shots') ? readShots(options.get('shots')) : shotsOfOneStage();

function readScreen(text) {
  const [, width, height] = /^(\d+)x(\d+)$/.exec(text) ?? [];
  if (width === undefined) throw new Error(`Not a size of a screen like 375x812: ${text}`);
  return { width: Number(width), height: Number(height), deviceScaleFactor: 2, mobile: true };
}

function shotsOfOneStage() {
  const boss = options.get('boss');
  const bossInName = boss === undefined ? '' : `-${boss}`;
  const secondsList = (options.get('seconds') ?? '2,20,45').split(',').filter((text) => text !== '');
  return secondsList.map((seconds) => ({
    name: `stage-${stageNumber}${bossInName}-${seconds.replace('.', '_')}`, stage: stageNumber, seconds, boss,
  }));
}

function readShots(file) {
  for (const name of ['stage', 'seconds', 'boss', 'measure']) {
    if (options.has(name)) throw new Error(`--${name} does not go with --shots`);
  }
  const shotsInFile = JSON.parse(readFileSync(file, 'utf8'));
  const knownFields = ['name', 'stage', 'seconds', 'screen', 'boss', 'after', 'part'];
  for (const shot of shotsInFile) {
    const unknownField = Object.keys(shot).find((field) => !knownFields.includes(field));
    if (unknownField !== undefined) throw new Error(`A shot has no field ${unknownField}; it has ${knownFields.join(', ')}`);
    if (!/^[\w.-]+$/.test(shot.name)) throw new Error(`The name of a shot is the name of its file: ${JSON.stringify(shot)}`);
    if (shot.after !== undefined && options.has('url')) throw new Error('"after" works only with the local source');
  }
  const names = shotsInFile.map(({ name }) => name);
  const repeatedName = names.find((name, index) => names.indexOf(name) !== index);
  if (repeatedName !== undefined) throw new Error(`Two shots have the name ${repeatedName}`);
  return shotsInFile;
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

/** Lets the page run the "after" of a shot, in the served code only: nothing of it is in the source or in the built site. */
function createAfterPlugin() {
  const pictureFile = path.join(repositoryRoot, 'games/gate-shooter/bridge-picture.ts');
  const returnLine = 'return { stageNumber, simulation, secondsSinceEnd };';
  const runAfter = `const after = new URLSearchParams(window.location.search).get('after');
    if (after !== null) new Function('view', 'simulation', after)(simulation.view, simulation);`;
  // Looked at here and not when the page asks for it: there the error would only show as a page that is never ready.
  if (!readFileSync(pictureFile, 'utf8').includes(returnLine)) {
    throw new Error(`"after" needs this line, which is no longer in ${pictureFile}: ${returnLine}`);
  }
  return {
    name: 'after-of-a-shot',
    enforce: 'pre',
    transform: (code, id) =>
      id.endsWith('/bridge-picture.ts') ? code.replace(returnLine, `${runAfter}\n  ${returnLine}`) : null,
  };
}

/** An address that asks for no possible picture opens the game itself, and that would be photographed instead. */
async function checkShots() {
  const { readBridgePictureRequest } = await server.ssrLoadModule('/games/gate-shooter/bridge-picture-request.ts');
  for (const shot of shots) {
    if (readBridgePictureRequest(addressSearchOf(shot)) === null) throw new Error(`No such picture: ${JSON.stringify(shot)}`);
  }
}

function addressSearchOf({ stage, seconds, boss, after }) {
  const search = new URLSearchParams({ stage, seconds });
  if (boss !== undefined) search.set('boss', boss);
  if (after !== undefined) search.set('after', after);
  return `?${search}`;
}

/** All the pictures in rows, each under its name. */
async function writeContactSheet(names) {
  const { width: sheetWidth, highestPicture, nameHeight, gap } = CONTACT_SHEET;
  const pictures = await Promise.all(
    names.map(async (name) => {
      const resized = sharp(path.join(outputDirectory, `${name}.png`)).resize({
        height: highestPicture,
        withoutEnlargement: true,
      });
      const { data, info } = await resized.png().toBuffer({ resolveWithObject: true });
      return { name, data, width: info.width, height: info.height };
    }),
  );
  const columnWidth = Math.max(...pictures.map(({ width }) => width)) + gap;
  const columns = Math.floor(sheetWidth / columnWidth);
  const rowHeight = nameHeight + Math.max(...pictures.map(({ height }) => height)) + gap;
  const layers = pictures.flatMap(({ name, data, width }, index) => {
    const left = (index % columns) * columnWidth;
    const top = Math.floor(index / columns) * rowHeight;
    const nameImage = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${nameHeight}">
      <text x="4" y="25" font-family="sans-serif" font-size="22">${name}</text></svg>`;
    return [{ input: Buffer.from(nameImage), left, top }, { input: data, left, top: top + nameHeight }];
  });
  const file = path.join(outputDirectory, 'contact-sheet.png');
  const size = {
    width: Math.min(columns, pictures.length) * columnWidth,
    height: Math.ceil(pictures.length / columns) * rowHeight,
  };
  await sharp({ create: { ...size, channels: 3, background: 'white' } }).composite(layers).png().toFile(file);
  console.log(file);
}

stopWhenTooLong(LONGEST_RUN_MS.withoutPictures + shots.length * LONGEST_RUN_MS.forEachPicture);
const server = await createSiteServer(
  Number(options.get('port') ?? 4150),
  shots.some(({ after }) => after !== undefined) ? [createAfterPlugin()] : [],
);
try {
  await server.listen();
  await checkShots();
  // --url photographs a deployed page instead: only there do the asset paths under the site's sub-folder show.
  const pageAddress = options.get('url') ?? `${server.resolvedUrls.local[0]}games/gate-shooter/index.html`;
  mkdirSync(outputDirectory, { recursive: true });

  await withBrowser([], SCREEN, async (page) => {
    for (const [index, shot] of shots.entries()) {
      await page.send('Emulation.setDeviceMetricsOverride', readScreen(shot.screen ?? screenText));
      await openScene(page, pageAddress + addressSearchOf(shot));
      if (index === 0) {
        const graphicsCard = await evaluate(
          page,
          `(() => { const gl = document.createElement('canvas').getContext('webgl2');
            return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); })()`,
        );
        console.log('graphics card:', graphicsCard);
      }
      const clip = shot.part === undefined ? undefined : { ...shot.part, scale: 1 };
      const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip });
      const file = path.join(outputDirectory, `${shot.name}.png`);
      writeFileSync(file, Buffer.from(data, 'base64'));
      console.log(file, JSON.stringify(await evaluate(page, '({ ...document.documentElement.dataset })')));
    }
  });
  if (shots.length > 1) await writeContactSheet(shots.map(({ name }) => name));

  if (options.has('measure')) {
    // Without the frame rate limit, so that the time shown is the time a frame takes and not the screen's rate.
    await withBrowser(['--disable-frame-rate-limit', '--disable-gpu-vsync'], SCREEN, async (page) => {
      await openScene(page, pageAddress);
      // The game opens at the saved stage, so the stage to measure is saved first.
      await evaluate(
        page,
        `import('/games/gate-shooter/shooter-saved-progress.ts').then((module) => module.saveStageReached(${stageNumber}))`,
      );
      await openScene(page, pageAddress);
      const middle = { x: Math.round(SCREEN.width / 2), y: Math.round(SCREEN.height / 2) };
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
  await closeSiteServer(server);
}
process.exit(process.exitCode ?? 0);
