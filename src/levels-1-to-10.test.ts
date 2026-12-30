import { expect, test } from 'vitest';
import { levelAcceptanceReport } from './level-acceptance';
import type { WorldPoint } from './level-definitions';
import { LEVELS_1_TO_10 } from './levels-1-to-10';

type LevelSolution = { solutionStroke: WorldPoint[]; isTutorial: boolean };

const LONGEST_REPORT_MILLISECONDS = 60_000;

// Same order as LEVELS_1_TO_10.
const LEVEL_SOLUTIONS: LevelSolution[] = [
  {
    solutionStroke: [
      { x: 3.2, y: 11.8 },
      { x: 3.2, y: 10.9 },
      { x: 3.6, y: 10.4 },
      { x: 4.2, y: 10.25 },
      { x: 4.8, y: 10.4 },
      { x: 5.2, y: 10.9 },
      { x: 5.2, y: 11.8 },
    ],
    isTutorial: true,
  },
  {
    solutionStroke: [
      { x: 1.9, y: 9.45 },
      { x: 2.6, y: 9.6 },
      { x: 3.2, y: 10.1 },
      { x: 3.8, y: 10.7 },
      { x: 4.4, y: 11.4 },
    ],
    isTutorial: true,
  },
  {
    solutionStroke: [
      { x: 2.7, y: 8.15 },
      { x: 3.6, y: 8.5 },
      { x: 4.5, y: 8.75 },
      { x: 6.2, y: 8.85 },
      { x: 7, y: 8.9 },
    ],
    isTutorial: false,
  },
  {
    solutionStroke: [
      { x: 2.3, y: 9 },
      { x: 2.3, y: 8.3 },
      { x: 2.3, y: 7.55 },
      { x: 3.1, y: 7.95 },
      { x: 3.9, y: 8.35 },
      { x: 4.7, y: 8.75 },
      { x: 5.5, y: 9.15 },
      { x: 5.8, y: 9.3 },
    ],
    isTutorial: false,
  },
  {
    solutionStroke: [
      { x: 3.2, y: 10 },
      { x: 3.2, y: 9.3 },
      { x: 3.2, y: 8.6 },
      { x: 3.2, y: 7.9 },
      { x: 3.2, y: 7.3 },
    ],
    isTutorial: false,
  },
  {
    solutionStroke: [
      { x: 3.1, y: 9.55 },
      { x: 3.1, y: 9.1 },
      { x: 3.1, y: 8.3 },
      { x: 3.15, y: 7.5 },
      { x: 3.7, y: 6.95 },
      { x: 4.4, y: 6.85 },
      { x: 5.1, y: 6.95 },
      { x: 5.65, y: 7.5 },
      { x: 5.7, y: 8.3 },
      { x: 5.7, y: 9.1 },
      { x: 5.7, y: 9.55 },
    ],
    isTutorial: false,
  },
  {
    solutionStroke: [
      { x: 2.6, y: 8.4 },
      { x: 3.3, y: 8.7 },
      { x: 4, y: 8.8 },
      { x: 4.7, y: 8.8 },
      { x: 5.5, y: 9.05 },
    ],
    isTutorial: false,
  },
  {
    solutionStroke: [
      { x: 4.4, y: 9.35 },
      { x: 5.1, y: 9.2 },
      { x: 5.8, y: 8.9 },
      { x: 6.4, y: 8.65 },
      { x: 7.2, y: 8.7 },
    ],
    isTutorial: false,
  },
  {
    solutionStroke: [
      { x: 5.9, y: 8.8 },
      { x: 6.3, y: 8.8 },
      { x: 6.8, y: 8.85 },
      { x: 6.8, y: 9.6 },
      { x: 6.8, y: 10.35 },
      { x: 6.8, y: 11.1 },
      { x: 6.8, y: 11.5 },
    ],
    isTutorial: false,
  },
  {
    solutionStroke: [
      { x: 3.05, y: 10.15 },
      { x: 3.05, y: 9.25 },
      { x: 3.05, y: 8.35 },
      { x: 3.05, y: 7.4 },
      { x: 3.05, y: 6.5 },
    ],
    isTutorial: false,
  },
];

test('every level has a solution to test it with', () => {
  expect(LEVEL_SOLUTIONS).toHaveLength(LEVELS_1_TO_10.length);
});

test.each(LEVELS_1_TO_10.map((levelDefinition, levelIndex) => ({ levelDefinition, levelIndex, levelNumber: levelIndex + 1 })))(
  'level $levelNumber is won by its solution and not by a naive stroke',
  ({ levelDefinition, levelIndex }) => {
    const levelSolution = LEVEL_SOLUTIONS[levelIndex];
    if (!levelSolution) throw new Error(`No solution at index ${levelIndex}`);
    const report = levelAcceptanceReport(levelDefinition, levelSolution.solutionStroke);
    expect(report.solutionAllPointsAccepted).toBe(true);
    expect(report.solutionWinRate).toBeGreaterThanOrEqual(0.85);
    expect(report.solutionStars).toBe(3);
    if (levelSolution.isTutorial) return;
    for (const { name, winRate } of report.naiveWinRates) expect(winRate, name).toBeLessThanOrEqual(0.15);
  },
  LONGEST_REPORT_MILLISECONDS,
);
