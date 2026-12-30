import { WORLD_HEIGHT_METERS, WORLD_WIDTH_METERS, type WorldPoint } from './level-definitions';

/** Lengths are in CSS pixels, not in backing-store pixels. */
export type WorldView = { pixelsPerMeter: number; offsetXPixels: number; offsetYPixels: number };

type ScreenPoint = { x: number; y: number };

export function computeWorldView(canvasCssWidth: number, canvasCssHeight: number): WorldView {
  const pixelsPerMeter = Math.min(canvasCssWidth / WORLD_WIDTH_METERS, canvasCssHeight / WORLD_HEIGHT_METERS);
  return {
    pixelsPerMeter,
    offsetXPixels: (canvasCssWidth - WORLD_WIDTH_METERS * pixelsPerMeter) / 2,
    // Bottom-aligned: the extra height of a tall phone goes above the world, where the hud sits.
    // Centering would leave an empty band under the ground.
    offsetYPixels: canvasCssHeight - WORLD_HEIGHT_METERS * pixelsPerMeter,
  };
}

export function worldToScreen(worldView: WorldView, worldPoint: WorldPoint): ScreenPoint {
  return {
    x: worldView.offsetXPixels + worldPoint.x * worldView.pixelsPerMeter,
    y: worldView.offsetYPixels + worldPoint.y * worldView.pixelsPerMeter,
  };
}

export function screenToWorld(worldView: WorldView, screenPoint: ScreenPoint): WorldPoint {
  return {
    x: (screenPoint.x - worldView.offsetXPixels) / worldView.pixelsPerMeter,
    y: (screenPoint.y - worldView.offsetYPixels) / worldView.pixelsPerMeter,
  };
}
