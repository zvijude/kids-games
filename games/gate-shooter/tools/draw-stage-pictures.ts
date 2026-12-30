// Draws moments of real runs to PNG files, so that a change in the graphics can be looked at without a browser:
// STAGE_PICTURES_DIR=<folder> pnpm exec vitest run --config games/gate-shooter/tools/stage-pictures.vitest.config.ts
// It cannot show exactly what a phone shows. The canvas is a headless stand-in that turns the drawing calls into SVG,
// the font is the one of this computer, and what the page puts over the canvas (the stage label, the restart button,
// the hint, the loss line and the win card) is missing.
// It runs inside vitest only because vitest already loads the TypeScript of the game. Its name has no ".test", so
// that pnpm run test, which the deploy runs, does not draw pictures.
// @ts-expect-error The project has no types for Node: only its build tools run there.
import { mkdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { addFeedbackEffects, createShooterEffects, type ShooterEffects } from '../shooter-effects';
import { renderShooterFrame } from '../shooter-renderer';
import { FIXED_STEP_SECONDS, ShooterSimulation } from '../shooter-simulation';
import { computeShooterWorldView } from '../shooter-world-view';
import { carefulPlayer, type PlayerFactory } from '../stage-acceptance';
import { generateStagePlan } from '../stage-generator';
import { createHeadlessCanvas, installHeadlessDocument, saveCanvasAsPng } from './headless-canvas';

type Moment = {
  pictureName: string;
  playerFactory: PlayerFactory;
  isReached: (simulation: ShooterSimulation, effects: ShooterEffects) => boolean;
  /** How much longer the run goes on, so that what the moment set off is in the middle of its movement. */
  extraSeconds: number;
};

/** In CSS pixels. */
type ScreenSize = { width: number; height: number };

const PHONE_SCREEN: ScreenSize = { width: 412, height: 915 };
const WIDE_SCREEN: ScreenSize = { width: 1280, height: 800 };
const DEVICE_PIXEL_RATIO = 2;
const PICTURED_STAGES = [1, 8];
const STEPS_BETWEEN_DECISIONS = 6;
const LONGEST_RUN_SECONDS = 90;
const MOST_RUNS_PER_MOMENT = 20;
const DRAG_ARROWS_VISIBLE_SECONDS = 0.5;

const { process } = globalThis as unknown as { process: { env: Record<string, string | undefined> } };

function createMoments(): Moment[] {
  return [
    {
      pictureName: 'gate-row',
      playerFactory: carefulPlayer,
      isReached: (simulation) => simulation.gateRows().some(({ y, takenSide }) => takenSide === null && y > 10),
      extraSeconds: 0,
    },
    {
      pictureName: 'gate-raised',
      playerFactory: carefulPlayer,
      isReached: (_simulation, { latestGateBumps }) => latestGateBumps.left !== null || latestGateBumps.right !== null,
      extraSeconds: 0,
    },
    {
      pictureName: 'gate-passed',
      playerFactory: carefulPlayer,
      isReached: (simulation) => simulation.gateRows().some(({ takenSide }) => takenSide !== null),
      extraSeconds: 0.15,
    },
    {
      pictureName: 'wave',
      playerFactory: carefulPlayer,
      isReached: (simulation) =>
        simulation.elapsedSeconds > 6 && simulation.enemies().filter(({ y }) => y > 3).length >= 10,
      extraSeconds: 0.4,
    },
    {
      pictureName: 'boss',
      playerFactory: carefulPlayer,
      isReached: (simulation) =>
        simulation.enemies().some(({ kind, health, maxHealth }) => kind === 'boss' && health < maxHealth * 0.6),
      extraSeconds: 0,
    },
    {
      pictureName: 'won',
      playerFactory: carefulPlayer,
      isReached: (simulation) => simulation.phase === 'won',
      extraSeconds: 0.3,
    },
    {
      pictureName: 'lost',
      playerFactory: () => () => null,
      isReached: (simulation) => simulation.phase === 'lost',
      extraSeconds: 0.2,
    },
  ];
}

async function savePicture(
  pictureName: string,
  simulation: ShooterSimulation,
  effects: ShooterEffects,
  outputDirectory: string,
  screen: ScreenSize = PHONE_SCREEN,
): Promise<void> {
  const canvas = createHeadlessCanvas(screen.width * DEVICE_PIXEL_RATIO, screen.height * DEVICE_PIXEL_RATIO);
  canvas.context.scale(DEVICE_PIXEL_RATIO, DEVICE_PIXEL_RATIO);
  renderShooterFrame(
    canvas.context as unknown as CanvasRenderingContext2D,
    computeShooterWorldView(screen.width, screen.height),
    simulation,
    effects,
    // The clock of a stage that waits stands at 0, where the arrows that invite to drag are still invisible.
    simulation.phase === 'waiting' ? DRAG_ARROWS_VISIBLE_SECONDS : simulation.elapsedSeconds,
  );
  await saveCanvasAsPng(canvas, `${outputDirectory}/${pictureName}.png`);
}

/** Returns whether the moment came at all before the run ended. */
async function savePictureOfMoment(
  stageNumber: number,
  moment: Moment,
  playerSeed: number,
  outputDirectory: string,
): Promise<boolean> {
  const scriptedPlayer = moment.playerFactory(playerSeed);
  const simulation = new ShooterSimulation(generateStagePlan(stageNumber), stageNumber);
  const effects = createShooterEffects();
  simulation.start();
  let extraStepsLeft: number | null = null;
  for (let stepIndex = 0; stepIndex * FIXED_STEP_SECONDS < LONGEST_RUN_SECONDS; stepIndex += 1) {
    if (extraStepsLeft === null && moment.isReached(simulation, effects)) {
      extraStepsLeft = Math.round(moment.extraSeconds / FIXED_STEP_SECONDS);
    }
    if (extraStepsLeft === 0) {
      await savePicture(`stage-${stageNumber}-${moment.pictureName}`, simulation, effects, outputDirectory);
      return true;
    }
    if (extraStepsLeft !== null) extraStepsLeft -= 1;
    if (stepIndex % STEPS_BETWEEN_DECISIONS === 0) {
      const targetX = scriptedPlayer(simulation);
      if (targetX !== null) simulation.moveTarget(targetX);
    }
    simulation.step(FIXED_STEP_SECONDS);
    addFeedbackEffects(effects, simulation.takeFeedback(), simulation.elapsedSeconds);
  }
  return false;
}

it('draws the stage pictures', async () => {
  const outputDirectory = process.env['STAGE_PICTURES_DIR'];
  if (outputDirectory === undefined) throw new Error('Set STAGE_PICTURES_DIR to the folder the pictures go to');
  installHeadlessDocument();
  mkdirSync(outputDirectory, { recursive: true });

  const missingMoments: string[] = [];
  for (const stageNumber of PICTURED_STAGES) {
    const waitingSimulation = new ShooterSimulation(generateStagePlan(stageNumber), stageNumber);
    await savePicture(`stage-${stageNumber}-waiting`, waitingSimulation, createShooterEffects(), outputDirectory);
    for (const moment of createMoments()) {
      let wasReached = false;
      // Even the careful player loses some of the runs, and then the boss or the win is never seen.
      for (let playerSeed = 1; playerSeed <= MOST_RUNS_PER_MOMENT && !wasReached; playerSeed += 1) {
        wasReached = await savePictureOfMoment(stageNumber, moment, playerSeed, outputDirectory);
      }
      if (!wasReached) missingMoments.push(`stage ${stageNumber}: ${moment.pictureName}`);
    }
  }

  const edgeSimulation = new ShooterSimulation(generateStagePlan(1), 1);
  edgeSimulation.moveTarget(Number.MAX_VALUE);
  for (let stepIndex = 0; stepIndex < 60; stepIndex += 1) edgeSimulation.step(FIXED_STEP_SECONDS);
  await savePicture(
    'finger-past-the-edge',
    edgeSimulation,
    { ...createShooterEffects(), pushedRoadEdge: 'right' },
    outputDirectory,
  );
  await savePicture('wide-screen', edgeSimulation, createShooterEffects(), outputDirectory, WIDE_SCREEN);
  expect(missingMoments).toEqual([]);
}, 300_000);
