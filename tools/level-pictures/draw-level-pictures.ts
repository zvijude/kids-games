// Draws every level, and a made-up level that has every hazard, to PNG files, so that a change in the levels or in the
// graphics can be looked at without a browser: pnpm run level-pictures, then open level-pictures-output/.
// It cannot show exactly what a phone shows. The canvas is a headless stand-in that turns the drawing calls into SVG:
// emoji come out black and white, the size of a text is estimated, and the buttons and texts that the page puts over
// the canvas are missing.
// It runs inside vitest only because vitest already loads the TypeScript of the game. Its name has no ".test", so
// that pnpm run test, which the deploy runs, does not draw pictures.
// With LEVEL_PICTURES_ONLY_FROM_LEVEL set to the first level number of one level file (21, 26, ...), only that file's
// levels are drawn: several designers work on level files at once, and each looks only at its own pictures.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { it } from 'vitest';
import { LEVEL_RANGES } from '../../src/all-levels';
import { renderGameFrame } from '../../src/game-renderer';
import { GameSimulation } from '../../src/game-simulation';
import type { LevelDefinition, TerrainPolygon, WorldPoint } from '../../src/level-definitions';
import { computeWorldView } from '../../src/world-view';
import {
  canvasToPng,
  createHeadlessCanvas,
  installHeadlessCanvasGlobals,
  savePicturesInOneRow,
} from './headless-canvas';

type Scene = { gameSimulation: GameSimulation; blockedFingerPoint: WorldPoint | null };

const OUTPUT_DIRECTORY = fileURLToPath(new URL('../../level-pictures-output/', import.meta.url));
const PHONE_WIDTH_PIXELS = 375;
const PHONE_HEIGHT_PIXELS = 812;
const LEVELS_PER_PICTURE = 5;
const LEVELS_ZOOM = 1.3;
const HAZARDS_ZOOM = 2;
const ANIMATION_SECONDS = 1.3;
const RANDOM_SEED = 1;
// A little over a sixtieth, so that the rounding of the sum never leaves a run one physics step short.
const STEP_SECONDS = 1 / 60 + 1e-9;

const EVERY_HAZARD_LEVEL: LevelDefinition = {
  petStarts: [{ x: 1.4, y: 11.4 }, { x: 7.6, y: 7.4 }],
  terrainPolygons: [
    createRectangle(0, 12, 3, 17),
    createRectangle(3, 14.5, 6, 17),
    createRectangle(6, 12, 9, 17),
    createRectangle(6, 8, 9, 8.5),
    createRectangle(0, 0, 4, 1.5),
    createRectangle(6.5, 11.8, 7.2, 12),
    createRectangle(7.2, 11.6, 8, 12),
    createRectangle(5, 5, 5.5, 5.6),
  ],
  spikeStrips: [
    { centerX: 2.6, centerY: 11.75, width: 0.8, height: 0.5, angleRadians: 0 },
    { centerX: 8.8, centerY: 6, width: 2, height: 0.4, angleRadians: -Math.PI / 2 },
  ],
  looseBoxes: [
    { centerX: 4.5, centerY: 11.8, width: 4, height: 0.4, angleRadians: 0 },
    { centerX: 8.6, centerY: 10.8, width: 0.5, height: 1.6, angleRadians: 0 },
    { centerX: 7.4, centerY: 10.6, width: 1.5, height: 1, angleRadians: 0 },
  ],
  lavaPools: [{ centerX: 4.5, centerY: 13.8, width: 3, height: 1.4 }],
  lavaDrippers: [{ x: 1.4, y: 2.6, firstDropSeconds: 0.1, intervalSeconds: 0.5 }],
  boulders: [{ x: 4.5, y: 10.8, radius: 0.8 }],
  bombs: [{ x: 6.4, y: 7.5, fuseSeconds: 3 }, { x: 3.6, y: 11.2, fuseSeconds: 1 }],
  sawBlades: [{ fromX: 1, fromY: 7, toX: 5, toY: 7, radius: 0.7, periodSeconds: 3 }],
  beeHives: [
    { x: 3, y: 4, beeCount: 6, releaseSeconds: 0 },
    { x: 6.4, y: 3.4, beeCount: 6, releaseSeconds: 3 },
  ],
  inkLimitMeters: 20,
};

function createRectangle(left: number, top: number, right: number, bottom: number): TerrainPolygon {
  return [{ x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }];
}

function createSceneBeforeRelease(levelDefinition: LevelDefinition): Scene {
  return { gameSimulation: new GameSimulation(levelDefinition, RANDOM_SEED), blockedFingerPoint: null };
}

function createSceneAfterRelease(levelDefinition: LevelDefinition, stepCount: number): Scene {
  const scene = createSceneBeforeRelease(levelDefinition);
  scene.gameSimulation.finishDrawing();
  for (let stepIndex = 0; stepIndex < stepCount; stepIndex += 1) scene.gameSimulation.step(STEP_SECONDS);
  return scene;
}

function createSceneWithBlockedLine(levelDefinition: LevelDefinition): Scene {
  const { gameSimulation } = createSceneBeforeRelease(levelDefinition);
  const drawnPoints = [{ x: 1, y: 9.5 }, { x: 2, y: 8.9 }, { x: 3, y: 8.8 }, { x: 4, y: 9 }, { x: 5, y: 9.5 }];
  for (const drawnPoint of drawnPoints) gameSimulation.tryAddDrawnPoint(drawnPoint);
  return { gameSimulation, blockedFingerPoint: { x: 7, y: 8.3 } };
}

function drawScene({ gameSimulation, blockedFingerPoint }: Scene, zoom: number): Promise<Buffer> {
  const canvas = createHeadlessCanvas(PHONE_WIDTH_PIXELS, PHONE_HEIGHT_PIXELS);
  renderGameFrame(
    canvas.context as unknown as CanvasRenderingContext2D,
    computeWorldView(PHONE_WIDTH_PIXELS, PHONE_HEIGHT_PIXELS),
    gameSimulation,
    blockedFingerPoint,
    ANIMATION_SECONDS,
  );
  return canvasToPng(canvas, zoom);
}

async function savePictureOfScenes(pictureName: string, scenes: Scene[], zoom: number): Promise<void> {
  const scenePictures = await Promise.all(scenes.map((scene) => drawScene(scene, zoom)));
  await savePicturesInOneRow(scenePictures, `${OUTPUT_DIRECTORY}${pictureName}.png`);
}

it('draws the level pictures', async () => {
  installHeadlessCanvasGlobals();
  mkdirSync(OUTPUT_DIRECTORY, { recursive: true });
  const onlyFromLevelText = process.env.LEVEL_PICTURES_ONLY_FROM_LEVEL;
  const onlyFromLevel = onlyFromLevelText === undefined ? null : Number(onlyFromLevelText);
  if (onlyFromLevel === null) {
    await savePictureOfScenes(
      'every-hazard-before-and-after-release',
      [createSceneBeforeRelease(EVERY_HAZARD_LEVEL), createSceneAfterRelease(EVERY_HAZARD_LEVEL, 45)],
      HAZARDS_ZOOM,
    );
    await savePictureOfScenes(
      'every-hazard-explosion-and-blocked-line',
      // 64 steps are just after the bomb with the fuse of one second went off.
      [createSceneAfterRelease(EVERY_HAZARD_LEVEL, 64), createSceneWithBlockedLine(EVERY_HAZARD_LEVEL)],
      HAZARDS_ZOOM,
    );
  }
  for (const { firstLevelNumber, levelDefinitions } of LEVEL_RANGES) {
    if (onlyFromLevel !== null && onlyFromLevel !== firstLevelNumber) continue;
    for (let firstIndex = 0; firstIndex < levelDefinitions.length; firstIndex += LEVELS_PER_PICTURE) {
      const levelsInPicture = levelDefinitions.slice(firstIndex, firstIndex + LEVELS_PER_PICTURE);
      const firstNumberInPicture = firstLevelNumber + firstIndex;
      await savePictureOfScenes(
        `levels-${firstNumberInPicture}-to-${firstNumberInPicture + levelsInPicture.length - 1}`,
        levelsInPicture.map(createSceneBeforeRelease),
        LEVELS_ZOOM,
      );
    }
  }
}, 120_000);
