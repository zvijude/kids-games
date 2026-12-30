import { describe, expect, it } from 'vitest';
import { readSceneRequest } from './scene-request';

describe('readSceneRequest', () => {
  it('runs with 500 zombies when the address says nothing', () => {
    expect(readSceneRequest('?look')).toMatchObject({ zombieCount: 500, frozenSeconds: null });
  });

  it('takes the number of zombies, the moment to freeze at and the place of the squad', () => {
    expect(readSceneRequest('?look&zombies=800&seconds=7.5&squadX=-2')).toEqual({
      zombieCount: 800,
      frozenSeconds: 7.5,
      squadX: -2,
    });
  });

  it('falls back when a value is not a number, and keeps the number of zombies drawable', () => {
    expect(readSceneRequest('?look&zombies=many&seconds=')).toMatchObject({ zombieCount: 500, frozenSeconds: null });
    expect(readSceneRequest('?look&zombies=999999').zombieCount).toBe(3000);
    expect(readSceneRequest('?look&zombies=0').zombieCount).toBe(1);
  });
});
