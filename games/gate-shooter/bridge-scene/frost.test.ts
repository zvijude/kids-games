import { describe, expect, it } from 'vitest';
import { HIDDEN_FAR_Z, SOLDIER_Z } from './bridge-layout';
import { FREEZE_SECONDS } from './bridge-world-view';
import { frostAt, ICE_BREAKING_SECONDS, iceBreakingShare, trembleAside } from './frost';

describe('the frost on the enemies', () => {
  it('is not there without a freeze, and runs from the soldier to the far end at its start', () => {
    expect(frostAt({ secondsLeft: 0 }, -10)).toBe(0);
    expect(frostAt({ secondsLeft: FREEZE_SECONDS }, -10)).toBe(0);
    const soon = { secondsLeft: FREEZE_SECONDS - 0.15 };
    expect(frostAt(soon, SOLDIER_Z - 10)).toBe(1);
    expect(frostAt(soon, HIDDEN_FAR_Z)).toBe(0);
  });

  it('covers the whole road and stands still until the last second', () => {
    for (const secondsLeft of [FREEZE_SECONDS - 0.5, ICE_BREAKING_SECONDS]) {
      for (const z of [0, -30, HIDDEN_FAR_Z]) expect(frostAt({ secondsLeft }, z)).toBe(1);
      expect(Math.abs(trembleAside({ secondsLeft }, 0.3))).toBe(0);
    }
  });

  it('blinks and trembles more and more in the last second', () => {
    const moments = Array.from({ length: 60 }, (_, index) => ({ secondsLeft: 1 - (index + 1) / 61 }));
    const halves = [moments.slice(0, 30), moments.slice(30)];
    const [least, most] = [halves.map((half) => Math.min(...half.map((freeze) => frostAt(freeze, -20)))),
      halves.map((half) => Math.max(...half.map((freeze) => Math.abs(trembleAside(freeze, 0.3)))))];
    expect(least[1]).toBeLessThan(least[0]!);
    expect(least[1]).toBeLessThan(0.5);
    expect(most[1]).toBeGreaterThan(most[0]!);
    expect(iceBreakingShare({ secondsLeft: 0.01 })).toBeCloseTo(0.99, 5);
  });
});
