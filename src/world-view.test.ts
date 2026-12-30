import { describe, expect, it } from 'vitest';
import { computeWorldView, screenToWorld, worldToScreen } from './world-view';

describe('computeWorldView', () => {
  it('fills a canvas with the exact proportions of the world', () => {
    expect(computeWorldView(360, 640)).toEqual({ pixelsPerMeter: 40, offsetXPixels: 0, offsetYPixels: 0 });
  });

  it('puts the extra height of a tall phone above the world', () => {
    expect(computeWorldView(360, 800)).toEqual({ pixelsPerMeter: 40, offsetXPixels: 0, offsetYPixels: 160 });
  });

  it('centers the world horizontally on a wide canvas', () => {
    expect(computeWorldView(800, 640)).toEqual({ pixelsPerMeter: 40, offsetXPixels: 220, offsetYPixels: 0 });
  });
});

describe('worldToScreen and screenToWorld', () => {
  const tallPhoneView = computeWorldView(360, 800);

  it('maps the world corners to the visible world rectangle', () => {
    expect(worldToScreen(tallPhoneView, { x: 0, y: 0 })).toEqual({ x: 0, y: 160 });
    expect(worldToScreen(tallPhoneView, { x: 9, y: 16 })).toEqual({ x: 360, y: 800 });
  });

  it('returns a touch in the extra height as a point above the world', () => {
    expect(screenToWorld(tallPhoneView, { x: 180, y: 80 })).toEqual({ x: 4.5, y: -2 });
  });

  it('returns the original point after mapping there and back', () => {
    const wideView = computeWorldView(1023, 577);
    const roundTripPoint = screenToWorld(wideView, worldToScreen(wideView, { x: 3.7, y: 11.2 }));
    expect(roundTripPoint.x).toBeCloseTo(3.7);
    expect(roundTripPoint.y).toBeCloseTo(11.2);
  });
});
