import { describe, expect, test } from 'vitest';
import {
  BOMB_BLAST_RADIUS_METERS,
  EARLY_WIN_CALM_SECONDS,
  EXPLOSION_AFTERMATH_SECONDS,
  GameSimulation,
  MAXIMUM_LOSS_AFTERMATH_SECONDS,
  MAXIMUM_OVERTIME_SECONDS,
  MINIMUM_LOSS_AFTERMATH_SECONDS,
  MINIMUM_RELEASE_STROKE_METERS,
  SURVIVE_SECONDS,
  type GamePhase,
  type HurtCause,
} from './game-simulation';
import { strokeWinRate } from './level-acceptance';
import type { LevelDefinition, WorldPoint } from './level-definitions';
import { LEVELS_46_TO_50 } from './levels-46-to-50';
import { pointsThrough, tracedUntilInkRunsOut } from './strong-bee-level-tests';

const STEP_SECONDS = 1 / 60;

const FLAT_GROUND = [
  { x: 0, y: 12 },
  { x: 9, y: 12 },
  { x: 9, y: 17 },
  { x: 0, y: 17 },
];
const EMPTY_LEVEL: LevelDefinition = {
  petStarts: [],
  terrainPolygons: [],
  spikeStrips: [],
  looseBoxes: [],
  lavaPools: [],
  lavaDrippers: [],
  boulders: [],
  bombs: [],
  sawBlades: [],
  beeHives: [],
  inkLimitMeters: 20,
};
const FLAT_LEVEL: LevelDefinition = { ...EMPTY_LEVEL, terrainPolygons: [FLAT_GROUND] };

function startRun(levelDefinition: LevelDefinition, randomSeed: number, stroke: WorldPoint[]): GameSimulation {
  const gameSimulation = new GameSimulation(levelDefinition, randomSeed);
  for (const point of stroke) {
    expect(gameSimulation.tryAddDrawnPoint(point), `point ${point.x},${point.y} is accepted`).toBe(true);
  }
  gameSimulation.finishDrawing();
  expect(gameSimulation.phase).toBe('running');
  return gameSimulation;
}

function runSteps(gameSimulation: GameSimulation, stepCount: number): void {
  for (let stepIndex = 0; stepIndex < stepCount; stepIndex += 1) gameSimulation.step(STEP_SECONDS);
}

function hurtCauses(gameSimulation: GameSimulation): (HurtCause | null)[] {
  return gameSimulation.petSnapshots().map((pet) => pet.hurtCause);
}

type RunResult = { phase: GamePhase; secondsToFirstHurt: number | null; secondsToEnd: number };

function runToEnd(gameSimulation: GameSimulation): RunResult {
  const mostSteps = (SURVIVE_SECONDS + MAXIMUM_OVERTIME_SECONDS + MAXIMUM_LOSS_AFTERMATH_SECONDS + 1) * 60;
  let firstHurtStep: number | null = null;
  let stepCount = 0;
  while (stepCount < mostSteps && gameSimulation.phase === 'running') {
    gameSimulation.step(STEP_SECONDS);
    stepCount += 1;
    if (firstHurtStep === null && hurtCauses(gameSimulation).some((cause) => cause !== null)) firstHurtStep = stepCount;
  }
  return {
    phase: gameSimulation.phase,
    secondsToFirstHurt: firstHurtStep === null ? null : firstHurtStep * STEP_SECONDS,
    secondsToEnd: stepCount * STEP_SECONDS,
  };
}

test('before the release nothing moves and the snapshots show the start poses', () => {
  const levelDefinition: LevelDefinition = {
    ...FLAT_LEVEL,
    petStarts: [{ x: 2, y: 9 }],
    looseBoxes: [{ centerX: 7, centerY: 9, width: 1, height: 0.5, angleRadians: 0.3 }],
    lavaDrippers: [{ x: 1, y: 2, firstDropSeconds: 0, intervalSeconds: 1 }],
    boulders: [{ x: 4, y: 9, radius: 0.7 }],
    bombs: [{ x: 5.5, y: 9, fuseSeconds: 0.5 }],
    sawBlades: [{ fromX: 1, fromY: 5, toX: 8, toY: 6, radius: 0.5, periodSeconds: 3 }],
    beeHives: [{ x: 4, y: 3, beeCount: 3, releaseSeconds: 0 }],
  };
  const gameSimulation = new GameSimulation(levelDefinition, 1);
  runSteps(gameSimulation, 60);
  expect(gameSimulation.phase).toBe('drawing');
  expect(gameSimulation.secondsRemaining).toBe(SURVIVE_SECONDS);
  expect(gameSimulation.petSnapshots()).toEqual([{ x: 2, y: 9, angleRadians: 0, hurtCause: null }]);
  // The engine keeps an angle as a sine and a cosine, so it comes back rounded.
  expect(gameSimulation.looseBoxSnapshots()).toEqual([
    { centerX: 7, centerY: 9, width: 1, height: 0.5, angleRadians: expect.closeTo(0.3, 10) },
  ]);
  expect(gameSimulation.boulderSnapshots()).toEqual([{ x: 4, y: 9, radius: 0.7, angleRadians: 0 }]);
  expect(gameSimulation.bombSnapshots()).toEqual([{ x: 5.5, y: 9, angleRadians: 0, secondsUntilExplosion: 0.5 }]);
  expect(gameSimulation.sawBladeSnapshots()).toEqual([{ x: 1, y: 5, radius: 0.5, angleRadians: 0 }]);
  expect(gameSimulation.beeSnapshots()).toEqual([]);
  expect(gameSimulation.lavaDropSnapshots()).toEqual([]);
  expect(gameSimulation.explosionSnapshots()).toEqual([]);
});

describe('drawing', () => {
  const levelDefinition: LevelDefinition = {
    ...FLAT_LEVEL,
    petStarts: [{ x: 4.5, y: 11.4 }],
    spikeStrips: [{ centerX: 1, centerY: 11.75, width: 1, height: 0.5, angleRadians: 0 }],
    looseBoxes: [{ centerX: 7.5, centerY: 11.5, width: 1, height: 1, angleRadians: 0 }],
    lavaPools: [{ centerX: 2.5, centerY: 11.5, width: 1, height: 1 }],
    lavaDrippers: [{ x: 8, y: 1, firstDropSeconds: 0, intervalSeconds: 1 }],
    boulders: [{ x: 1, y: 5, radius: 0.7 }],
    bombs: [{ x: 7.5, y: 5, fuseSeconds: 3 }],
    sawBlades: [{ fromX: 4.5, fromY: 6, toX: 4.5, toY: 9, radius: 0.5, periodSeconds: 2 }],
    beeHives: [{ x: 4.5, y: 3, beeCount: 1, releaseSeconds: 0 }],
  };

  test.each([
    { obstacle: 'terrain', point: { x: 3, y: 13 } },
    { obstacle: 'a spike strip', point: { x: 1, y: 11.75 } },
    { obstacle: 'a loose box', point: { x: 7.5, y: 11.5 } },
    { obstacle: 'a pet', point: { x: 4.5, y: 11 } },
    { obstacle: 'a hive', point: { x: 4.7, y: 3 } },
    { obstacle: 'half a line around a boulder', point: { x: 1.79, y: 5 } },
    { obstacle: 'half a line around a bomb', point: { x: 7.97, y: 5 } },
    { obstacle: 'half a line around a saw blade', point: { x: 5.09, y: 6 } },
    { obstacle: 'the space left of the world', point: { x: -0.1, y: 8 } },
    { obstacle: 'the space below the world', point: { x: 3, y: 16.1 } },
  ])('a point inside $obstacle is rejected', ({ point }) => {
    const gameSimulation = new GameSimulation(levelDefinition, 1);
    expect(gameSimulation.tryAddDrawnPoint(point)).toBe(false);
    expect(gameSimulation.drawnLineWorldPoints()).toEqual([]);
  });

  test.each([
    { place: 'just beside a boulder', point: { x: 1.81, y: 5 } },
    { place: 'just beside a bomb', point: { x: 7.99, y: 5 } },
    { place: 'just beside a saw blade', point: { x: 5.11, y: 6 } },
    { place: 'on the far end of a saw blade path', point: { x: 4.5, y: 9 } },
    { place: 'in a lava pool', point: { x: 2.5, y: 11.5 } },
    { place: 'on a lava dripper', point: { x: 8, y: 1 } },
  ])('a point $place is accepted', ({ point }) => {
    expect(new GameSimulation(levelDefinition, 1).tryAddDrawnPoint(point)).toBe(true);
  });

  test.each([
    { obstacle: 'the pet', from: { x: 3.5, y: 11.4 }, to: { x: 6, y: 11.4 } },
    { obstacle: 'the loose box', from: { x: 6.5, y: 11.5 }, to: { x: 8.5, y: 11.5 } },
    { obstacle: 'the hive', from: { x: 3, y: 3 }, to: { x: 6, y: 3 } },
    { obstacle: 'the boulder', from: { x: 1, y: 4 }, to: { x: 1, y: 6 } },
    { obstacle: 'the bomb', from: { x: 7.5, y: 4 }, to: { x: 7.5, y: 6 } },
    { obstacle: 'the saw blade', from: { x: 3.5, y: 6 }, to: { x: 5.5, y: 6 } },
  ])('a segment through $obstacle is rejected', ({ from, to }) => {
    const gameSimulation = new GameSimulation(levelDefinition, 1);
    expect(gameSimulation.tryAddDrawnPoint(from)).toBe(true);
    expect(gameSimulation.tryAddDrawnPoint(to)).toBe(false);
    expect(gameSimulation.drawnLineWorldPoints()).toEqual([from]);
    expect(gameSimulation.inkUsedMeters).toBe(0);
  });

  test('a point closer to the terrain than half the line thickness is rejected', () => {
    const gameSimulation = new GameSimulation(levelDefinition, 1);
    expect(gameSimulation.tryAddDrawnPoint({ x: 3, y: 11.95 })).toBe(false);
    expect(gameSimulation.tryAddDrawnPoint({ x: 3, y: 11.85 })).toBe(true);
  });

  test('a point too close to the previous one is rejected', () => {
    const gameSimulation = new GameSimulation(levelDefinition, 1);
    expect(gameSimulation.tryAddDrawnPoint({ x: 2, y: 8 })).toBe(true);
    expect(gameSimulation.tryAddDrawnPoint({ x: 2.2, y: 8 })).toBe(false);
    expect(gameSimulation.tryAddDrawnPoint({ x: 2.3, y: 8 })).toBe(true);
  });

  test.each([
    { inkLimitMeters: 4, rejectedX: 5.5, acceptedX: 5 },
    { inkLimitMeters: 7, rejectedX: 8.5, acceptedX: 8 },
  ])(
    'with $inkLimitMeters m of ink, a point beyond the limit is rejected and one exactly at it is accepted',
    ({ inkLimitMeters, rejectedX, acceptedX }) => {
      const gameSimulation = new GameSimulation({ ...FLAT_LEVEL, inkLimitMeters }, 1);
      expect(gameSimulation.tryAddDrawnPoint({ x: 1, y: 8 })).toBe(true);
      expect(gameSimulation.tryAddDrawnPoint({ x: rejectedX, y: 8 })).toBe(false);
      expect(gameSimulation.inkUsedMeters).toBe(0);
      expect(gameSimulation.tryAddDrawnPoint({ x: acceptedX, y: 8 })).toBe(true);
      expect(gameSimulation.inkUsedMeters).toBe(inkLimitMeters);
      expect(gameSimulation.tryAddDrawnPoint({ x: acceptedX, y: 7.5 })).toBe(false);
    },
  );

  test('a stroke can be released only while drawing and from the minimum length', () => {
    const gameSimulation = new GameSimulation(levelDefinition, 1);
    expect(gameSimulation.canReleaseStroke).toBe(false);
    gameSimulation.tryAddDrawnPoint({ x: 2, y: 8 });
    expect(gameSimulation.canReleaseStroke).toBe(false);
    gameSimulation.tryAddDrawnPoint({ x: 2 + MINIMUM_RELEASE_STROKE_METERS - 0.1, y: 8 });
    expect(gameSimulation.canReleaseStroke).toBe(false);
    gameSimulation.tryAddDrawnPoint({ x: 3, y: 8 });
    expect(gameSimulation.canReleaseStroke).toBe(true);
    gameSimulation.finishDrawing();
    expect(gameSimulation.canReleaseStroke).toBe(false);
  });

  test('cancelling clears the stroke and its ink, and a new stroke can start anywhere', () => {
    const gameSimulation = new GameSimulation(levelDefinition, 1);
    gameSimulation.tryAddDrawnPoint({ x: 2, y: 8 });
    gameSimulation.tryAddDrawnPoint({ x: 3.5, y: 8 });
    gameSimulation.cancelDrawing();
    expect(gameSimulation.phase).toBe('drawing');
    expect(gameSimulation.drawnLineWorldPoints()).toEqual([]);
    expect(gameSimulation.inkUsedMeters).toBe(0);
    expect(gameSimulation.tryAddDrawnPoint({ x: 6, y: 8 })).toBe(true);
    expect(gameSimulation.tryAddDrawnPoint({ x: 8, y: 8 })).toBe(true);
    expect(gameSimulation.inkUsedMeters).toBe(2);
  });

  test('cancelling after the release changes nothing', () => {
    const gameSimulation = startRun(levelDefinition, 1, [{ x: 2, y: 8 }, { x: 3.5, y: 8 }]);
    gameSimulation.cancelDrawing();
    expect(gameSimulation.phase).toBe('running');
    expect(gameSimulation.drawnLineWorldPoints()).toHaveLength(2);
    expect(gameSimulation.inkUsedMeters).toBe(1.5);
  });

  test.each([{ stroke: [] }, { stroke: [{ x: 2, y: 8 }] }])(
    'finishing with $stroke.length points starts the run without a line',
    ({ stroke }) => {
      const gameSimulation = startRun(levelDefinition, 1, stroke);
      expect(gameSimulation.drawnLineWorldPoints()).toEqual([]);
      gameSimulation.step(STEP_SECONDS);
      expect(gameSimulation.beeSnapshots()).toHaveLength(1);
      expect(gameSimulation.tryAddDrawnPoint({ x: 2, y: 8 })).toBe(false);
    },
  );
});

// A blade that goes up and down between two walls and carries whatever lies on it, so that it never comes to rest.
const LIFT_LEVEL: LevelDefinition = {
  ...EMPTY_LEVEL,
  terrainPolygons: [
    [{ x: 2, y: 2 }, { x: 3.7, y: 2 }, { x: 3.7, y: 12 }, { x: 2, y: 12 }],
    [{ x: 5.3, y: 2 }, { x: 7, y: 2 }, { x: 7, y: 12 }, { x: 5.3, y: 12 }],
  ],
  sawBlades: [{ fromX: 4.5, fromY: 10, toX: 4.5, toY: 7, radius: 0.6, periodSeconds: 6 }],
};

describe('winning', () => {
  const petOnFlatGround = { x: 4.5, y: 11.4 };

  test('a calm level is won early, with time left on the countdown', () => {
    const gameSimulation = startRun({ ...FLAT_LEVEL, petStarts: [petOnFlatGround] }, 1, []);
    const runResult = runToEnd(gameSimulation);
    expect(runResult.phase).toBe('won');
    expect(runResult.secondsToEnd).toBeCloseTo(EARLY_WIN_CALM_SECONDS, 5);
    expect(gameSimulation.secondsRemaining).toBeCloseTo(SURVIVE_SECONDS - EARLY_WIN_CALM_SECONDS, 5);
  });

  test('a calm level is won early while its bees are still alive', () => {
    // The pet sits in a closed room.
    const levelDefinition: LevelDefinition = {
      ...FLAT_LEVEL,
      petStarts: [petOnFlatGround],
      terrainPolygons: [
        FLAT_GROUND,
        [{ x: 3, y: 10 }, { x: 6, y: 10 }, { x: 6, y: 10.4 }, { x: 3, y: 10.4 }],
        [{ x: 3, y: 10.4 }, { x: 3.5, y: 10.4 }, { x: 3.5, y: 12 }, { x: 3, y: 12 }],
        [{ x: 5.5, y: 10.4 }, { x: 6, y: 10.4 }, { x: 6, y: 12 }, { x: 5.5, y: 12 }],
      ],
      beeHives: [{ x: 4.5, y: 5, beeCount: 5, releaseSeconds: 0 }],
    };
    const gameSimulation = startRun(levelDefinition, 1, []);
    const runResult = runToEnd(gameSimulation);
    expect(runResult.phase).toBe('won');
    expect(runResult.secondsToEnd).toBeCloseTo(EARLY_WIN_CALM_SECONDS, 5);
    expect(gameSimulation.beeSnapshots()).toHaveLength(5);
  });

  test.each([
    { event: 'a hive is released', hazard: { beeHives: [{ x: 1, y: 2, beeCount: 1, releaseSeconds: 5 }] } },
    { event: 'a bomb explodes', hazard: { bombs: [{ x: 1, y: 11.62, fuseSeconds: 5 }] } },
    { event: 'the first drop falls', hazard: { lavaDrippers: [{ x: 1, y: 2, firstDropSeconds: 5, intervalSeconds: 1 }] } },
  ])('the calm is counted only from the moment $event', ({ hazard }) => {
    const gameSimulation = startRun({ ...FLAT_LEVEL, ...hazard }, 1, []);
    const runResult = runToEnd(gameSimulation);
    expect(runResult.phase).toBe('won');
    expect(runResult.secondsToEnd).toBeCloseTo(5 + EARLY_WIN_CALM_SECONDS, 5);
  });

  test.each([
    {
      hazardName: 'a saw blade',
      hazard: { sawBlades: [{ fromX: 1, fromY: 3, toX: 3, toY: 3, radius: 0.4, periodSeconds: 5 }] },
      expectedSeconds: 5,
    },
    {
      hazardName: 'a lava dripper',
      hazard: { lavaDrippers: [{ x: 1, y: 8, firstDropSeconds: 0, intervalSeconds: 4 }] },
      expectedSeconds: 5,
    },
  ])('with $hazardName the calm must last a full cycle', ({ hazard, expectedSeconds }) => {
    const gameSimulation = startRun({ ...FLAT_LEVEL, ...hazard, petStarts: [petOnFlatGround] }, 1, []);
    const runResult = runToEnd(gameSimulation);
    expect(runResult.phase).toBe('won');
    expect(runResult.secondsToEnd).toBeCloseTo(expectedSeconds, 5);
  });

  test('a pet that still rolls when the countdown ends is watched in overtime until it slows down', () => {
    // It rolls from side to side in a shallow valley, and at 10 seconds it is on its way back.
    const levelDefinition: LevelDefinition = {
      ...EMPTY_LEVEL,
      petStarts: [{ x: 2.56, y: 11.2 }],
      terrainPolygons: [
        [{ x: 0, y: 11.55 }, { x: 4.5, y: 12 }, { x: 4.5, y: 17 }, { x: 0, y: 17 }],
        [{ x: 4.5, y: 12 }, { x: 9, y: 11.55 }, { x: 9, y: 17 }, { x: 4.5, y: 17 }],
      ],
    };
    const gameSimulation = startRun(levelDefinition, 1, []);
    runSteps(gameSimulation, SURVIVE_SECONDS * 60 - 1);
    expect(gameSimulation.isOvertime).toBe(false);
    runSteps(gameSimulation, 1);
    expect(gameSimulation.phase).toBe('running');
    expect(gameSimulation.isOvertime).toBe(true);
    runSteps(gameSimulation, 30);
    expect(gameSimulation.secondsRemaining).toBe(0);
    const runResult = runToEnd(gameSimulation);
    expect(runResult.phase).toBe('won');
    expect(runResult.secondsToEnd).toBeLessThan(MAXIMUM_OVERTIME_SECONDS - 0.5);
    expect(gameSimulation.isOvertime).toBe(false);
  });

  test('overtime ends at its maximum even when a boulder never rests', () => {
    const gameSimulation = startRun({ ...LIFT_LEVEL, boulders: [{ x: 4.5, y: 8.7, radius: 0.7 }] }, 1, []);
    const runResult = runToEnd(gameSimulation);
    expect(runResult.phase).toBe('won');
    expect(runResult.secondsToEnd).toBeCloseTo(SURVIVE_SECONDS + MAXIMUM_OVERTIME_SECONDS, 5);
  });

  test('a bomb that explodes after the countdown is waited for, with its explosion', () => {
    const gameSimulation = startRun({ ...FLAT_LEVEL, bombs: [{ x: 1, y: 11.62, fuseSeconds: 12 }] }, 1, []);
    const runResult = runToEnd(gameSimulation);
    expect(runResult.phase).toBe('won');
    expect(runResult.secondsToEnd).toBeCloseTo(12 + EXPLOSION_AFTERMATH_SECONDS, 5);
    expect(gameSimulation.explosionSnapshots()).toEqual([]);
  });
});

describe('hurt and loss', () => {
  const spikesUnderPet = { centerX: 2, centerY: 11.75, width: 1.5, height: 0.5, angleRadians: 0 };

  test('after a pet is hurt, a bomb with a short fuse still explodes and its explosion ends', () => {
    const gameSimulation = startRun(
      {
        ...FLAT_LEVEL,
        petStarts: [{ x: 2, y: 10.9 }],
        spikeStrips: [spikesUnderPet],
        bombs: [{ x: 7, y: 11.62, fuseSeconds: 2.5 }],
      },
      1,
      [],
    );
    const runResult = runToEnd(gameSimulation);
    expect(runResult.phase).toBe('lost');
    expect(runResult.secondsToFirstHurt).toBeLessThan(1);
    expect(runResult.secondsToEnd).toBeCloseTo(2.5 + EXPLOSION_AFTERMATH_SECONDS, 5);
    expect(gameSimulation.bombSnapshots()).toEqual([]);
  });

  test('a bomb with a long fuse does not delay the loss', () => {
    const gameSimulation = startRun(
      {
        ...FLAT_LEVEL,
        petStarts: [{ x: 2, y: 10.9 }],
        spikeStrips: [spikesUnderPet],
        bombs: [{ x: 7, y: 11.62, fuseSeconds: 9 }],
      },
      1,
      [],
    );
    const runResult = runToEnd(gameSimulation);
    expect(runResult.secondsToEnd - (runResult.secondsToFirstHurt ?? 0)).toBeCloseTo(1, 1);
    expect(gameSimulation.bombSnapshots()).toHaveLength(1);
  });

  test('a pet hurt in the air is seen falling all the way to the ground', () => {
    const gameSimulation = startRun(
      {
        ...FLAT_LEVEL,
        petStarts: [{ x: 4.5, y: 3 }],
        lavaPools: [{ centerX: 4.5, centerY: 4, width: 2, height: 0.4 }],
      },
      1,
      [],
    );
    const runResult = runToEnd(gameSimulation);
    expect(runResult.phase).toBe('lost');
    expect(runResult.secondsToEnd - (runResult.secondsToFirstHurt ?? 0)).toBeGreaterThan(1.2);
    expect(gameSimulation.petSnapshots()[0]?.y).toBeCloseTo(11.4, 1);
  });

  test('the loss comes at the longest aftermath even when the hurt pet never rests', () => {
    const gameSimulation = startRun({ ...LIFT_LEVEL, petStarts: [{ x: 4.5, y: 8.8 }] }, 1, []);
    const runResult = runToEnd(gameSimulation);
    expect(runResult.phase).toBe('lost');
    expect(runResult.secondsToEnd - (runResult.secondsToFirstHurt ?? 0)).toBeCloseTo(MAXIMUM_LOSS_AFTERMATH_SECONDS, 1);
  });

  test('a pet on a spike strip is hurt, and the level is lost 1 second later', () => {
    const levelDefinition = { ...FLAT_LEVEL, petStarts: [{ x: 2, y: 10.9 }], spikeStrips: [spikesUnderPet] };
    const gameSimulation = startRun(levelDefinition, 1, []);
    const runResult = runToEnd(gameSimulation);
    expect(runResult.phase).toBe('lost');
    expect(hurtCauses(gameSimulation)).toEqual(['spikes']);
    expect(runResult.secondsToFirstHurt).not.toBeNull();
    expect(runResult.secondsToEnd - (runResult.secondsToFirstHurt ?? 0)).toBeCloseTo(1, 1);
  });

  test('a pet hurt just before the timer ends freezes the countdown and still loses', () => {
    const levelDefinition = {
      ...FLAT_LEVEL,
      petStarts: [{ x: 3, y: 11.4 }],
      bombs: [{ x: 4.5, y: 11.62, fuseSeconds: 9.5 }],
    };
    const gameSimulation = startRun(levelDefinition, 1, []);
    const runResult = runToEnd(gameSimulation);
    expect(runResult.secondsToFirstHurt).toBeCloseTo(9.5, 5);
    expect(runResult.phase).toBe('lost');
    expect(runResult.secondsToEnd).toBeGreaterThanOrEqual(9.5 + MINIMUM_LOSS_AFTERMATH_SECONDS);
    expect(runResult.secondsToEnd).toBeLessThanOrEqual(9.5 + MAXIMUM_LOSS_AFTERMATH_SECONDS);
    expect(gameSimulation.secondsRemaining).toBeCloseTo(0.5, 5);
    expect(gameSimulation.isOvertime).toBe(false);
  });

  test('a pet that falls below the world is hurt there, and the level is lost 1 second later', () => {
    const gameSimulation = startRun({ ...EMPTY_LEVEL, petStarts: [{ x: 4.5, y: 15.5 }] }, 1, []);
    const runResult = runToEnd(gameSimulation);
    expect(runResult.phase).toBe('lost');
    expect(hurtCauses(gameSimulation)).toEqual(['fell']);
    // 1.5 meters of free fall at 4 m/s².
    expect(runResult.secondsToFirstHurt).toBeCloseTo(Math.sqrt((2 * 1.5) / 4), 1);
    expect(runResult.secondsToEnd - (runResult.secondsToFirstHurt ?? 0)).toBeCloseTo(1, 1);
  });

  test.each([
    { hurtPetIndex: 0, petStarts: [{ x: 2, y: 10.9 }, { x: 6, y: 11.4 }] },
    { hurtPetIndex: 1, petStarts: [{ x: 6, y: 11.4 }, { x: 2, y: 10.9 }] },
  ])('with two pets, hurting only pet $hurtPetIndex loses', ({ hurtPetIndex, petStarts }) => {
    const gameSimulation = startRun({ ...FLAT_LEVEL, petStarts, spikeStrips: [spikesUnderPet] }, 1, []);
    expect(runToEnd(gameSimulation).phase).toBe('lost');
    expect(hurtCauses(gameSimulation)).toEqual(hurtPetIndex === 0 ? ['spikes', null] : [null, 'spikes']);
  });

  test('a pet keeps the first cause that hurt it', () => {
    const gameSimulation = startRun(
      {
        ...EMPTY_LEVEL,
        petStarts: [{ x: 4.5, y: 15.5 }],
        lavaPools: [{ centerX: 4.5, centerY: 15.8, width: 2, height: 0.4 }],
      },
      1,
      [],
    );
    expect(runToEnd(gameSimulation).phase).toBe('lost');
    expect(gameSimulation.petSnapshots()[0]?.y).toBeGreaterThan(17);
    expect(hurtCauses(gameSimulation)).toEqual(['lava']);
  });

  test('a stung pet is hurt by a bee', () => {
    const gameSimulation = startRun(
      {
        ...FLAT_LEVEL,
        petStarts: [{ x: 4.5, y: 11.4 }],
        beeHives: [{ x: 4.5, y: 7, beeCount: 8, releaseSeconds: 0 }],
      },
      1,
      [],
    );
    expect(runToEnd(gameSimulation).phase).toBe('lost');
    expect(hurtCauses(gameSimulation)).toEqual(['bee']);
  });

  test('nothing changes after the level ends', () => {
    const gameSimulation = startRun({ ...EMPTY_LEVEL, petStarts: [{ x: 4.5, y: 15.5 }] }, 1, []);
    runToEnd(gameSimulation);
    const petSnapshotsAtEnd = gameSimulation.petSnapshots();
    gameSimulation.step(STEP_SECONDS);
    expect(gameSimulation.petSnapshots()).toEqual(petSnapshotsAtEnd);
    expect(gameSimulation.phase).toBe('lost');
  });
});

describe('lava pool', () => {
  const lavaPool = { centerX: 2, centerY: 11.5, width: 2, height: 1 };

  test('a pet that sinks into it is hurt at its surface and reaches the ground below', () => {
    const gameSimulation = startRun({ ...FLAT_LEVEL, petStarts: [{ x: 2, y: 10 }], lavaPools: [lavaPool] }, 1, []);
    const runResult = runToEnd(gameSimulation);
    // 0.4 meters of free fall at 4 m/s² until the circle overlaps the surface.
    expect(runResult.secondsToFirstHurt).toBeCloseTo(Math.sqrt((2 * 0.4) / 4), 1);
    expect(runResult.phase).toBe('lost');
    expect(hurtCauses(gameSimulation)).toEqual(['lava']);
    expect(gameSimulation.petSnapshots()[0]?.y).toBeCloseTo(11.4, 1);
  });

  test('a pet beside it is not hurt, and a box sinks through it', () => {
    const levelDefinition = {
      ...FLAT_LEVEL,
      petStarts: [{ x: 3.7, y: 11.4 }],
      lavaPools: [lavaPool],
      looseBoxes: [{ centerX: 2, centerY: 10, width: 0.6, height: 0.6, angleRadians: 0 }],
    };
    const gameSimulation = startRun(levelDefinition, 1, []);
    expect(runToEnd(gameSimulation).phase).toBe('won');
    expect(gameSimulation.looseBoxSnapshots()[0]?.centerY).toBeCloseTo(11.7, 1);
  });
});

describe('lava dripper', () => {
  const levelDefinition: LevelDefinition = {
    ...FLAT_LEVEL,
    petStarts: [{ x: 4.5, y: 11.4 }],
    lavaDrippers: [{ x: 4.5, y: 6, firstDropSeconds: 0.5, intervalSeconds: 1 }],
  };

  test('drops appear at the dripper from the first drop time, once per interval', () => {
    const gameSimulation = startRun({ ...levelDefinition, petStarts: [] }, 1, []);
    runSteps(gameSimulation, 30);
    expect(gameSimulation.lavaDropSnapshots()).toEqual([]);
    runSteps(gameSimulation, 1);
    expect(gameSimulation.lavaDropSnapshots()).toHaveLength(1);
    expect(gameSimulation.lavaDropSnapshots()[0]?.x).toBe(4.5);
    expect(gameSimulation.lavaDropSnapshots()[0]?.y).toBeCloseTo(6, 1);
    runSteps(gameSimulation, 59);
    expect(gameSimulation.lavaDropSnapshots()).toHaveLength(1);
    runSteps(gameSimulation, 1);
    expect(gameSimulation.lavaDropSnapshots()).toHaveLength(2);
  });

  test('a drop hurts an unsheltered pet and disappears', () => {
    const gameSimulation = startRun(levelDefinition, 1, []);
    while (hurtCauses(gameSimulation)[0] === null && gameSimulation.phase === 'running') runSteps(gameSimulation, 1);
    expect(hurtCauses(gameSimulation)).toEqual(['lava']);
    for (const lavaDrop of gameSimulation.lavaDropSnapshots()) expect(lavaDrop.y).toBeLessThan(10);
    expect(runToEnd(gameSimulation).phase).toBe('lost');
  });

  test('a roof made of the line stops every drop', () => {
    const roofStroke = [
      { x: 3.3, y: 11.85 },
      { x: 3.3, y: 10.2 },
      { x: 5.7, y: 10.2 },
      { x: 5.7, y: 11.85 },
    ];
    const gameSimulation = startRun(levelDefinition, 1, roofStroke);
    let lowestDropY = 0;
    while (gameSimulation.phase === 'running') {
      runSteps(gameSimulation, 1);
      for (const lavaDrop of gameSimulation.lavaDropSnapshots()) lowestDropY = Math.max(lowestDropY, lavaDrop.y);
    }
    expect(gameSimulation.phase).toBe('won');
    expect(lowestDropY).toBeGreaterThan(9);
    expect(lowestDropY).toBeLessThan(10.2);
  });
});

test('a very long line, which is simulated without continuous collision, still stops bees and drops', () => {
  const leftFoot = { x: 3.3, y: 11.85 };
  const rightFoot = { x: 5.7, y: 11.85 };
  const wayRight = [{ x: 3.3, y: 10.2 }, { x: 5.7, y: 10.2 }, rightFoot];
  const wayLeft = [{ x: 5.7, y: 10.2 }, { x: 3.3, y: 10.2 }, leftFoot];
  const stroke = [leftFoot, ...Array.from({ length: 4 }, () => [...wayRight, ...wayLeft]).flat()];
  for (const randomSeed of [1, 2, 3, 4, 5]) {
    const gameSimulation = startRun(
      {
        ...FLAT_LEVEL,
        petStarts: [{ x: 4.5, y: 11.4 }],
        inkLimitMeters: 60,
        lavaDrippers: [{ x: 4.5, y: 1, firstDropSeconds: 0, intervalSeconds: 0.5 }],
        // The second hive keeps the run going, so that the first bees dash at the line for 6 seconds.
        beeHives: [
          { x: 2, y: 6, beeCount: 12, releaseSeconds: 0 },
          { x: 7, y: 6, beeCount: 1, releaseSeconds: 3 },
        ],
      },
      randomSeed,
      stroke,
    );
    expect(gameSimulation.inkUsedMeters).toBeGreaterThan(40);
    expect(runToEnd(gameSimulation).phase).toBe('won');
  }
});

describe('boulder', () => {
  const levelDefinition: LevelDefinition = {
    ...FLAT_LEVEL,
    petStarts: [{ x: 7, y: 11.4 }],
    terrainPolygons: [
      FLAT_GROUND,
      [
        { x: 0, y: 9 },
        { x: 4.5, y: 12 },
        { x: 0, y: 12 },
      ],
      [
        { x: 8.4, y: 9 },
        { x: 9, y: 9 },
        { x: 9, y: 12 },
        { x: 8.4, y: 12 },
      ],
    ],
    boulders: [{ x: 1, y: 9, radius: 0.5 }],
  };

  test('it rolls down a slope and hurts the pet', () => {
    const gameSimulation = startRun(levelDefinition, 1, []);
    expect(runToEnd(gameSimulation).phase).toBe('lost');
    expect(hurtCauses(gameSimulation)).toEqual(['boulder']);
    const boulder = gameSimulation.boulderSnapshots()[0];
    expect(boulder?.x).toBeGreaterThan(5);
    expect(Math.abs(boulder?.angleRadians ?? 0)).toBeGreaterThan(1);
  });

  test('a line braced against a wall stops it', () => {
    const bracedArchStroke = [
      { x: 5.6, y: 11.85 },
      { x: 5.6, y: 10.4 },
      { x: 8.25, y: 10.4 },
      { x: 8.25, y: 11.85 },
    ];
    const gameSimulation = startRun(levelDefinition, 1, bracedArchStroke);
    expect(runToEnd(gameSimulation).phase).toBe('won');
    expect(gameSimulation.boulderSnapshots()[0]?.x).toBeLessThan(5.6);
  });
});

describe('bomb', () => {
  const levelDefinition: LevelDefinition = {
    ...FLAT_LEVEL,
    petStarts: [{ x: 3, y: 11.4 }],
    bombs: [{ x: 4.5, y: 11.62, fuseSeconds: 1 }],
  };

  test('it explodes when the fuse ends, and the explosion is listed for 0.4 seconds', () => {
    const gameSimulation = startRun({ ...levelDefinition, petStarts: [] }, 1, []);
    runSteps(gameSimulation, 30);
    expect(gameSimulation.bombSnapshots()[0]?.secondsUntilExplosion).toBeCloseTo(0.5, 5);
    runSteps(gameSimulation, 29);
    expect(gameSimulation.bombSnapshots()).toHaveLength(1);
    expect(gameSimulation.explosionSnapshots()).toEqual([]);
    runSteps(gameSimulation, 1);
    expect(gameSimulation.bombSnapshots()).toEqual([]);
    expect(gameSimulation.explosionSnapshots()).toHaveLength(1);
    expect(gameSimulation.explosionSnapshots()[0]?.ageSeconds).toBe(0);
    expect(gameSimulation.explosionSnapshots()[0]?.x).toBeCloseTo(4.5, 1);
    runSteps(gameSimulation, 23);
    expect(gameSimulation.explosionSnapshots()[0]?.ageSeconds).toBeCloseTo(23 / 60, 5);
    runSteps(gameSimulation, 1);
    expect(gameSimulation.explosionSnapshots()).toEqual([]);
  });

  test('a pet in the open is hurt and thrown away from it', () => {
    const gameSimulation = startRun(levelDefinition, 1, []);
    const runResult = runToEnd(gameSimulation);
    expect(runResult.secondsToFirstHurt).toBeCloseTo(1, 5);
    expect(runResult.phase).toBe('lost');
    expect(hurtCauses(gameSimulation)).toEqual(['bomb']);
    expect(gameSimulation.petSnapshots()[0]?.x).toBeLessThan(2.5);
  });

  test('a pet beyond the blast radius is not hurt', () => {
    const farPetStart = { x: 4.5 - BOMB_BLAST_RADIUS_METERS - 0.1, y: 11.4 };
    expect(runToEnd(startRun({ ...levelDefinition, petStarts: [farPetStart] }, 1, [])).phase).toBe('won');
  });

  test('a pet behind a line is not hurt, and the line is shoved', () => {
    const shieldStroke = [
      { x: 3.8, y: 11.85 },
      { x: 3.8, y: 10 },
    ];
    const gameSimulation = startRun(
      { ...levelDefinition, bombs: [{ x: 4.5, y: 11.62, fuseSeconds: 0.2 }] },
      1,
      shieldStroke,
    );
    runSteps(gameSimulation, 12);
    expect(gameSimulation.explosionSnapshots()).toHaveLength(1);
    const lineTopXAtBlast = gameSimulation.drawnLineWorldPoints()[1]?.x ?? 0;
    runSteps(gameSimulation, 60);
    expect(hurtCauses(gameSimulation)).toEqual([null]);
    expect(Math.abs((gameSimulation.drawnLineWorldPoints()[1]?.x ?? 0) - lineTopXAtBlast)).toBeGreaterThan(0.2);
  });

  test('it throws a near box and leaves a far one', () => {
    const gameSimulation = startRun(
      {
        ...levelDefinition,
        petStarts: [],
        looseBoxes: [
          { centerX: 5.6, centerY: 11.7, width: 0.6, height: 0.6, angleRadians: 0 },
          { centerX: 1.5, centerY: 11.7, width: 0.6, height: 0.6, angleRadians: 0 },
        ],
      },
      1,
      [],
    );
    runSteps(gameSimulation, 180);
    const [nearBox, farBox] = gameSimulation.looseBoxSnapshots();
    expect(nearBox?.centerX).toBeGreaterThan(6);
    expect(farBox?.centerX).toBeCloseTo(1.5, 1);
  });

  test('it removes the bees in its radius and no others', () => {
    // The pet is far below, so at the blast the bees that left the near hive are still around the bomb on its shelf.
    const gameSimulation = startRun(
      {
        ...FLAT_LEVEL,
        petStarts: [{ x: 8, y: 11.4 }],
        terrainPolygons: [
          FLAT_GROUND,
          [
            { x: 0, y: 4 },
            { x: 3, y: 4 },
            { x: 3, y: 4.5 },
            { x: 0, y: 4.5 },
          ],
        ],
        bombs: [{ x: 1.5, y: 3.62, fuseSeconds: 0.1 }],
        beeHives: [
          // One bee per step from each hive.
          { x: 1.5, y: 2.5, beeCount: 24, releaseSeconds: 0 },
          { x: 7.5, y: 2.5, beeCount: 24, releaseSeconds: 0 },
        ],
      },
      1,
      [],
    );
    runSteps(gameSimulation, 5);
    expect(gameSimulation.beeSnapshots()).toHaveLength(10);
    runSteps(gameSimulation, 1);
    const explosion = gameSimulation.explosionSnapshots()[0];
    if (!explosion) throw new Error('The bomb did not explode');
    const beesAfterBlast = gameSimulation.beeSnapshots();
    expect(beesAfterBlast.length).toBeGreaterThanOrEqual(6);
    expect(beesAfterBlast.length).toBeLessThan(12);
    for (const bee of beesAfterBlast) {
      expect(Math.hypot(bee.x - explosion.x, bee.y - explosion.y)).toBeGreaterThanOrEqual(BOMB_BLAST_RADIUS_METERS);
    }
  });
});

describe('saw blade', () => {
  test('it travels to the far end and back once per period, spinning', () => {
    // The late hive only keeps the run from being won before the blade starts its second period.
    const gameSimulation = startRun(
      {
        ...EMPTY_LEVEL,
        sawBlades: [{ fromX: 2, fromY: 5, toX: 6, toY: 7, radius: 0.5, periodSeconds: 4 }],
        beeHives: [{ x: 8, y: 14, beeCount: 1, releaseSeconds: 9 }],
      },
      1,
      [],
    );
    let previousAngle = 0;
    for (const expectedPosition of [
      { x: 4, y: 6 },
      { x: 6, y: 7 },
      { x: 4, y: 6 },
      { x: 2, y: 5 },
      { x: 4, y: 6 },
    ]) {
      runSteps(gameSimulation, 60);
      const sawBlade = gameSimulation.sawBladeSnapshots()[0];
      expect(sawBlade?.x).toBeCloseTo(expectedPosition.x, 4);
      expect(sawBlade?.y).toBeCloseTo(expectedPosition.y, 4);
      expect(sawBlade?.angleRadians).toBeGreaterThan(previousAngle);
      previousAngle = sawBlade?.angleRadians ?? 0;
    }
  });

  test('it hurts a pet that it reaches', () => {
    const gameSimulation = startRun(
      {
        ...FLAT_LEVEL,
        petStarts: [{ x: 6, y: 11.4 }],
        sawBlades: [{ fromX: 2, fromY: 11.4, toX: 6, toY: 11.4, radius: 0.5, periodSeconds: 4 }],
      },
      1,
      [],
    );
    const runResult = runToEnd(gameSimulation);
    // It moves at 2 m/s and touches the pet after 4 - 0.6 - 0.5 meters.
    expect(runResult.secondsToFirstHurt).toBeCloseTo(2.9 / 2, 1);
    expect(runResult.phase).toBe('lost');
    expect(hurtCauses(gameSimulation)).toEqual(['sawBlade']);
  });

  test('it pushes a loose box', () => {
    const gameSimulation = startRun(
      {
        ...FLAT_LEVEL,
        looseBoxes: [{ centerX: 4, centerY: 11.5, width: 1, height: 1, angleRadians: 0 }],
        sawBlades: [{ fromX: 2, fromY: 11.4, toX: 6, toY: 11.4, radius: 0.5, periodSeconds: 8 }],
      },
      1,
      [],
    );
    runSteps(gameSimulation, 240);
    expect(gameSimulation.looseBoxSnapshots()[0]?.centerX).toBeGreaterThan(5);
  });
});

describe('bees that lift the drawn line', () => {
  const LEFT_BANK = [{ x: 0, y: 9 }, { x: 3.6, y: 9 }, { x: 3.6, y: 12 }, { x: 0, y: 12 }];
  const RIGHT_BANK = [{ x: 5.4, y: 9 }, { x: 9, y: 9 }, { x: 9, y: 12 }, { x: 5.4, y: 12 }];
  // The pet is in a pit between two flat banks, and the line lies on the banks between it and the hive.
  const pitLevel: LevelDefinition = {
    ...FLAT_LEVEL,
    petStarts: [{ x: 4.5, y: 11.4 }],
    terrainPolygons: [FLAT_GROUND, LEFT_BANK, RIGHT_BANK],
    beeHives: [{ x: 4.5, y: 3, beeCount: 6, releaseSeconds: 0 }],
    beesLiftDrawnLine: true,
  };
  const freeLine = [3, 3.5, 4, 4.5, 5, 5.5, 6].map((x) => ({ x, y: 8.88 }));
  const ONE_WAY_POINT_COUNT = freeLine.length - 1;
  // Back and forth over the same points: 0.5 meters a point, 20 meters of ink.
  const freeLineTracedUntilInkRunsOut = Array.from({ length: 41 }, (_, pointIndex) => {
    const pointInRoundTrip = pointIndex % (2 * ONE_WAY_POINT_COUNT);
    return { x: 3 + 0.5 * Math.min(pointInRoundTrip, 2 * ONE_WAY_POINT_COUNT - pointInRoundTrip), y: 8.88 };
  });

  function middleOfLine(gameSimulation: GameSimulation): WorldPoint {
    const points = gameSimulation.drawnLineWorldPoints();
    return {
      x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
      y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
    };
  }

  function highestMiddleOfLineY(gameSimulation: GameSimulation, stepCount: number): number {
    let highestY = Infinity;
    for (let stepIndex = 0; stepIndex < stepCount; stepIndex += 1) {
      gameSimulation.step(STEP_SECONDS);
      highestY = Math.min(highestY, middleOfLine(gameSimulation).y);
    }
    return highestY;
  }

  test('a free line is always carried up, and nearly always ends away from where it lay', () => {
    const randomSeeds = Array.from({ length: 20 }, (_, seedIndex) => seedIndex + 1);
    const endedAside = randomSeeds.filter((randomSeed) => {
      const gameSimulation = startRun(pitLevel, randomSeed, freeLine);
      expect(highestMiddleOfLineY(gameSimulation, 240), `seed ${randomSeed}`).toBeLessThan(8.88 - 3);
      runSteps(gameSimulation, 120);
      return Math.abs(middleOfLine(gameSimulation).x - 4.5) > 1;
    });
    // Not all of them: a thrown line can bounce off the side of the world, or be pushed back by the bees that hunt.
    expect(endedAside.length).toBeGreaterThanOrEqual(16);
  });

  test('a line traced until the ink runs out is carried up too', () => {
    const gameSimulation = startRun(pitLevel, 1, freeLineTracedUntilInkRunsOut);
    expect(gameSimulation.inkUsedMeters).toBeCloseTo(20, 5);
    expect(highestMiddleOfLineY(gameSimulation, 240)).toBeLessThan(8.88 - 3);
  });

  test('a line under a ceiling is held by it, and its bees let go and hunt again', () => {
    const ceilingBottomY = 9.5;
    const gameSimulation = startRun(
      {
        ...pitLevel,
        terrainPolygons: [
          FLAT_GROUND,
          [{ x: 0, y: 9 }, { x: 3.6, y: 9 }, { x: 3.6, y: ceilingBottomY }, { x: 0, y: ceilingBottomY }],
          [{ x: 5.4, y: 9 }, { x: 9, y: 9 }, { x: 9, y: ceilingBottomY }, { x: 5.4, y: ceilingBottomY }],
        ],
      },
      1,
      [2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5].map((x) => ({ x, y: 9.7 })),
    );
    // It first falls on the pet, whose top is at 10.8.
    runSteps(gameSimulation, 30);
    expect(middleOfLine(gameSimulation).y).toBeGreaterThan(10);
    const highestY = highestMiddleOfLineY(gameSimulation, 330);
    expect(highestY).toBeLessThan(9.75);
    expect(highestY).toBeGreaterThan(ceilingBottomY);
    expect(middleOfLine(gameSimulation).y).toBeGreaterThan(10);

    const fastestSpeeds = gameSimulation.beeSnapshots().map(() => 0);
    for (let stepIndex = 0; stepIndex < 60; stepIndex += 1) {
      gameSimulation.step(STEP_SECONDS);
      gameSimulation.beeSnapshots().forEach(({ velocityX, velocityY }, beeIndex) => {
        fastestSpeeds[beeIndex] = Math.max(fastestSpeeds[beeIndex] ?? 0, Math.hypot(velocityX, velocityY));
      });
    }
    expect(fastestSpeeds).toHaveLength(6);
    // The slowest flight of a hunting bee is 1.25 m/s.
    for (const fastestSpeed of fastestSpeeds) expect(fastestSpeed).toBeGreaterThan(1.2);
  });

  test('without the flag of the level the same free line stays where it lies', () => {
    const gameSimulation = startRun({ ...pitLevel, beesLiftDrawnLine: undefined }, 1, freeLine);
    expect(highestMiddleOfLineY(gameSimulation, 240)).toBeGreaterThan(8.88 - 0.5);
  });

  test('the calm before an early win is counted from the end of the lift', () => {
    // The pit is closed by terrain, so no bee reaches the pet and only the line and the bees move.
    const pitCover = [{ x: 3.6, y: 9 }, { x: 5.4, y: 9 }, { x: 5.4, y: 9.5 }, { x: 3.6, y: 9.5 }];
    const gameSimulation = startRun(
      { ...pitLevel, terrainPolygons: [...pitLevel.terrainPolygons, pitCover] },
      1,
      freeLine,
    );
    let lastStepBeforeThrow = 0;
    for (let stepIndex = 0; stepIndex < 240; stepIndex += 1) {
      const { y: previousY } = middleOfLine(gameSimulation);
      gameSimulation.step(STEP_SECONDS);
      if (middleOfLine(gameSimulation).y < previousY - 0.03) lastStepBeforeThrow = stepIndex;
    }
    expect(lastStepBeforeThrow).toBeGreaterThan(60);
    const runResult = runToEnd(gameSimulation);
    expect(runResult.phase).toBe('won');
    expect(240 * STEP_SECONDS + runResult.secondsToEnd).toBeGreaterThan(
      lastStepBeforeThrow * STEP_SECONDS + EARLY_WIN_CALM_SECONDS - 0.5,
    );
  });
});

describe('bees that fly through openings', () => {
  // Several runs of a whole level each.
  const LONGEST_TEST_MILLISECONDS = 180_000;
  const [level46, , level48, level49, level50] = LEVELS_46_TO_50;
  const withOpeningBees = (levelDefinition: LevelDefinition): LevelDefinition => ({
    ...levelDefinition,
    beesFlyThroughOpenings: true,
  });
  // The solution of level 50: it lies on both banks, and the bees that lift one side of it open the other.
  const lineThatIsLiftedOpen = pointsThrough([{ x: 0.6, y: 4.45 }, { x: 2, y: 4.95 }, { x: 2.75, y: 5.5 }, { x: 3.65, y: 7.6 }, { x: 5.9, y: 7.6 }, { x: 7.4, y: 5.5 }, { x: 8.5, y: 4.9 }]);

  test(
    'a line that is lifted open on one side holds against bees that aim straight and is entered by these',
    () => {
      if (!level50) throw new Error('level 50 is missing');
      expect(strokeWinRate(level50, lineThatIsLiftedOpen, 20, 0)).toBeGreaterThanOrEqual(0.9);
      expect(strokeWinRate(withOpeningBees(level50), lineThatIsLiftedOpen, 20, 0)).toBeLessThanOrEqual(0.25);
    },
    LONGEST_TEST_MILLISECONDS,
  );

  test(
    'a line traced until the ink of the longest level runs out is entered the same way',
    () => {
      if (!level50) throw new Error('level 50 is missing');
      // 41 meters is the largest ink limit of the game; the traced line has five times the shapes of the single one.
      const levelWithMostInk = withOpeningBees({ ...level50, inkLimitMeters: 41 });
      expect(strokeWinRate(levelWithMostInk, tracedUntilInkRunsOut(lineThatIsLiftedOpen), 10, 0)).toBeLessThanOrEqual(0.2);
    },
    LONGEST_TEST_MILLISECONDS,
  );

  test(
    'a line that stays shut while it is lifted holds against these bees as against bees that aim straight',
    () => {
      // The solutions of levels 46, 48 and 49.
      const shutLines = [
        { levelDefinition: level46, stroke: pointsThrough([{ x: 3.33, y: 7 }, { x: 8.45, y: 7 }]) },
        { levelDefinition: level48, stroke: pointsThrough([{ x: 1.3, y: 6.9 }, { x: 1.4, y: 7.65 }, { x: 7.05, y: 7.65 }]) },
        { levelDefinition: level49, stroke: pointsThrough([{ x: 2.6, y: 7 }, { x: 4.6, y: 7 }, { x: 5.8, y: 8 }, { x: 8.3, y: 8 }]) },
      ];
      for (const { levelDefinition, stroke } of shutLines) {
        if (!levelDefinition) throw new Error('a level of 46 to 50 is missing');
        const winRateAgainstStraightBees = strokeWinRate(levelDefinition, stroke, 10, 0);
        expect(winRateAgainstStraightBees).toBeGreaterThanOrEqual(0.9);
        expect(strokeWinRate(withOpeningBees(levelDefinition), stroke, 10, 0)).toBeGreaterThanOrEqual(
          winRateAgainstStraightBees,
        );
      }
    },
    LONGEST_TEST_MILLISECONDS,
  );
});

test('a hive releases its bees one after the other within 0.4 seconds of its release time', () => {
  const gameSimulation = startRun(
    {
      ...FLAT_LEVEL,
      petStarts: [{ x: 4.5, y: 11.4 }],
      beeHives: [{ x: 4.5, y: 2, beeCount: 4, releaseSeconds: 2 }],
    },
    1,
    [],
  );
  runSteps(gameSimulation, 120);
  expect(gameSimulation.beeSnapshots()).toEqual([]);
  runSteps(gameSimulation, 1);
  expect(gameSimulation.beeSnapshots()).toHaveLength(1);
  runSteps(gameSimulation, 11);
  expect(gameSimulation.beeSnapshots()).toHaveLength(2);
  runSteps(gameSimulation, 12);
  expect(gameSimulation.beeSnapshots()).toHaveLength(4);
});
