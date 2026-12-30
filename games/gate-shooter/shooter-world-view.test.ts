import { describe, expect, it } from 'vitest';
import { computeShooterWorldView } from './shooter-world-view';

describe('computeShooterWorldView', () => {
  it('fills a canvas with the exact proportions of the road', () => {
    expect(computeShooterWorldView(360, 640)).toEqual({ pixelsPerUnit: 40, offsetXPixels: 0, offsetYPixels: 0 });
  });

  it('puts the extra height of a tall phone above the road', () => {
    expect(computeShooterWorldView(360, 800)).toEqual({ pixelsPerUnit: 40, offsetXPixels: 0, offsetYPixels: 160 });
  });

  it('centers the road on a wide canvas', () => {
    expect(computeShooterWorldView(800, 640)).toEqual({ pixelsPerUnit: 40, offsetXPixels: 220, offsetYPixels: 0 });
  });
});
