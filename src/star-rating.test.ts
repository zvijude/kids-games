import { expect, test } from 'vitest';
import type { LevelDefinition } from './level-definitions';
import { starsForInkUsed } from './star-rating';

const levelDefinition: LevelDefinition = {
  petStart: { x: 0, y: 0 },
  terrainBoxes: [],
  beeHives: [],
  inkLimitMeters: 10,
  threeStarInkMeters: 4,
  twoStarInkMeters: 7,
};

test('ink up to threeStarInkMeters earns 3 stars', () => {
  expect(starsForInkUsed(levelDefinition, 1)).toBe(3);
  expect(starsForInkUsed(levelDefinition, 4)).toBe(3);
});

test('ink above threeStarInkMeters and up to twoStarInkMeters earns 2 stars', () => {
  expect(starsForInkUsed(levelDefinition, 4.01)).toBe(2);
  expect(starsForInkUsed(levelDefinition, 7)).toBe(2);
});

test('ink above twoStarInkMeters earns 1 star', () => {
  expect(starsForInkUsed(levelDefinition, 7.01)).toBe(1);
  expect(starsForInkUsed(levelDefinition, 10)).toBe(1);
});
