import { describe, expect, it } from 'vitest';
import { parseSavedProgress, progressWithLevelResult } from './saved-progress';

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
    ['zero stars', '{"starsByLevelIndex":[3,0]}'],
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

  it('leaves the progress as it is when earlier levels are missing', () => {
    expect(progressWithLevelResult({ starsByLevelIndex: [] }, 2, 3)).toEqual({ starsByLevelIndex: [] });
  });
});
