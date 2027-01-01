// The tests every strong-bee level (21 to 40), every lifting-bee level (41 to 60) and every opening-bee level (61 and
// on) must pass, and the helpers that build their lazy strokes. Each range of levels has its own test file that holds
// only the solutions and the lazy strokes and calls registerStrongBeeLevelTests, registerLiftingBeeLevelTests or
// registerOpeningBeeLevelTests.
import { expect, test } from 'vitest';
import {
  levelAcceptanceReport,
  MAXIMUM_HIVE_RELEASE_SECONDS,
  playStroke,
  strokeWinRate,
  type NaiveStroke,
} from './level-acceptance';
import type { LevelDefinition, WorldPoint } from './level-definitions';

// The lazy strokes are the moves a player tries on this level's own terrain, beyond the naive strokes of every level.
export type StrongBeeLevelSolution = { solutionStroke: WorldPoint[]; lazyStrokes: NaiveStroke[] };
// The stroke is the line a player of levels 41 to 60 draws on this level's terrain: it wins there, where a lifted line
// that leaves an opening is not entered, and loses here. It is what shows that the level is about the openings.
export type OpeningBeeLevelSolution = StrongBeeLevelSolution & { strokeThatHoldsOnlyAgainstStraightBees: WorldPoint[] };

// Eight times the limit of levels 1 to 20: a strong-bee run rarely ends early on calm and has more bees, so the report
// of the slowest level takes 75 seconds on a quiet machine, and the deploy runs these files on a slower one, six level
// files at once.
const LONGEST_REPORT_MILLISECONDS = 480_000;
const LAZY_SEED_COUNT = 10;
const LAZY_POINT_SPACING_METERS = 0.35;
const FINGER_SEED_COUNT = 20;
// What a finger moves between two touch events at an ordinary drawing speed: five pixels of a phone screen.
const FINGER_TOUCH_SPACING_METERS = 0.115;
// More than any ink limit allows: the limit is what stops the heavy strokes.
const HEAVY_ROUND_TRIPS = 10;
// The deploy plays every lazy stroke ten times, about four seconds a stroke. A designer probes many more strokes while
// building a level and keeps here the ones that came closest to winning.
const MOST_LAZY_STROKES_PER_LEVEL = 8;
const FEWEST_LAZY_STROKES_PER_LEVEL = 4;

/** The corners joined by straight segments, with points close enough for the simulation to accept as one stroke. */
export function pointsThrough(corners: WorldPoint[]): WorldPoint[] {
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

/** The stroke traced again and again until the ink limit of the level stops it: the heaviest line a player can make of it. */
export function tracedUntilInkRunsOut(stroke: WorldPoint[]): WorldPoint[] {
  // The point at which the finger turns belongs to the pass that reached it.
  const wayBack = stroke.slice(0, -1).reverse();
  const wayForth = stroke.slice(1);
  const tracedStroke = [...stroke];
  for (let roundTripIndex = 0; roundTripIndex < HEAVY_ROUND_TRIPS; roundTripIndex += 1) {
    tracedStroke.push(...wayBack, ...wayForth);
  }
  return tracedStroke;
}

/**
 * The stroke as the touch events of a finger give it, much closer together than the simulation accepts. It drops a
 * point nearer than 0.25 m to the last one, so the drawn line cuts the corners and ends up to 0.25 m before the place
 * where the finger left the screen: a solution whose end must be exact wins as a list of points and loses by hand.
 * firstTouchFraction, from 0 to 1, shifts the touches along the stroke, and with them the points that are dropped.
 */
export function touchesOfFinger(stroke: WorldPoint[], firstTouchFraction: number): WorldPoint[] {
  const touches = stroke.slice(0, 1);
  let metersToNextTouch = firstTouchFraction * FINGER_TOUCH_SPACING_METERS;
  let previousPoint: WorldPoint | undefined;
  for (const point of stroke) {
    if (previousPoint) {
      const segmentX = point.x - previousPoint.x;
      const segmentY = point.y - previousPoint.y;
      const segmentMeters = Math.hypot(segmentX, segmentY);
      while (metersToNextTouch < segmentMeters) {
        const fraction = metersToNextTouch / segmentMeters;
        touches.push({ x: previousPoint.x + segmentX * fraction, y: previousPoint.y + segmentY * fraction });
        metersToNextTouch += FINGER_TOUCH_SPACING_METERS;
      }
      metersToNextTouch -= segmentMeters;
    }
    previousPoint = point;
  }
  return [...touches, ...stroke.slice(-1)];
}

export function strokeLengthMeters(stroke: WorldPoint[]): number {
  let lengthMeters = 0;
  let previousPoint: WorldPoint | undefined;
  for (const point of stroke) {
    if (previousPoint) lengthMeters += Math.hypot(point.x - previousPoint.x, point.y - previousPoint.y);
    previousPoint = point;
  }
  return lengthMeters;
}

/** levelSolutions are in the order of levelDefinitions; firstLevelNumber is the number the player sees on the first. */
export function registerStrongBeeLevelTests(
  levelDefinitions: LevelDefinition[],
  firstLevelNumber: number,
  levelSolutions: StrongBeeLevelSolution[],
): void {
  registerSolutionTests(levelDefinitions, firstLevelNumber, levelSolutions, {
    name: 'has heavy bees and no other hazard',
    expectOfLevel: (levelDefinition) => {
      expect(levelDefinition.beeDensity).toBeGreaterThan(1);
      expectBeesToBeTheOnlyHazard(levelDefinition);
    },
  });
}

/** The parameters are those of registerStrongBeeLevelTests. */
export function registerLiftingBeeLevelTests(
  levelDefinitions: LevelDefinition[],
  firstLevelNumber: number,
  levelSolutions: StrongBeeLevelSolution[],
): void {
  registerSolutionTests(levelDefinitions, firstLevelNumber, levelSolutions, {
    name: 'has light bees that lift the line and no other hazard',
    expectOfLevel: (levelDefinition) => {
      expect(levelDefinition.beesLiftDrawnLine).toBe(true);
      expect(levelDefinition.beeDensity).toBeUndefined();
      expectBeesToBeTheOnlyHazard(levelDefinition);
    },
  });
}

/** The parameters are those of registerStrongBeeLevelTests, with one more stroke per level. */
export function registerOpeningBeeLevelTests(
  levelDefinitions: LevelDefinition[],
  firstLevelNumber: number,
  levelSolutions: OpeningBeeLevelSolution[],
): void {
  registerSolutionTests(levelDefinitions, firstLevelNumber, levelSolutions, {
    name: 'has light bees that lift the line and fly through openings, and no other hazard',
    expectOfLevel: (levelDefinition) => {
      expect(levelDefinition.beesLiftDrawnLine).toBe(true);
      expect(levelDefinition.beesFlyThroughOpenings).toBe(true);
      expect(levelDefinition.beeDensity).toBeUndefined();
      expectBeesToBeTheOnlyHazard(levelDefinition);
    },
  });

  const numberedLevels = levelsNumberedWithSolutions(levelDefinitions, firstLevelNumber, levelSolutions);
  if (numberedLevels.length === 0) return;

  test.each(numberedLevels)(
    'level $levelNumber has a line that holds against bees that aim straight and not against its own',
    ({ levelDefinition, levelSolution }) => {
      const stroke = levelSolution.strokeThatHoldsOnlyAgainstStraightBees;
      const levelWithStraightBees = { ...levelDefinition, beesFlyThroughOpenings: false };
      expect(strokeWinRate(levelWithStraightBees, stroke, LAZY_SEED_COUNT, 0)).toBeGreaterThanOrEqual(0.8);
      expect(strokeWinRate(levelDefinition, stroke, LAZY_SEED_COUNT, 0)).toBeLessThanOrEqual(0.15);
    },
    LONGEST_REPORT_MILLISECONDS,
  );

  test.each(numberedLevels)(
    'level $levelNumber is won by its solution drawn with a finger',
    ({ levelDefinition, levelSolution }) => {
      let winCount = 0;
      for (let randomSeed = 1; randomSeed <= FINGER_SEED_COUNT; randomSeed += 1) {
        const touches = touchesOfFinger(levelSolution.solutionStroke, randomSeed / FINGER_SEED_COUNT);
        if (playStroke(levelDefinition, touches, randomSeed).outcome === 'won') winCount += 1;
      }
      expect(winCount / FINGER_SEED_COUNT).toBeGreaterThanOrEqual(0.9);
    },
    LONGEST_REPORT_MILLISECONDS,
  );
}

function expectBeesToBeTheOnlyHazard(levelDefinition: LevelDefinition): void {
  expect(levelDefinition.beeHives.length).toBeGreaterThan(0);
  const { spikeStrips, looseBoxes, lavaPools, lavaDrippers, boulders, bombs, sawBlades } = levelDefinition;
  expect([spikeStrips, looseBoxes, lavaPools, lavaDrippers, boulders, bombs, sawBlades].flat()).toHaveLength(0);
}

function levelsNumberedWithSolutions<LevelSolution>(
  levelDefinitions: LevelDefinition[],
  firstLevelNumber: number,
  levelSolutions: LevelSolution[],
): { levelDefinition: LevelDefinition; levelSolution: LevelSolution; levelNumber: number }[] {
  return levelDefinitions.flatMap((levelDefinition, levelIndex) => {
    const levelSolution = levelSolutions[levelIndex];
    return levelSolution ? [{ levelDefinition, levelSolution, levelNumber: firstLevelNumber + levelIndex }] : [];
  });
}

function registerSolutionTests(
  levelDefinitions: LevelDefinition[],
  firstLevelNumber: number,
  levelSolutions: StrongBeeLevelSolution[],
  // What makes a level belong to its series.
  seriesTest: { name: string; expectOfLevel: (levelDefinition: LevelDefinition) => void },
): void {
  test('every level has a solution to test it with', () => {
    expect(levelSolutions).toHaveLength(levelDefinitions.length);
  });

  const numberedLevels = levelsNumberedWithSolutions(levelDefinitions, firstLevelNumber, levelSolutions);
  // test.each of an empty list is an error in vitest, and a range file is empty until its first level is written.
  if (numberedLevels.length === 0) return;

  test.each(numberedLevels)(`level $levelNumber ${seriesTest.name}`, ({ levelDefinition }) => {
    seriesTest.expectOfLevel(levelDefinition);
  });

  test.each(numberedLevels)('level $levelNumber releases its bees early', ({ levelDefinition }) => {
    for (const { releaseSeconds } of levelDefinition.beeHives) {
      expect(releaseSeconds).toBeLessThanOrEqual(MAXIMUM_HIVE_RELEASE_SECONDS);
    }
  });

  test.each(numberedLevels)(
    'level $levelNumber gives about three times the ink of its solution',
    ({ levelDefinition, levelSolution }) => {
      const inkRatio = levelDefinition.inkLimitMeters / strokeLengthMeters(levelSolution.solutionStroke);
      expect(inkRatio).toBeGreaterThanOrEqual(2.8);
      expect(inkRatio).toBeLessThanOrEqual(3.2);
    },
  );

  test.each(numberedLevels)('level $levelNumber keeps a short list of lazy strokes', ({ levelSolution }) => {
    expect(levelSolution.lazyStrokes.length).toBeGreaterThanOrEqual(FEWEST_LAZY_STROKES_PER_LEVEL);
    expect(levelSolution.lazyStrokes.length).toBeLessThanOrEqual(MOST_LAZY_STROKES_PER_LEVEL);
  });

  test.each(numberedLevels)(
    'level $levelNumber is won by its solution and not by a naive stroke',
    ({ levelDefinition, levelSolution }) => {
      const report = levelAcceptanceReport(levelDefinition, levelSolution.solutionStroke);
      expect(report.solutionAllPointsAccepted).toBe(true);
      expect(report.solutionWinRate).toBeGreaterThanOrEqual(0.9);
      expect(report.solutionStars).toBe(3);
      for (const { name, winRate } of report.naiveWinRates) expect(winRate, name).toBeLessThanOrEqual(0.15);
    },
    LONGEST_REPORT_MILLISECONDS,
  );

  test.each(
    numberedLevels.flatMap(({ levelDefinition, levelSolution, levelNumber }) =>
      levelSolution.lazyStrokes.map(({ name, stroke }) => ({ levelDefinition, levelNumber, name, stroke })),
    ),
  )(
    'level $levelNumber is not won by the lazy stroke: $name',
    ({ levelDefinition, stroke }) => {
      expect(strokeWinRate(levelDefinition, stroke, LAZY_SEED_COUNT, 0)).toBeLessThanOrEqual(0.15);
    },
    LONGEST_REPORT_MILLISECONDS,
  );
}
