import { describe, expect, it } from 'vitest';
import { levelIndexToOpen, nextLevelIndexAfterWin } from './level-flow';

describe('levelIndexToOpen', () => {
  it('opens the first level when nothing is completed', () => {
    expect(levelIndexToOpen({ starsByLevelIndex: [] }, 5)).toBe(0);
  });

  it('opens the first level not completed yet', () => {
    expect(levelIndexToOpen({ starsByLevelIndex: [3, 1] }, 5)).toBe(2);
  });

  it('opens the last level when all are completed', () => {
    expect(levelIndexToOpen({ starsByLevelIndex: [3, 1, 2] }, 3)).toBe(2);
  });

  it('opens the last level when the saved progress has more levels than the game', () => {
    expect(levelIndexToOpen({ starsByLevelIndex: [3, 1, 2, 2, 2] }, 3)).toBe(2);
  });
});

describe('nextLevelIndexAfterWin', () => {
  it('moves to the following level', () => {
    expect(nextLevelIndexAfterWin(0, 3)).toBe(1);
    expect(nextLevelIndexAfterWin(1, 3)).toBe(2);
  });

  it('returns null after the last level', () => {
    expect(nextLevelIndexAfterWin(2, 3)).toBeNull();
  });
});
