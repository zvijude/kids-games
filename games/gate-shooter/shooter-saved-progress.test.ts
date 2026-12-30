import { describe, expect, it } from 'vitest';
import { parseShooterSavedProgress, progressWithStageReached } from './shooter-saved-progress';

describe('parseShooterSavedProgress', () => {
  it('reads valid progress', () => {
    expect(parseShooterSavedProgress('{"highestStageReached":17}')).toEqual({ highestStageReached: 17 });
  });

  it.each([
    ['nothing saved', null],
    ['empty text', ''],
    ['invalid JSON', '{"highestStageReached":4'],
    ['JSON null', 'null'],
    ['a bare number', '4'],
    ['a missing field', '{}'],
    ['a stage that is not a number', '{"highestStageReached":"4"}'],
    ['stage zero', '{"highestStageReached":0}'],
    ['a fraction of a stage', '{"highestStageReached":2.5}'],
    ['a number too large to count with', '{"highestStageReached":1e300}'],
  ])('starts from stage 1 for %s', (_caseName, rawText) => {
    expect(parseShooterSavedProgress(rawText)).toEqual({ highestStageReached: 1 });
  });
});

describe('progressWithStageReached', () => {
  it('moves forward to a stage reached for the first time', () => {
    expect(progressWithStageReached({ highestStageReached: 3 }, 4)).toEqual({ highestStageReached: 4 });
  });

  it('never moves back', () => {
    expect(progressWithStageReached({ highestStageReached: 9 }, 4)).toEqual({ highestStageReached: 9 });
  });
});
