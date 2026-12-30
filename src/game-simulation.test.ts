import { describe, expect, test } from 'vitest';
import { GameSimulation, INK_LIMIT_METERS, SURVIVE_SECONDS, type GamePhase } from './game-simulation';
import { LEVEL_DEFINITIONS, type LevelDefinition, type WorldPoint } from './level-definitions';
import { starsForInkUsed } from './star-rating';

type LevelSolution = { solutionStroke: WorldPoint[] };

// Same order as LEVEL_DEFINITIONS.
const LEVEL_SOLUTIONS: LevelSolution[] = [
  {
    solutionStroke: [
      { x: 3.2, y: 12.65 },
      { x: 3.2, y: 11.7 },
      { x: 3.6, y: 11.2 },
      { x: 4.2, y: 11.05 },
      { x: 4.8, y: 11.2 },
      { x: 5.2, y: 11.7 },
      { x: 5.2, y: 12.65 },
    ],
  },
  {
    solutionStroke: [
      { x: 3.6, y: 12.05 },
      { x: 7, y: 8.6 },
    ],
  },
  {
    solutionStroke: [
      { x: 3, y: 10.4 },
      { x: 3, y: 6.9 },
      { x: 4.6, y: 6.9 },
      { x: 4.6, y: 10.4 },
    ],
  },
  {
    solutionStroke: [
      { x: 4.85, y: 8.6 },
      { x: 4.7, y: 11.65 },
    ],
  },
  {
    solutionStroke: [
      { x: 7.8, y: 9.03 },
      { x: 4.15, y: 8.4 },
      { x: 4.15, y: 11.85 },
    ],
  },
  {
    solutionStroke: [
      { x: 0.6, y: 7.3 },
      { x: 0.6, y: 6.6 },
      { x: 3.3, y: 6.8 },
      { x: 4.4, y: 7.5 },
      { x: 4.45, y: 9.8 },
    ],
  },
  {
    solutionStroke: [
      { x: 3.6, y: 9.25 },
      { x: 3.5, y: 8 },
      { x: 2.9, y: 6.9 },
      { x: 1.6, y: 6.4 },
      { x: 0.15, y: 6.5 },
      { x: 0.15, y: 7.45 },
    ],
  },
  {
    solutionStroke: [
      { x: 0.2, y: 9.47 },
      { x: 4.6, y: 9.47 },
    ],
  },
  {
    solutionStroke: [
      { x: 1.4, y: 10.05 },
      { x: 1.4, y: 8.6 },
      { x: 2.5, y: 8.3 },
      { x: 5, y: 8.4 },
      { x: 7, y: 9.2 },
      { x: 8.3, y: 9.9 },
      { x: 8.3, y: 11.87 },
    ],
  },
  {
    solutionStroke: [
      { x: 0.25, y: 9.1 },
      { x: 0.25, y: 7.6 },
      { x: 4.1, y: 7.6 },
      { x: 4.9, y: 7.9 },
      { x: 4.92, y: 9.1 },
    ],
  },
  {
    solutionStroke: [
      { x: 0.9, y: 7.45 },
      { x: 1.2, y: 6.6 },
      { x: 2.3, y: 6.3 },
      { x: 3.3, y: 6.9 },
      { x: 3.7, y: 9.4 },
      { x: 7, y: 11.75 },
      { x: 8.85, y: 11.75 },
    ],
  },
  {
    solutionStroke: [
      { x: 0.15, y: 8.3 },
      { x: 0.15, y: 7.2 },
      { x: 1.5, y: 6.9 },
      { x: 2.7, y: 7.6 },
      { x: 2.9, y: 10 },
      { x: 3.4, y: 8.6 },
      { x: 5, y: 8.3 },
      { x: 6.2, y: 8.5 },
      { x: 7, y: 8.9 },
      { x: 7, y: 10.25 },
    ],
  },
];

const RANDOM_SEEDS = [1, 2, 3, 4, 5];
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
  beeHives: [],
};

function levelAt(levelIndex: number): LevelDefinition {
  const levelDefinition = LEVEL_DEFINITIONS[levelIndex];
  if (!levelDefinition) throw new Error(`No level at index ${levelIndex}`);
  return levelDefinition;
}

function startRun(levelDefinition: LevelDefinition, randomSeed: number, stroke: WorldPoint[]): GameSimulation {
  const gameSimulation = new GameSimulation(levelDefinition, randomSeed);
  for (const point of stroke) {
    expect(gameSimulation.tryAddDrawnPoint(point), `point ${point.x},${point.y} is accepted`).toBe(true);
  }
  gameSimulation.finishDrawing();
  expect(gameSimulation.phase).toBe('running');
  return gameSimulation;
}

type RunResult = { phase: GamePhase; secondsToFirstHurt: number | null; secondsToEnd: number };

function runToEnd(gameSimulation: GameSimulation): RunResult {
  const mostSteps = (SURVIVE_SECONDS + 1) * 60;
  let firstHurtStep: number | null = null;
  let stepCount = 0;
  while (stepCount < mostSteps && gameSimulation.phase === 'running') {
    gameSimulation.step(STEP_SECONDS);
    stepCount += 1;
    if (firstHurtStep === null && gameSimulation.petSnapshots().some((pet) => pet.isHurt)) firstHurtStep = stepCount;
  }
  return {
    phase: gameSimulation.phase,
    secondsToFirstHurt: firstHurtStep === null ? null : firstHurtStep * STEP_SECONDS,
    secondsToEnd: stepCount * STEP_SECONDS,
  };
}

test('every level has a solution to test it with', () => {
  expect(LEVEL_DEFINITIONS).toHaveLength(12);
  expect(LEVEL_SOLUTIONS).toHaveLength(LEVEL_DEFINITIONS.length);
});

describe.each(LEVEL_SOLUTIONS.map(({ solutionStroke }, levelIndex) => ({ levelNumber: levelIndex + 1, solutionStroke })))(
  'level $levelNumber',
  ({ levelNumber, solutionStroke }) => {
    const levelDefinition = levelAt(levelNumber - 1);

    test.each(RANDOM_SEEDS)('the solution stroke wins with at least 2 stars, seed %i', (randomSeed) => {
      const gameSimulation = startRun(levelDefinition, randomSeed, solutionStroke);
      expect(runToEnd(gameSimulation).phase).toBe('won');
      expect(gameSimulation.secondsRemaining).toBe(0);
      expect(starsForInkUsed(gameSimulation.inkUsedMeters)).toBeGreaterThanOrEqual(2);
    });

    test.each(RANDOM_SEEDS)('releasing the bees with no stroke loses, seed %i', (randomSeed) => {
      expect(runToEnd(startRun(levelDefinition, randomSeed, [])).phase).toBe('lost');
    });

    test('nothing moves while drawing', () => {
      const gameSimulation = new GameSimulation(levelDefinition, 1);
      for (let stepIndex = 0; stepIndex < 60; stepIndex += 1) gameSimulation.step(STEP_SECONDS);
      expect(gameSimulation.phase).toBe('drawing');
      expect(gameSimulation.secondsRemaining).toBe(SURVIVE_SECONDS);
      expect(gameSimulation.beeSnapshots()).toEqual([]);
      expect(gameSimulation.petSnapshots()).toEqual(
        levelDefinition.petStarts.map((petStart) => ({ ...petStart, angleRadians: 0, isHurt: false })),
      );
      expect(gameSimulation.looseBoxSnapshots()).toEqual(levelDefinition.looseBoxes);
    });
  },
);

describe('drawing', () => {
  const levelDefinition: LevelDefinition = {
    ...EMPTY_LEVEL,
    petStarts: [{ x: 4.5, y: 11.4 }],
    terrainPolygons: [FLAT_GROUND],
    spikeStrips: [{ centerX: 1, centerY: 11.75, width: 1, height: 0.5, angleRadians: 0 }],
    looseBoxes: [{ centerX: 7.5, centerY: 11.5, width: 1, height: 1, angleRadians: 0 }],
    beeHives: [{ x: 4.5, y: 3, beeCount: 1 }],
  };

  test.each([
    { obstacle: 'terrain', point: { x: 3, y: 13 } },
    { obstacle: 'a spike strip', point: { x: 1, y: 11.75 } },
    { obstacle: 'a loose box', point: { x: 7.5, y: 11.5 } },
    { obstacle: 'a pet', point: { x: 4.5, y: 11 } },
    { obstacle: 'a hive', point: { x: 4.7, y: 3 } },
    { obstacle: 'the space left of the world', point: { x: -0.1, y: 8 } },
    { obstacle: 'the space below the world', point: { x: 3, y: 16.1 } },
  ])('a point inside $obstacle is rejected', ({ point }) => {
    const gameSimulation = new GameSimulation(levelDefinition, 1);
    expect(gameSimulation.tryAddDrawnPoint(point)).toBe(false);
    expect(gameSimulation.drawnLineWorldPoints()).toEqual([]);
  });

  test.each([
    { obstacle: 'the pet', from: { x: 3, y: 11.4 }, to: { x: 6, y: 11.4 } },
    { obstacle: 'the loose box', from: { x: 6.5, y: 11.5 }, to: { x: 8.5, y: 11.5 } },
    { obstacle: 'the hive', from: { x: 3, y: 3 }, to: { x: 6, y: 3 } },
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

  test('a point beyond the ink limit is rejected and a nearer one is still accepted', () => {
    const gameSimulation = new GameSimulation(levelDefinition, 1);
    expect(gameSimulation.tryAddDrawnPoint({ x: 0.5, y: 7 })).toBe(true);
    // Five lengths of 8 m, then 5 m are left.
    for (const x of [8.5, 0.5, 8.5, 0.5, 8.5]) expect(gameSimulation.tryAddDrawnPoint({ x, y: 7 })).toBe(true);
    expect(gameSimulation.tryAddDrawnPoint({ x: 3, y: 7 })).toBe(false);
    expect(gameSimulation.inkUsedMeters).toBeCloseTo(40);
    expect(gameSimulation.tryAddDrawnPoint({ x: 4, y: 7 })).toBe(true);
    expect(gameSimulation.inkUsedMeters).toBeLessThanOrEqual(INK_LIMIT_METERS);
  });

  test.each([{ stroke: [] }, { stroke: [{ x: 2, y: 8 }] }])(
    'finishing with $stroke.length points releases the bees without a line',
    ({ stroke }) => {
      const gameSimulation = startRun(levelDefinition, 1, stroke);
      expect(gameSimulation.drawnLineWorldPoints()).toEqual([]);
      gameSimulation.step(STEP_SECONDS);
      expect(gameSimulation.beeSnapshots()).toHaveLength(1);
      expect(gameSimulation.tryAddDrawnPoint({ x: 2, y: 8 })).toBe(false);
    },
  );
});

describe('hurt and loss', () => {
  const spikesUnderPet = { centerX: 2, centerY: 11.75, width: 1.5, height: 0.5, angleRadians: 0 };

  test('a pet on a spike strip is hurt, and the level is lost 2.5 seconds later', () => {
    const levelDefinition = {
      ...EMPTY_LEVEL,
      petStarts: [{ x: 2, y: 10.9 }],
      terrainPolygons: [FLAT_GROUND],
      spikeStrips: [spikesUnderPet],
    };
    const runResult = runToEnd(startRun(levelDefinition, 1, []));
    expect(runResult.phase).toBe('lost');
    expect(runResult.secondsToFirstHurt).not.toBeNull();
    expect(runResult.secondsToEnd - (runResult.secondsToFirstHurt ?? 0)).toBeCloseTo(2.5, 1);
  });

  test('a pet hurt less than 2.5 seconds before the timer ends still wins', () => {
    // A slope so gentle that the pet needs more than 4.5 seconds to roll down to the spikes.
    const levelDefinition = {
      ...EMPTY_LEVEL,
      petStarts: [{ x: 1.089, y: 10.557 }],
      terrainPolygons: [
        [
          { x: 0, y: 11 },
          { x: 9, y: 12.35 },
          { x: 9, y: 17 },
          { x: 0, y: 17 },
        ],
      ],
      spikeStrips: [{ centerX: 8.2, centerY: 11.8, width: 1, height: 1, angleRadians: 0 }],
    };
    const gameSimulation = startRun(levelDefinition, 1, []);
    const runResult = runToEnd(gameSimulation);
    expect(runResult.secondsToFirstHurt).toBeGreaterThan(SURVIVE_SECONDS - 2.5);
    expect(gameSimulation.petSnapshots().map((pet) => pet.isHurt)).toEqual([true]);
    expect(runResult.phase).toBe('won');
  });

  test('a pet that falls below the world is lost at once, without being hurt', () => {
    const gameSimulation = startRun({ ...EMPTY_LEVEL, petStarts: [{ x: 4.5, y: 15.5 }] }, 1, []);
    const runResult = runToEnd(gameSimulation);
    expect(runResult.phase).toBe('lost');
    expect(runResult.secondsToFirstHurt).toBeNull();
    // 1.5 meters of free fall at 4 m/s².
    expect(runResult.secondsToEnd).toBeCloseTo(Math.sqrt((2 * 1.5) / 4), 1);
  });

  test.each([
    { hurtPetIndex: 0, petStarts: [{ x: 2, y: 10.9 }, { x: 6, y: 11.4 }] },
    { hurtPetIndex: 1, petStarts: [{ x: 6, y: 11.4 }, { x: 2, y: 10.9 }] },
  ])('with two pets, hurting only pet $hurtPetIndex loses', ({ hurtPetIndex, petStarts }) => {
    const gameSimulation = startRun(
      { ...EMPTY_LEVEL, petStarts, terrainPolygons: [FLAT_GROUND], spikeStrips: [spikesUnderPet] },
      1,
      [],
    );
    expect(runToEnd(gameSimulation).phase).toBe('lost');
    expect(gameSimulation.petSnapshots().map((pet) => pet.isHurt)).toEqual([hurtPetIndex === 0, hurtPetIndex === 1]);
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
