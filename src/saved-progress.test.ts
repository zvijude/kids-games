import { describe, expect, it } from 'vitest';
import { isLevelCompleted, parseSavedProgress, progressWithLevelResult } from './saved-progress';

describe('parseSavedProgress', () => {
  it('reads valid progress', () => {
    expect(parseSavedProgress('{"starsByLevelIndex":[3,1,2]}')).toEqual({ starsByLevelIndex: [3, 1, 2] });
  });

  it.each([
    ['nothing saved', null],
    ['empty text', ''],
    ['invalid JSON', '{"starsByLevelIndex":[3'],
    ['JSON null', 'null'],
    ['a bare array', '[3,1]'],
    ['a missing field', '{}'],
    ['a field that is not an array', '{"starsByLevelIndex":"321"}'],
    ['a star that is not a number', '{"starsByLevelIndex":[3,"2"]}'],
    ['a null star', '{"starsByLevelIndex":[null,2]}'],
    ['a negative star', '{"starsByLevelIndex":[3,-1]}'],
    ['more than three stars', '{"starsByLevelIndex":[4]}'],
    ['a fraction of a star', '{"starsByLevelIndex":[1.5]}'],
  ])('returns empty progress for %s', (_caseName, rawText) => {
    expect(parseSavedProgress(rawText)).toEqual({ starsByLevelIndex: [] });
  });
});

describe('progressWithLevelResult', () => {
  it('adds the result of a level completed for the first time', () => {
    expect(progressWithLevelResult({ starsByLevelIndex: [3] }, 1, 2)).toEqual({ starsByLevelIndex: [3, 2] });
  });

  it('replaces a worse result', () => {
    expect(progressWithLevelResult({ starsByLevelIndex: [1, 2] }, 0, 3)).toEqual({ starsByLevelIndex: [3, 2] });
  });

  it('keeps a better result', () => {
    expect(progressWithLevelResult({ starsByLevelIndex: [3, 2] }, 0, 1)).toEqual({ starsByLevelIndex: [3, 2] });
  });

  it('marks the levels before it as not completed when they are missing', () => {
    expect(progressWithLevelResult({ starsByLevelIndex: [2] }, 3, 3)).toEqual({ starsByLevelIndex: [2, 0, 0, 3] });
  });

  it('completes a level that was saved as not completed', () => {
    expect(progressWithLevelResult({ starsByLevelIndex: [2, 0, 0, 3] }, 1, 1)).toEqual({
      starsByLevelIndex: [2, 1, 0, 3],
    });
  });

  it('saves progress that is read back as it was', () => {
    const savedProgress = progressWithLevelResult({ starsByLevelIndex: [] }, 2, 3);
    expect(parseSavedProgress(JSON.stringify(savedProgress))).toEqual(savedProgress);
  });
});

describe('isLevelCompleted', () => {
  it('tells a completed level from one saved as not completed and from one never reached', () => {
    const savedProgress = { starsByLevelIndex: [2, 0, 3] };
    expect([0, 1, 2, 3].map((levelIndex) => isLevelCompleted(savedProgress, levelIndex))).toEqual([
      true,
      false,
      true,
      false,
    ]);
  });
});
