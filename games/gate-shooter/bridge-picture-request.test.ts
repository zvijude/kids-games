import { describe, expect, it } from 'vitest';
import { readBridgePictureRequest } from './bridge-picture-request';

describe('readBridgePictureRequest', () => {
  it('reads the stage and the moment', () => {
    expect(readBridgePictureRequest('?stage=4&seconds=7.5')).toEqual({ stageNumber: 4, seconds: 7.5 });
    expect(readBridgePictureRequest('?stage=1&seconds=0')).toEqual({ stageNumber: 1, seconds: 0 });
  });

  it.each(['', '?stage=4', '?seconds=3', '?stage=0&seconds=3', '?stage=2.5&seconds=3', '?stage=2&seconds=-1', '?stage=2&seconds=x'])(
    'opens the game for %j',
    (search) => {
      expect(readBridgePictureRequest(search)).toBeNull();
    },
  );
});
