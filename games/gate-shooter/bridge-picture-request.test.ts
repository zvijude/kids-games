import { describe, expect, it } from 'vitest';
import { readBridgePictureRequest } from './bridge-picture-request';

describe('readBridgePictureRequest', () => {
  it('reads the stage and the moment', () => {
    expect(readBridgePictureRequest('?stage=4&seconds=7.5')).toEqual({
      stageNumber: 4,
      seconds: 7.5,
      bossKind: null,
    });
    expect(readBridgePictureRequest('?stage=1&seconds=0')).toEqual({ stageNumber: 1, seconds: 0, bossKind: null });
  });

  it.each(['brute', 'charger', 'thrower'])('reads the kind of the bosses: %s', (bossKind) => {
    expect(readBridgePictureRequest(`?stage=4&seconds=7&boss=${bossKind}`)).toEqual({
      stageNumber: 4,
      seconds: 7,
      bossKind,
    });
  });

  it.each([
    '',
    '?stage=4',
    '?seconds=3',
    '?stage=0&seconds=3',
    '?stage=2.5&seconds=3',
    '?stage=2&seconds=-1',
    '?stage=2&seconds=x',
    '?stage=2&seconds=3&boss=giant',
  ])('opens the game for %j', (search) => {
    expect(readBridgePictureRequest(search)).toBeNull();
  });
});
