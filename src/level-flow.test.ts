import { describe, expect, it } from 'vitest';
import type { HurtCause } from './game-simulation';
import {
  FIRST_LIFTING_BEE_LEVEL_INDEX,
  FIRST_STRONG_BEE_LEVEL_INDEX,
  isLevelUnlocked,
  levelIndexToOpen,
  lossBannerText,
  stopwatchText,
  winCardOffer,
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

  it('opens the first strong-bee level when all the levels before it are completed', () => {
    const allEarlierLevelsCompleted = Array.from({ length: FIRST_STRONG_BEE_LEVEL_INDEX }, () => 3);
    expect(levelIndexToOpen({ starsByLevelIndex: allEarlierLevelsCompleted }, 40)).toBe(FIRST_STRONG_BEE_LEVEL_INDEX);
  });

  it('opens the next level of the first series when only strong-bee levels are completed', () => {
    const onlyTheFirstStrongBeeLevelCompleted = [3, 2, ...Array.from({ length: 18 }, () => 0), 3];
    expect(levelIndexToOpen({ starsByLevelIndex: onlyTheFirstStrongBeeLevelCompleted }, 40)).toBe(2);
  });

  it('opens the first lifting-bee level when all the levels before it are completed', () => {
    const allEarlierLevelsCompleted = Array.from({ length: FIRST_LIFTING_BEE_LEVEL_INDEX }, () => 3);
    expect(levelIndexToOpen({ starsByLevelIndex: allEarlierLevelsCompleted }, 41)).toBe(FIRST_LIFTING_BEE_LEVEL_INDEX);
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

  it('unlocks the first strong-bee level when nothing is completed, and keeps the level after it locked', () => {
    expect(isLevelUnlocked({ starsByLevelIndex: [] }, FIRST_STRONG_BEE_LEVEL_INDEX)).toBe(true);
    expect(isLevelUnlocked({ starsByLevelIndex: [] }, FIRST_STRONG_BEE_LEVEL_INDEX + 1)).toBe(false);
  });

  it('unlocks the second strong-bee level once the first is completed, with the levels before them not completed', () => {
    const onlyTheFirstStrongBeeLevelCompleted = [...Array.from({ length: FIRST_STRONG_BEE_LEVEL_INDEX }, () => 0), 2];
    expect(isLevelUnlocked({ starsByLevelIndex: onlyTheFirstStrongBeeLevelCompleted }, FIRST_STRONG_BEE_LEVEL_INDEX + 1)).toBe(true);
    expect(isLevelUnlocked({ starsByLevelIndex: onlyTheFirstStrongBeeLevelCompleted }, 1)).toBe(false);
  });

  it('unlocks the first lifting-bee level when nothing is completed, and keeps the level after it locked', () => {
    expect(isLevelUnlocked({ starsByLevelIndex: [] }, FIRST_LIFTING_BEE_LEVEL_INDEX)).toBe(true);
    expect(isLevelUnlocked({ starsByLevelIndex: [] }, FIRST_LIFTING_BEE_LEVEL_INDEX + 1)).toBe(false);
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

describe('winCardOffer', () => {
  it('offers the following level, and moves to it by itself 3 seconds after the win', () => {
    expect(winCardOffer(1, 3)).toEqual({
      action: 'openNextLevel',
      nextLevelIndex: 2,
      automaticAfterMilliseconds: 3000,
    });
  });

  it('offers only the level list after the last level, with no automatic move', () => {
    expect(winCardOffer(2, 3)).toEqual({ action: 'openLevelList' });
  });
});

describe('stopwatchText', () => {
  it('shows whole seconds, and 0 only when the time is over', () => {
    expect(stopwatchText(10, false)).toBe('⏱ 10');
    expect(stopwatchText(0.1, false)).toBe('⏱ 1');
  });

  it('shows no number in overtime', () => {
    expect(stopwatchText(0, true)).toBe('⏱');
  });
});
