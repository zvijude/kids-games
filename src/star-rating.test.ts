import { describe, expect, test } from 'vitest';
import type { LevelDefinition } from './level-definitions';
import { starsForInkUsed } from './star-rating';

function levelWithStarInkBudget(starInkBudgetMeters: number): LevelDefinition {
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
    starInkBudgetMeters,
  };
}

describe.each([8, 20])('with a star ink budget of %i meters', (starInkBudgetMeters) => {
  const levelDefinition = levelWithStarInkBudget(starInkBudgetMeters);

  test.each([
    { usedFraction: 0, stars: 3 },
    { usedFraction: 0.5, stars: 3 },
    { usedFraction: 0.51, stars: 2 },
    { usedFraction: 0.75, stars: 2 },
    { usedFraction: 0.76, stars: 1 },
    { usedFraction: 1, stars: 1 },
    { usedFraction: 5, stars: 1 },
  ])('using $usedFraction of the budget earns $stars stars', ({ usedFraction, stars }) => {
    expect(starsForInkUsed(levelDefinition, starInkBudgetMeters * usedFraction)).toBe(stars);
  });
});
