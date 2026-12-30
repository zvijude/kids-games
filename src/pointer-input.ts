import type { GamePhase, GameSimulation } from './game-simulation';
import type { WorldPoint } from './level-definitions';
import { screenToWorld, type WorldView } from './world-view';

/**
 * The simulation also refuses a point only because it is too close to the last one, which happens all the time
 * in a slow stroke. This is a bit more than that distance, so a refusal farther than this is a real obstacle
 * or the end of the level's ink.
 */
const MIN_BLOCKED_DISTANCE_METERS = 0.3;

/** A touch between the buttons of the hud passes through to the canvas and must not start a run by accident. */
export function doesPointerDownStartStroke(
  phase: GamePhase,
  hasActiveStroke: boolean,
  pointerY: number,
  hudBottomY: number,
): boolean {
  return phase === 'drawing' && !hasActiveStroke && pointerY >= hudBottomY;
}

/** lastAcceptedPoint is undefined while the stroke has no point yet. */
export function isStrokeBlocked(
  wasPointAccepted: boolean,
  lastAcceptedPoint: WorldPoint | undefined,
  fingerPoint: WorldPoint,
): boolean {
  if (wasPointAccepted) return false;
  if (lastAcceptedPoint === undefined) return true;
  const distanceFromLine = Math.hypot(fingerPoint.x - lastAcceptedPoint.x, fingerPoint.y - lastAcceptedPoint.y);
  return distanceFromLine >= MIN_BLOCKED_DISTANCE_METERS;
}

/** Returns a function that gives the finger's position while the line cannot follow it, and null otherwise. */
export function attachPointerInput(
  canvas: HTMLCanvasElement,
  getWorldView: () => WorldView,
  getGameSimulation: () => GameSimulation,
  getHudBottomY: () => number,
): () => WorldPoint | null {
  // The stroke keeps the simulation it started on: when the level is restarted with another finger
  // in the middle of a stroke, the rest of that stroke must not leak into the new level.
  let activeStroke: {
    pointerId: number;
    gameSimulation: GameSimulation;
    blockedFingerPoint: WorldPoint | null;
  } | null = null;

  function addPointerPosition(pointerEvent: PointerEvent): void {
    if (activeStroke === null) return;
    const { gameSimulation } = activeStroke;
    const canvasBounds = canvas.getBoundingClientRect();
    const fingerPoint = screenToWorld(getWorldView(), {
      x: pointerEvent.clientX - canvasBounds.left,
      y: pointerEvent.clientY - canvasBounds.top,
    });
    const wasPointAccepted = gameSimulation.tryAddDrawnPoint(fingerPoint);
    const lastAcceptedPoint = gameSimulation.drawnLineWorldPoints().at(-1);
    activeStroke.blockedFingerPoint = isStrokeBlocked(wasPointAccepted, lastAcceptedPoint, fingerPoint)
      ? fingerPoint
      : null;
  }

  function finishStroke(pointerEvent: PointerEvent): void {
    if (activeStroke === null || activeStroke.pointerId !== pointerEvent.pointerId) return;
    const { gameSimulation } = activeStroke;
    activeStroke = null;
    // A tap or a tiny swipe is an accident and must not release the bees.
    if (gameSimulation.canReleaseStroke) gameSimulation.finishDrawing();
    else gameSimulation.cancelDrawing();
  }

  canvas.addEventListener('pointerdown', (pointerEvent) => {
    const gameSimulation = getGameSimulation();
    const hasActiveStroke = activeStroke !== null;
    if (!doesPointerDownStartStroke(gameSimulation.phase, hasActiveStroke, pointerEvent.clientY, getHudBottomY())) {
      return;
    }
    activeStroke = { pointerId: pointerEvent.pointerId, gameSimulation, blockedFingerPoint: null };
    canvas.setPointerCapture(pointerEvent.pointerId);
    addPointerPosition(pointerEvent);
  });

  canvas.addEventListener('pointermove', (pointerEvent) => {
    if (activeStroke === null || activeStroke.pointerId !== pointerEvent.pointerId) return;
    // Missing in older iOS Safari, and in Chrome when the page is not served over https.
    const coalescedEvents =
      typeof pointerEvent.getCoalescedEvents === 'function' ? pointerEvent.getCoalescedEvents() : [];
    const pointerPositions = coalescedEvents.length > 0 ? coalescedEvents : [pointerEvent];
    for (const pointerPosition of pointerPositions) {
      addPointerPosition(pointerPosition);
    }
  });

  canvas.addEventListener('pointerup', finishStroke);
  canvas.addEventListener('pointercancel', finishStroke);

  return () =>
    activeStroke !== null && activeStroke.gameSimulation === getGameSimulation()
      ? activeStroke.blockedFingerPoint
      : null;
}
