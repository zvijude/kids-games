import type { GameSimulation } from './game-simulation';
import { screenToWorld, type WorldView } from './world-view';

export function attachPointerInput(
  canvas: HTMLCanvasElement,
  getWorldView: () => WorldView,
  getGameSimulation: () => GameSimulation,
): void {
  // The stroke keeps the simulation it started on: when the level is restarted with another finger
  // in the middle of a stroke, the rest of that stroke must not leak into the new level.
  let activeStroke: { pointerId: number; gameSimulation: GameSimulation } | null = null;

  function addPointerPosition(gameSimulation: GameSimulation, pointerEvent: PointerEvent): void {
    const canvasBounds = canvas.getBoundingClientRect();
    gameSimulation.tryAddDrawnPoint(
      screenToWorld(getWorldView(), {
        x: pointerEvent.clientX - canvasBounds.left,
        y: pointerEvent.clientY - canvasBounds.top,
      }),
    );
  }

  function finishStroke(pointerEvent: PointerEvent): void {
    if (activeStroke === null || activeStroke.pointerId !== pointerEvent.pointerId) return;
    activeStroke.gameSimulation.finishDrawing();
    activeStroke = null;
  }

  canvas.addEventListener('pointerdown', (pointerEvent) => {
    const gameSimulation = getGameSimulation();
    if (activeStroke !== null || gameSimulation.phase !== 'drawing') return;
    activeStroke = { pointerId: pointerEvent.pointerId, gameSimulation };
    canvas.setPointerCapture(pointerEvent.pointerId);
    addPointerPosition(gameSimulation, pointerEvent);
  });

  canvas.addEventListener('pointermove', (pointerEvent) => {
    if (activeStroke === null || activeStroke.pointerId !== pointerEvent.pointerId) return;
    // Missing in older iOS Safari, and in Chrome when the page is not served over https.
    const coalescedEvents =
      typeof pointerEvent.getCoalescedEvents === 'function' ? pointerEvent.getCoalescedEvents() : [];
    const pointerPositions = coalescedEvents.length > 0 ? coalescedEvents : [pointerEvent];
    for (const pointerPosition of pointerPositions) {
      addPointerPosition(activeStroke.gameSimulation, pointerPosition);
    }
  });

  canvas.addEventListener('pointerup', finishStroke);
  canvas.addEventListener('pointercancel', finishStroke);
}
