import { describe, expect, test } from 'vitest';
import { GameSimulation, SURVIVE_SECONDS, type GamePhase } from './game-simulation';
import { LEVEL_DEFINITIONS, type LevelDefinition, type WorldPoint } from './level-definitions';
import { starsForInkUsed } from './star-rating';

type LevelStrokes = { solutionStroke: WorldPoint[]; uselessStroke: WorldPoint[] };

// Same order as LEVEL_DEFINITIONS.
const LEVEL_STROKES: LevelStrokes[] = [
  {
    solutionStroke: [
      { x: 3.6, y: 12.4 },
      { x: 3.6, y: 11.5 },
      { x: 3.9, y: 11.1 },
      { x: 4.5, y: 11 },
      { x: 5.1, y: 11.1 },
      { x: 5.4, y: 11.5 },
      { x: 5.4, y: 12.4 },
    ],
    uselessStroke: [
      { x: 0.5, y: 12.3 },
      { x: 1.2, y: 12.3 },
    ],
  },
  {
    solutionStroke: [
      { x: 2.7, y: 12.9 },
      { x: 2.7, y: 12 },
      { x: 3, y: 11.6 },
      { x: 3.6, y: 11.5 },
      { x: 4.2, y: 11.6 },
      { x: 4.5, y: 12 },
      { x: 4.5, y: 12.9 },
    ],
    uselessStroke: [
      { x: 7.6, y: 12.8 },
      { x: 8.3, y: 12.8 },
    ],
  },
  {
    solutionStroke: [
      { x: 3.75, y: 9.8 },
      { x: 3.75, y: 7.4 },
      { x: 5.25, y: 7.4 },
      { x: 5.25, y: 9.8 },
    ],
    uselessStroke: [
      { x: 7.6, y: 13.8 },
      { x: 8.3, y: 13.8 },
    ],
  },
  {
    solutionStroke: [
      { x: 2.9, y: 8.9 },
      { x: 6.1, y: 8.9 },
    ],
    uselessStroke: [
      { x: 0.4, y: 13.8 },
      { x: 1.1, y: 13.8 },
    ],
  },
  {
    solutionStroke: [
      { x: 4.35, y: 9.9 },
      { x: 4.75, y: 12.9 },
    ],
    uselessStroke: [
      { x: 7.8, y: 12.8 },
      { x: 8.5, y: 12.8 },
    ],
  },
  {
    solutionStroke: [
      { x: 3.535, y: 11.963 },
      { x: 3.714, y: 11.081 },
      { x: 4.088, y: 10.749 },
      { x: 4.696, y: 10.77 },
      { x: 5.264, y: 10.987 },
      { x: 5.478, y: 11.439 },
      { x: 5.3, y: 12.321 },
    ],
    uselessStroke: [
      { x: 8.1, y: 12.8 },
      { x: 8.8, y: 12.8 },
    ],
  },
];

const RANDOM_SEEDS = [1, 2, 3, 4, 5];

function startRun(levelDefinition: LevelDefinition, randomSeed: number, stroke: WorldPoint[]): GameSimulation {
  const gameSimulation = new GameSimulation(levelDefinition, randomSeed);
  for (const point of stroke) {
    expect(gameSimulation.tryAddDrawnPoint(point), `point ${point.x},${point.y} is accepted`).toBe(true);
  }
  gameSimulation.finishDrawing();
  expect(gameSimulation.phase).toBe('running');
  return gameSimulation;
}

function runToEnd(gameSimulation: GameSimulation): GamePhase {
  const mostSteps = (SURVIVE_SECONDS + 1) * 60;
  for (let stepIndex = 0; stepIndex < mostSteps && gameSimulation.phase === 'running'; stepIndex += 1) {
    gameSimulation.step(1 / 60);
  }
  return gameSimulation.phase;
}

function levelAt(levelIndex: number): LevelDefinition {
  const levelDefinition = LEVEL_DEFINITIONS[levelIndex];
  if (!levelDefinition) throw new Error(`No level at index ${levelIndex}`);
  return levelDefinition;
}

test('every level has strokes to test it with', () => {
  expect(LEVEL_DEFINITIONS).toHaveLength(6);
  expect(LEVEL_STROKES).toHaveLength(LEVEL_DEFINITIONS.length);
});

describe.each(LEVEL_STROKES.map((levelStrokes, levelIndex) => ({ levelNumber: levelIndex + 1, ...levelStrokes })))(
  'level $levelNumber',
  ({ levelNumber, solutionStroke, uselessStroke }) => {
    const levelDefinition = levelAt(levelNumber - 1);

    test.each(RANDOM_SEEDS)('the solution stroke wins with seed %i', (randomSeed) => {
      const gameSimulation = startRun(levelDefinition, randomSeed, solutionStroke);
      expect(runToEnd(gameSimulation)).toBe('won');
      expect(gameSimulation.secondsRemaining).toBe(0);
    });

    test.each(RANDOM_SEEDS)('the useless stroke loses with seed %i', (randomSeed) => {
      expect(runToEnd(startRun(levelDefinition, randomSeed, uselessStroke))).toBe('lost');
    });

    test('nothing moves before a stroke is drawn', () => {
      const gameSimulation = new GameSimulation(levelDefinition, 1);
      for (let stepIndex = 0; stepIndex < 60; stepIndex += 1) gameSimulation.step(1 / 60);
      expect(gameSimulation.phase).toBe('drawing');
      expect(gameSimulation.secondsRemaining).toBe(SURVIVE_SECONDS);
      expect(gameSimulation.beeSnapshots()).toEqual([]);
      expect(gameSimulation.petSnapshot()).toEqual({ ...levelDefinition.petStart, angleRadians: 0 });
    });

    test('the pet stays where it started until a bee arrives', () => {
      const gameSimulation = startRun(levelDefinition, 1, uselessStroke);
      for (let stepIndex = 0; stepIndex < 18; stepIndex += 1) {
        gameSimulation.step(1 / 60);
        const { x, y } = gameSimulation.petSnapshot();
        expect(Math.hypot(x - levelDefinition.petStart.x, y - levelDefinition.petStart.y)).toBeLessThan(0.05);
      }
      expect(gameSimulation.phase).toBe('running');
    });

    test('the solution stroke earns 3 stars', () => {
      const { inkUsedMeters } = startRun(levelDefinition, 1, solutionStroke);
      expect(starsForInkUsed(levelDefinition, inkUsedMeters)).toBe(3);
    });
  },
);

describe('drawing', () => {
  const levelDefinition = levelAt(0);

  test('a point inside a terrain box is rejected', () => {
    const gameSimulation = new GameSimulation(levelDefinition, 1);
    expect(gameSimulation.tryAddDrawnPoint({ x: 2, y: 13 })).toBe(false);
    expect(gameSimulation.drawnLineWorldPoints()).toEqual([]);
  });

  test('a segment that crosses the pet is rejected', () => {
    const gameSimulation = new GameSimulation(levelDefinition, 1);
    expect(gameSimulation.tryAddDrawnPoint({ x: 3, y: 12 })).toBe(true);
    expect(gameSimulation.tryAddDrawnPoint({ x: 6, y: 12 })).toBe(false);
    expect(gameSimulation.drawnLineWorldPoints()).toEqual([{ x: 3, y: 12 }]);
    expect(gameSimulation.inkUsedMeters).toBe(0);
  });

  test('a point too close to the previous one is rejected', () => {
    const gameSimulation = new GameSimulation(levelDefinition, 1);
    expect(gameSimulation.tryAddDrawnPoint({ x: 2, y: 8 })).toBe(true);
    expect(gameSimulation.tryAddDrawnPoint({ x: 2.1, y: 8 })).toBe(false);
    expect(gameSimulation.tryAddDrawnPoint({ x: 2.2, y: 8 })).toBe(true);
  });

  test('a point beyond the ink limit is rejected and a nearer one is still accepted', () => {
    const gameSimulation = new GameSimulation({ ...levelDefinition, inkLimitMeters: 3 }, 1);
    expect(gameSimulation.tryAddDrawnPoint({ x: 1, y: 8 })).toBe(true);
    expect(gameSimulation.tryAddDrawnPoint({ x: 3, y: 8 })).toBe(true);
    expect(gameSimulation.tryAddDrawnPoint({ x: 4.5, y: 8 })).toBe(false);
    expect(gameSimulation.inkUsedMeters).toBeCloseTo(2);
    expect(gameSimulation.tryAddDrawnPoint({ x: 3.9, y: 8 })).toBe(true);
  });

  test('finishing with a single point clears the stroke and keeps drawing', () => {
    const gameSimulation = new GameSimulation(levelDefinition, 1);
    expect(gameSimulation.tryAddDrawnPoint({ x: 2, y: 8 })).toBe(true);
    gameSimulation.finishDrawing();
    expect(gameSimulation.phase).toBe('drawing');
    expect(gameSimulation.drawnLineWorldPoints()).toEqual([]);
  });
});
