import { describe, expect, it } from 'vitest';
import type { HurtCause } from './game-simulation';
import {
  isLevelUnlocked,
  levelIndexToOpen,
  lossBannerText,
  nextLevelIndexAfterWin,
  winCardSide,
} from './level-flow';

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

describe('isLevelUnlocked', () => {
  it('unlocks only the first level when nothing is completed', () => {
    expect(isLevelUnlocked({ starsByLevelIndex: [] }, 0)).toBe(true);
    expect(isLevelUnlocked({ starsByLevelIndex: [] }, 1)).toBe(false);
  });

  it('unlocks the completed levels and the one after them', () => {
    const savedProgress = { starsByLevelIndex: [3, 1] };
    expect([0, 1, 2, 3].map((levelIndex) => isLevelUnlocked(savedProgress, levelIndex))).toEqual([
      true,
      true,
      true,
      false,
    ]);
  });
});

describe('lossBannerText', () => {
  const petPose = { x: 4, y: 12, angleRadians: 0 };

  it.each<[HurtCause, string]>([
    ['bee', 'הדבורים עקצו!'],
    ['spikes', "אאוץ', קוצים!"],
    ['lava', 'לבה!'],
    ['boulder', 'הסלע פגע!'],
    ['bomb', 'בום!'],
    ['sawBlade', 'המסור פגע!'],
    ['fell', 'הכלב נפל!'],
  ])('names the cause %s', (hurtCause, expectedText) => {
    expect(lossBannerText([{ ...petPose, hurtCause }])).toBe(expectedText);
  });

  it('skips a pet that is not hurt', () => {
    expect(
      lossBannerText([
        { ...petPose, hurtCause: null },
        { ...petPose, hurtCause: 'lava' },
      ]),
    ).toBe('לבה!');
  });

  it('is empty while no pet is hurt', () => {
    expect(lossBannerText([{ ...petPose, hurtCause: null }])).toBe('');
  });
});

describe('winCardSide', () => {
  it('puts the card at the bottom when all the pets are in the upper part of the screen', () => {
    expect(winCardSide([200, 540], 1000)).toBe('bottom');
  });

  it('puts the card at the top when any pet is in the lower 45% of the screen', () => {
    expect(winCardSide([200, 560], 1000)).toBe('top');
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
