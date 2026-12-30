import { describe, expect, it } from 'vitest';
import { doesPointerDownStartStroke, isStrokeBlocked } from './pointer-input';

describe('doesPointerDownStartStroke', () => {
  it('starts a stroke below the hud', () => {
    expect(doesPointerDownStartStroke('drawing', false, 87, 86)).toBe(true);
  });

  it('ignores a touch on the hud', () => {
    expect(doesPointerDownStartStroke('drawing', false, 40, 86)).toBe(false);
  });

  it('ignores a second finger', () => {
    expect(doesPointerDownStartStroke('drawing', true, 400, 86)).toBe(false);
  });

  it.each(['running', 'won', 'lost'] as const)('ignores a touch when the level is %s', (phase) => {
    expect(doesPointerDownStartStroke(phase, false, 400, 86)).toBe(false);
  });
});

describe('isStrokeBlocked', () => {
  const lastAcceptedPoint = { x: 4, y: 8 };

  it('is not blocked after an accepted point', () => {
    expect(isStrokeBlocked(true, { x: 5, y: 8 }, { x: 5, y: 8 })).toBe(false);
  });

  it('is not blocked by a point refused only for being close to the last one', () => {
    expect(isStrokeBlocked(false, lastAcceptedPoint, { x: 4.24, y: 8 })).toBe(false);
  });

  it('is blocked when the finger is away from the line and its point is refused', () => {
    expect(isStrokeBlocked(false, lastAcceptedPoint, { x: 5, y: 8 })).toBe(true);
  });

  it('is blocked when the first point of the stroke is refused', () => {
    expect(isStrokeBlocked(false, undefined, { x: 5, y: 8 })).toBe(true);
  });
});
