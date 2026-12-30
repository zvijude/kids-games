import { expect, test } from 'vitest';
import { levelAcceptanceReport } from './level-acceptance';
import type { WorldPoint } from './level-definitions';
import { LEVELS_11_TO_20 } from './levels-11-to-20';

type LevelSolution = { solutionStroke: WorldPoint[]; isTutorial: boolean };

const LONGEST_REPORT_MILLISECONDS = 60_000;

// Same order as LEVELS_11_TO_20.
const LEVEL_SOLUTIONS: LevelSolution[] = [
  // 11: a closed block inside the tunnel, on the plank.
  {
    solutionStroke: [
      { x: 1.7, y: 9.3 }, { x: 1.7, y: 8.78 }, { x: 1.7, y: 8.27 }, { x: 1.7, y: 7.75 },
      { x: 2.3, y: 7.75 }, { x: 2.9, y: 7.75 },
      { x: 2.9, y: 8.27 }, { x: 2.9, y: 8.78 }, { x: 2.9, y: 9.3 },
      { x: 2.4, y: 9.3 }, { x: 1.9, y: 9.3 },
    ],
    isTutorial: false,
  },
  // 12: a ramp from the right ledge down to the seat on the middle block.
  {
    solutionStroke: [
      { x: 7.8, y: 4.9 }, { x: 7.41, y: 5.18 }, { x: 7.03, y: 5.45 }, { x: 6.64, y: 5.72 }, { x: 6.25, y: 6 },
      { x: 5.86, y: 6.28 }, { x: 5.47, y: 6.55 }, { x: 5.09, y: 6.82 }, { x: 4.7, y: 7.1 },
    ],
    isTutorial: false,
  },
  // 13: a gate from the kerb to the hanging rock.
  {
    solutionStroke: [
      { x: 3.05, y: 8.25 }, { x: 3.27, y: 7.86 }, { x: 3.5, y: 7.47 }, { x: 3.73, y: 7.09 }, { x: 3.95, y: 6.7 },
    ],
    isTutorial: false,
  },
  // 14: a bridge over the dip.
  {
    solutionStroke: [
      { x: 3.7, y: 10.4 }, { x: 4.19, y: 10.43 }, { x: 4.68, y: 10.46 }, { x: 5.16, y: 10.49 }, { x: 5.65, y: 10.52 },
    ],
    isTutorial: false,
  },
  // 15: a C from above the ledge, around its right end, to below it.
  {
    solutionStroke: [
      { x: 3.3, y: 7.6 }, { x: 3.3, y: 7 }, { x: 3.3, y: 6.4 },
      { x: 3.8, y: 6.4 }, { x: 4.3, y: 6.4 }, { x: 4.8, y: 6.4 }, { x: 5.3, y: 6.4 }, { x: 5.8, y: 6.4 }, { x: 6.3, y: 6.4 },
      { x: 6.3, y: 6.93 }, { x: 6.3, y: 7.46 }, { x: 6.3, y: 7.99 }, { x: 6.3, y: 8.52 }, { x: 6.3, y: 9.05 },
      { x: 5.83, y: 9.05 }, { x: 5.37, y: 9.05 }, { x: 4.9, y: 9.05 }, { x: 4.43, y: 9.05 }, { x: 3.97, y: 9.05 }, { x: 3.5, y: 9.05 },
    ],
    isTutorial: false,
  },
  // 16: a hook over the post with a long curtain down to the slope.
  {
    solutionStroke: [
      { x: 1.7, y: 6.6 }, { x: 1.7, y: 6.13 }, { x: 1.7, y: 5.65 },
      { x: 2.21, y: 5.65 }, { x: 2.72, y: 5.65 }, { x: 3.24, y: 5.65 }, { x: 3.75, y: 5.65 },
      { x: 3.75, y: 6.15 }, { x: 3.75, y: 6.65 }, { x: 3.75, y: 7.15 }, { x: 3.75, y: 7.65 },
      { x: 3.75, y: 8.15 }, { x: 3.75, y: 8.65 }, { x: 3.75, y: 9.15 }, { x: 3.75, y: 9.65 },
    ],
    isTutorial: false,
  },
  // 17: an arch whose two feet turn inward between the cap and the ring.
  {
    solutionStroke: [
      { x: 4.05, y: 9.55 }, { x: 3.45, y: 9.55 }, { x: 2.85, y: 9.55 },
      { x: 2.85, y: 8.99 }, { x: 2.85, y: 8.42 }, { x: 2.85, y: 7.86 }, { x: 2.85, y: 7.3 }, { x: 3.17, y: 6.95 },
      { x: 3.5, y: 6.6 }, { x: 4, y: 6.6 }, { x: 4.5, y: 6.6 }, { x: 5, y: 6.6 }, { x: 5.5, y: 6.6 },
      { x: 5.83, y: 6.95 }, { x: 6.15, y: 7.3 }, { x: 6.15, y: 7.86 }, { x: 6.15, y: 8.42 }, { x: 6.15, y: 8.99 },
      { x: 6.15, y: 9.55 }, { x: 5.55, y: 9.55 }, { x: 4.95, y: 9.55 },
    ],
    isTutorial: false,
  },
  // 18: a hammock with a hook over each peg.
  {
    solutionStroke: [
      { x: 2.1, y: 7 }, { x: 2.1, y: 6.5 }, { x: 2.6, y: 6.5 }, { x: 3.1, y: 6.5 },
      { x: 3.27, y: 7 }, { x: 3.43, y: 7.5 }, { x: 3.6, y: 8 },
      { x: 4.1, y: 8 }, { x: 4.6, y: 8 }, { x: 5.1, y: 8 }, { x: 5.6, y: 8 },
      { x: 5.77, y: 7.5 }, { x: 5.93, y: 7 }, { x: 6.1, y: 6.5 },
      { x: 6.6, y: 6.5 }, { x: 7.1, y: 6.5 }, { x: 7.1, y: 7 },
    ],
    isTutorial: false,
  },
  // 19: a box standing on the ledge left of the shaft.
  {
    solutionStroke: [
      { x: 0.5, y: 8.3 }, { x: 0.5, y: 7.85 }, { x: 0.5, y: 7.4 },
      { x: 1, y: 7.4 }, { x: 1.5, y: 7.4 }, { x: 2, y: 7.4 }, { x: 2, y: 7.85 }, { x: 2, y: 8.3 },
    ],
    isTutorial: false,
  },
  // 20: a floor over both holes.
  {
    solutionStroke: [
      { x: 2.55, y: 5.1 }, { x: 3.06, y: 5.12 }, { x: 3.57, y: 5.13 }, { x: 4.08, y: 5.15 }, { x: 4.59, y: 5.17 },
      { x: 5.11, y: 5.18 }, { x: 5.62, y: 5.2 }, { x: 6.13, y: 5.22 }, { x: 6.64, y: 5.23 }, { x: 7.15, y: 5.25 },
    ],
    isTutorial: false,
  },
];

test('every level has a solution to test it with', () => {
  expect(LEVEL_SOLUTIONS).toHaveLength(LEVELS_11_TO_20.length);
});

test.each(LEVELS_11_TO_20.map((levelDefinition, levelIndex) => ({ levelDefinition, levelIndex, levelNumber: levelIndex + 11 })))(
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
