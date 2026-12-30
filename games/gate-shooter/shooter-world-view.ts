import { ROAD_HEIGHT, ROAD_WIDTH } from './stage-plan';

/** Lengths are in CSS pixels, not in backing-store pixels. */
export type ShooterWorldView = { pixelsPerUnit: number; offsetXPixels: number; offsetYPixels: number };

export function computeShooterWorldView(canvasCssWidth: number, canvasCssHeight: number): ShooterWorldView {
  const pixelsPerUnit = Math.min(canvasCssWidth / ROAD_WIDTH, canvasCssHeight / ROAD_HEIGHT);
  return {
    pixelsPerUnit,
    offsetXPixels: (canvasCssWidth - ROAD_WIDTH * pixelsPerUnit) / 2,
    // Bottom-aligned: the squad stands at the same height above the thumb on every phone, and the extra height of a
    // tall phone goes above the road, where the top bar sits.
    offsetYPixels: canvasCssHeight - ROAD_HEIGHT * pixelsPerUnit,
  };
}
