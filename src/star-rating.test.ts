import { describe, expect, test } from 'vitest';
import type { LevelDefinition } from './level-definitions';
import { starsForInkUsed } from './star-rating';

function levelWithInkLimit(inkLimitMeters: number): LevelDefinition {
  return {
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
    inkLimitMeters,
  };
}

describe.each([8, 20])('with an ink limit of %i meters', (inkLimitMeters) => {
  const levelDefinition = levelWithInkLimit(inkLimitMeters);

  test.each([
    { usedFraction: 0, stars: 3 },
    { usedFraction: 0.5, stars: 3 },
    { usedFraction: 0.51, stars: 2 },
    { usedFraction: 0.75, stars: 2 },
    { usedFraction: 0.76, stars: 1 },
    { usedFraction: 1, stars: 1 },
  ])('using $usedFraction of the ink earns $stars stars', ({ usedFraction, stars }) => {
    expect(starsForInkUsed(levelDefinition, inkLimitMeters * usedFraction)).toBe(stars);
  });
});
