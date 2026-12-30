import { expect, test } from 'vitest';
import { INK_LIMIT_METERS } from './game-simulation';
import { starsForInkUsed } from './star-rating';

test('at least 83% of the ink left earns 3 stars', () => {
  expect(starsForInkUsed(0)).toBe(3);
  expect(starsForInkUsed(INK_LIMIT_METERS * 0.169)).toBe(3);
});

test('at least half of the ink left earns 2 stars', () => {
  expect(starsForInkUsed(INK_LIMIT_METERS * 0.171)).toBe(2);
  expect(starsForInkUsed(INK_LIMIT_METERS * 0.5)).toBe(2);
});

test('less than half of the ink left earns 1 star', () => {
  expect(starsForInkUsed(INK_LIMIT_METERS * 0.501)).toBe(1);
  expect(starsForInkUsed(INK_LIMIT_METERS)).toBe(1);
});
