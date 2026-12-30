import { expect, test } from 'vitest';
import { levelAcceptanceReport, MAXIMUM_HIVE_RELEASE_SECONDS, strokeWinRate, type NaiveStroke } from './level-acceptance';
import { WORLD_WIDTH_METERS, type WorldPoint } from './level-definitions';
import { LEVELS_21_TO_30 } from './levels-21-to-30';

// The lazy strokes are the moves a player tries on this level's own terrain, beyond the naive strokes of every level.
type LevelSolution = { solutionStroke: WorldPoint[]; lazyStrokes: NaiveStroke[]; isTutorial: boolean };

// Four times the limit of levels 1 to 20: a strong-bee run never ends early on calm and has twice the bees, so the
// report of one level took 67 seconds on a loaded machine, and the deploy runs this file on a slower one.
const LONGEST_REPORT_MILLISECONDS = 240_000;
const LAZY_SEED_COUNT = 10;
const LAZY_POINT_SPACING_METERS = 0.35;
// More than any ink limit allows: the limit is what stops the heavy strokes.
const HEAVY_ROUND_TRIPS = 10;
// From the ground to the middle of a line that starts just above it.
const LINE_ABOVE_GROUND_METERS = 0.18;
const NEAREST_LINE_TO_SCREEN_SIDE_METERS = 0.11;

const LEVEL_21_MOUTH_X = 3.1;
const LEVEL_21_FLAT_LID_LENGTHS_METERS = [2.5, 3.5, 4.5, 5.5, 6.5, 7.5, WORLD_WIDTH_METERS - 2 * NEAREST_LINE_TO_SCREEN_SIDE_METERS];
const LEVEL_21_DOWN_THE_CLIFF: WorldPoint[] = pointsThrough([
  level21PointAboveHillside(1.5), level21PointAboveHillside(5.1), { x: 5.45, y: 8.1 }, { x: 5.55, y: 9.8 },
]);

// Same order as LEVELS_21_TO_30.
const LEVEL_SOLUTIONS: LevelSolution[] = [
  // 21: a lid whose middle dips into the neck, with a short arm over each rim.
  {
    solutionStroke: [
      { x: 1.95, y: 5.6 }, { x: 2.3, y: 5.55 },
      { x: 2.46, y: 5.94 }, { x: 2.62, y: 6.33 }, { x: 2.78, y: 6.72 }, { x: 2.94, y: 7.11 }, { x: 3.1, y: 7.5 },
      { x: 3.33, y: 7.08 }, { x: 3.57, y: 6.67 }, { x: 3.8, y: 6.25 }, { x: 4.25, y: 6.57 },
    ],
    lazyStrokes: [
      ...LEVEL_21_FLAT_LID_LENGTHS_METERS.flatMap((lengthMeters) =>
        plainAndHeavy(`flat lid of ${lengthMeters} m`, level21FlatLid(lengthMeters)),
      ),
      ...plainAndHeavy('short line along the hillside over the mouth', level21LineAlongHillside(1.8, 4.4)),
      ...plainAndHeavy('line along the hillside from the side of the screen to the edge', level21LineAlongHillside(0.12, 5.1)),
      ...plainAndHeavy('line along the hillside and on over the cliff', level21LineAlongHillside(0.12, 7.9)),
      ...plainAndHeavy('line that follows the hillside and goes down the cliff', LEVEL_21_DOWN_THE_CLIFF),
      {
        name: 'roof over the mouth',
        stroke: pointsThrough([{ x: 1.7, y: 5.6 }, { x: LEVEL_21_MOUTH_X, y: 5.2 }, { x: 4.5, y: 7.2 }]),
      },
      {
        name: 'closed box as a plug in the neck',
        stroke: [
          { x: 2.65, y: 7.4 }, { x: 2.95, y: 7.4 }, { x: 3.25, y: 7.4 }, { x: 3.55, y: 7.4 }, { x: 3.55, y: 7.75 },
          { x: 3.55, y: 8.1 }, { x: 3.25, y: 8.1 }, { x: 2.95, y: 8.1 }, { x: 2.65, y: 8.1 }, { x: 2.65, y: 7.75 },
          { x: 2.65, y: 7.45 },
        ],
      },
      {
        name: 'arch over the landing place',
        stroke: [
          { x: 2.1, y: 14.1 }, { x: 2.1, y: 13.7 }, { x: 2.1, y: 13.3 }, { x: 2.23, y: 12.8 }, { x: 2.6, y: 12.45 },
          { x: 3.1, y: 12.3 }, { x: 3.6, y: 12.45 }, { x: 3.97, y: 12.8 }, { x: 4.1, y: 13.2 }, { x: 4.1, y: 13.55 },
        ],
      },
      {
        name: 'closed loop around the landing place',
        stroke: [
          { x: 3, y: 14.15 }, { x: 2.52, y: 14.02 }, { x: 2.18, y: 13.68 }, { x: 2.05, y: 13.2 }, { x: 2.18, y: 12.72 },
          { x: 2.52, y: 12.38 }, { x: 3, y: 12.25 }, { x: 3.48, y: 12.38 }, { x: 3.82, y: 12.72 }, { x: 3.95, y: 13.2 },
          { x: 3.82, y: 13.68 }, { x: 3.48, y: 14.02 }, { x: 3.05, y: 14.15 },
        ],
      },
    ],
    isTutorial: false,
  },
];

test('every level has a solution to test it with', () => {
  expect(LEVEL_SOLUTIONS).toHaveLength(LEVELS_21_TO_30.length);
});

const NUMBERED_LEVELS = LEVELS_21_TO_30.map((levelDefinition, levelIndex) => ({ levelDefinition, levelIndex, levelNumber: levelIndex + 21 }));

function solutionOfLevel(levelIndex: number): LevelSolution {
  const levelSolution = LEVEL_SOLUTIONS[levelIndex];
  if (!levelSolution) throw new Error(`No solution at index ${levelIndex}`);
  return levelSolution;
}

function strokeLengthMeters(stroke: WorldPoint[]): number {
  let lengthMeters = 0;
  let previousPoint: WorldPoint | undefined;
  for (const point of stroke) {
    if (previousPoint) lengthMeters += Math.hypot(point.x - previousPoint.x, point.y - previousPoint.y);
    previousPoint = point;
  }
  return lengthMeters;
}

function pointsThrough(corners: WorldPoint[]): WorldPoint[] {
  const points: WorldPoint[] = [];
  let previousCorner: WorldPoint | undefined;
  for (const corner of corners) {
    if (previousCorner) {
      const segmentX = corner.x - previousCorner.x;
      const segmentY = corner.y - previousCorner.y;
      const intervalCount = Math.max(1, Math.round(Math.hypot(segmentX, segmentY) / LAZY_POINT_SPACING_METERS));
      for (let pointIndex = 1; pointIndex < intervalCount; pointIndex += 1) {
        const fraction = pointIndex / intervalCount;
        points.push({ x: previousCorner.x + segmentX * fraction, y: previousCorner.y + segmentY * fraction });
      }
    }
    points.push(corner);
    previousCorner = corner;
  }
  return points;
}

function tracedBackAndForth(stroke: WorldPoint[]): WorldPoint[] {
  // The point at which the finger turns belongs to the pass that reached it.
  const wayBack = stroke.slice(0, -1).reverse();
  const wayForth = stroke.slice(1);
  const tracedStroke = [...stroke];
  for (let roundTripIndex = 0; roundTripIndex < HEAVY_ROUND_TRIPS; roundTripIndex += 1) {
    tracedStroke.push(...wayBack, ...wayForth);
  }
  return tracedStroke;
}

function plainAndHeavy(name: string, stroke: WorldPoint[]): NaiveStroke[] {
  return [{ name, stroke }, { name: `heavy ${name}`, stroke: tracedBackAndForth(stroke) }];
}

// Beyond the cliff it goes on along the slope of the hillside, in the air.
function level21PointAboveHillside(x: number): WorldPoint {
  const hillsideStartY = 5.06;
  const hillsideSlope = 0.5774;
  return { x, y: hillsideStartY + x * hillsideSlope - LINE_ABOVE_GROUND_METERS / Math.cos(Math.atan(hillsideSlope)) };
}

function level21LineAlongHillside(fromX: number, toX: number): WorldPoint[] {
  return pointsThrough([level21PointAboveHillside(fromX), level21PointAboveHillside(toX)]);
}

// Its left end is just above the hillside. A lid too long to be centered on the mouth starts at the side of the screen.
function level21FlatLid(lengthMeters: number): WorldPoint[] {
  const leftX = Math.max(NEAREST_LINE_TO_SCREEN_SIDE_METERS, LEVEL_21_MOUTH_X - lengthMeters / 2);
  const { y } = level21PointAboveHillside(leftX);
  return pointsThrough([{ x: leftX, y }, { x: leftX + lengthMeters, y }]);
}

test.each(NUMBERED_LEVELS)('level $levelNumber releases its bees early', ({ levelDefinition }) => {
  for (const { releaseSeconds } of levelDefinition.beeHives) expect(releaseSeconds).toBeLessThanOrEqual(MAXIMUM_HIVE_RELEASE_SECONDS);
});

test.each(NUMBERED_LEVELS)('level $levelNumber gives about three times the ink of its solution', ({ levelDefinition, levelIndex }) => {
  const inkRatio = levelDefinition.inkLimitMeters / strokeLengthMeters(solutionOfLevel(levelIndex).solutionStroke);
  expect(inkRatio).toBeGreaterThanOrEqual(2.8);
  expect(inkRatio).toBeLessThanOrEqual(3.2);
});

test.each(NUMBERED_LEVELS)(
  'level $levelNumber is won by its solution and not by a naive stroke',
  ({ levelDefinition, levelIndex }) => {
    const levelSolution = solutionOfLevel(levelIndex);
    const report = levelAcceptanceReport(levelDefinition, levelSolution.solutionStroke);
    expect(report.solutionAllPointsAccepted).toBe(true);
    expect(report.solutionWinRate).toBeGreaterThanOrEqual(0.9);
    expect(report.solutionStars).toBe(3);
    if (levelSolution.isTutorial) return;
    for (const { name, winRate } of report.naiveWinRates) expect(winRate, name).toBeLessThanOrEqual(0.15);
  },
  LONGEST_REPORT_MILLISECONDS,
);

test.each(
  NUMBERED_LEVELS.flatMap(({ levelDefinition, levelIndex, levelNumber }) =>
    solutionOfLevel(levelIndex).lazyStrokes.map(({ name, stroke }) => ({ levelDefinition, levelNumber, name, stroke })),
  ),
)(
  'level $levelNumber is not won by the lazy stroke: $name',
  ({ levelDefinition, stroke }) => {
    expect(strokeWinRate(levelDefinition, stroke, LAZY_SEED_COUNT, 0)).toBeLessThanOrEqual(0.15);
  },
  LONGEST_REPORT_MILLISECONDS,
);
