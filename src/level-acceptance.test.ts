import { describe, expect, test } from 'vitest';
import { levelAcceptanceReport, naiveStrokes, playStroke, strokeWinRate } from './level-acceptance';
import type { LevelDefinition, WorldPoint } from './level-definitions';

const LEVEL_WITH_TWO_PETS: LevelDefinition = {
  petStarts: [
    { x: 2, y: 11.4 },
    { x: 6.5, y: 11.4 },
  ],
  terrainPolygons: [
    [
      { x: 0, y: 12 },
      { x: 9, y: 12 },
      { x: 9, y: 17 },
      { x: 0, y: 17 },
    ],
  ],
  spikeStrips: [],
  looseBoxes: [],
  lavaPools: [],
  lavaDrippers: [],
  boulders: [],
  bombs: [],
  sawBlades: [],
  beeHives: [{ x: 4.5, y: 4, beeCount: 5, releaseSeconds: 0 }],
  starInkBudgetMeters: 12,
};
const LEVEL_WITH_ONE_PET: LevelDefinition = { ...LEVEL_WITH_TWO_PETS, petStarts: [{ x: 4.5, y: 11.4 }] };
const LEVEL_WITHOUT_DANGER: LevelDefinition = { ...LEVEL_WITH_ONE_PET, beeHives: [] };

const ROOF_STROKE: WorldPoint[] = [
  { x: 3, y: 10 },
  { x: 6, y: 10 },
];

describe('playStroke', () => {
  test('the same seed gives the same result', () => {
    for (const randomSeed of [1, 2, 3]) {
      expect(playStroke(LEVEL_WITH_ONE_PET, ROOF_STROKE, randomSeed)).toEqual(
        playStroke(LEVEL_WITH_ONE_PET, ROOF_STROKE, randomSeed),
      );
    }
  });

  test('a level without danger is won and an open pet with bees is lost', () => {
    expect(playStroke(LEVEL_WITHOUT_DANGER, ROOF_STROKE, 1)).toEqual({
      outcome: 'won',
      allPointsAccepted: true,
      inkUsedMeters: 3,
    });
    expect(playStroke(LEVEL_WITH_ONE_PET, [], 1).outcome).toBe('lost');
  });

  test('a rejected point is skipped and reported', () => {
    const strokeWithPointInTerrain = [{ x: 3, y: 10 }, { x: 3, y: 13 }, { x: 6, y: 10 }];
    expect(playStroke(LEVEL_WITHOUT_DANGER, strokeWithPointInTerrain, 1)).toEqual({
      outcome: 'won',
      allPointsAccepted: false,
      inkUsedMeters: 3,
    });
  });
});

test('strokeWinRate is the share of won seeds and repeats exactly', () => {
  expect(strokeWinRate(LEVEL_WITHOUT_DANGER, ROOF_STROKE, 4, 0.12)).toBe(1);
  expect(strokeWinRate(LEVEL_WITH_ONE_PET, [], 4, 0)).toBe(0);
  expect(strokeWinRate(LEVEL_WITH_ONE_PET, ROOF_STROKE, 6, 0.12)).toBe(
    strokeWinRate(LEVEL_WITH_ONE_PET, ROOF_STROKE, 6, 0.12),
  );
});

describe('naiveStrokes', () => {
  test('one pet gets no line and the seven strokes', () => {
    expect(naiveStrokes(LEVEL_WITH_ONE_PET).map(({ name }) => name)).toEqual([
      'no line',
      'tight arch over dog',
      'closed loop around dog',
      'flat roof over dog',
      'wall left of dog',
      'wall right of dog',
      'heavy arch over dog',
      'heavy dome over dog',
    ]);
  });

  test('every pet gets its own seven strokes', () => {
    const names = naiveStrokes(LEVEL_WITH_TWO_PETS).map(({ name }) => name);
    expect(names).toHaveLength(15);
    expect(names).toContain('tight arch over dog 1');
    expect(names).toContain('heavy arch over dog 1');
    expect(names).toContain('heavy dome over dog 2');
  });

  test('a heavy arch is the tight arch traced 6 times there and back', () => {
    const strokes = naiveStrokes(LEVEL_WITH_ONE_PET);
    const strokeLengthMeters = (name: string): number => {
      const stroke = strokes.find((naiveStroke) => naiveStroke.name === name)?.stroke ?? [];
      return stroke
        .slice(1)
        .reduce((length, point, index) => {
          const previousPoint = stroke[index] ?? point;
          return length + Math.hypot(point.x - previousPoint.x, point.y - previousPoint.y);
        }, 0);
    };
    expect(strokeLengthMeters('heavy arch over dog')).toBeCloseTo(12 * strokeLengthMeters('tight arch over dog'), 5);
  });

  test('the strokes have the described size around the pet and dense points', () => {
    const expectedBounds = [
      { name: 'tight arch over dog', left: -1, right: 1, top: -1, bottom: 1.2 },
      { name: 'closed loop around dog', left: -1, right: 1, top: -1, bottom: 1 },
      { name: 'flat roof over dog', left: -1.2, right: 1.2, top: -1, bottom: -1 },
      { name: 'wall left of dog', left: -0.9, right: -0.9, top: -1.2, bottom: 0.6 },
      { name: 'wall right of dog', left: 0.9, right: 0.9, top: -1.2, bottom: 0.6 },
      { name: 'heavy arch over dog', left: -1, right: 1, top: -1, bottom: 1.2 },
      { name: 'heavy dome over dog', left: -1.5, right: 1.5, top: -1.5, bottom: 1.2 },
    ];
    const strokes = naiveStrokes(LEVEL_WITH_ONE_PET);
    for (const { name, left, right, top, bottom } of expectedBounds) {
      const stroke = strokes.find((naiveStroke) => naiveStroke.name === name)?.stroke ?? [];
      const horizontalOffsets = stroke.map((point) => point.x - 4.5);
      const verticalOffsets = stroke.map((point) => point.y - 11.4);
      // One decimal: no point of an arc falls exactly on its top.
      expect(Math.min(...horizontalOffsets), name).toBeCloseTo(left, 1);
      expect(Math.max(...horizontalOffsets), name).toBeCloseTo(right, 1);
      expect(Math.min(...verticalOffsets), name).toBeCloseTo(top, 1);
      expect(Math.max(...verticalOffsets), name).toBeCloseTo(bottom, 1);
      let previousPoint: WorldPoint | null = null;
      for (const point of stroke) {
        if (previousPoint) {
          const spacingMeters = Math.hypot(point.x - previousPoint.x, point.y - previousPoint.y);
          expect(spacingMeters, name).toBeGreaterThan(0.25);
          expect(spacingMeters, name).toBeLessThan(0.32);
        }
        previousPoint = point;
      }
    }
  });
});

test('the report holds the solution result and every naive win rate', () => {
  expect(levelAcceptanceReport(LEVEL_WITHOUT_DANGER, ROOF_STROKE)).toEqual({
    solutionWinRate: 1,
    solutionAllPointsAccepted: true,
    solutionStars: 3,
    naiveWinRates: naiveStrokes(LEVEL_WITHOUT_DANGER).map(({ name }) => ({ name, winRate: 1 })),
  });
});
