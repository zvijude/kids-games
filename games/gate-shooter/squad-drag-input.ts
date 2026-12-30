import type { ShooterPhase, ShooterSimulation } from './shooter-simulation';
import type { ShooterWorldView } from './shooter-world-view';

/** Above 1, so that a thumb crosses the whole road without crossing the whole screen. */
const DRAG_GAIN = 1.25;

export type RoadEdge = 'left' | 'right';

/** A touch between the parts of the top bar passes through to the canvas and must not start the stage by accident. */
export function doesPointerDownStartDrag(hasActiveDrag: boolean, pointerY: number, topBarBottomY: number): boolean {
  return !hasActiveDrag && pointerY >= topBarBottomY;
}

/**
 * A finger that stays down through a win or a loss goes on steering in the stage that starts by itself. A stage that
 * waits was opened by the restart button, and only a new touch may start it.
 */
export function doesHeldFingerSteer(isSameStageAsTouch: boolean, phase: ShooterPhase): boolean {
  return isSameStageAsTouch || phase !== 'waiting';
}

/**
 * Always from the simulation's own target and never from a sum kept here: such a sum would run past the rail with the
 * finger, and the way back would first have to undo it without the squad moving.
 */
export function draggedTargetX(targetX: number, deltaPixels: number, pixelsPerUnit: number): number {
  return targetX + (deltaPixels * DRAG_GAIN) / pixelsPerUnit;
}

/** The edge the finger pushes past: the simulation stopped the target there, short of what was asked. */
export function pushedRoadEdge(requestedTargetX: number, acceptedTargetX: number): RoadEdge | null {
  if (requestedTargetX < acceptedTargetX) return 'left';
  if (requestedTargetX > acceptedTargetX) return 'right';
  return null;
}

/** Returns a function that gives the road edge the finger is pushing past at the moment, or null. */
export function attachSquadDragInput(
  canvas: HTMLCanvasElement,
  getWorldView: () => ShooterWorldView,
  getSimulation: () => ShooterSimulation,
  getTopBarBottomY: () => number,
): () => RoadEdge | null {
  let activeDrag: {
    pointerId: number;
    simulation: ShooterSimulation;
    pointerX: number;
    pushedEdge: RoadEdge | null;
  } | null = null;

  function followPointer(pointerX: number): void {
    if (activeDrag === null) return;
    const deltaPixels = pointerX - activeDrag.pointerX;
    // A finger that rests or moves only up and down still pushes past the edge it pushed before.
    if (deltaPixels === 0) return;
    activeDrag.pointerX = pointerX;
    const { simulation } = activeDrag;
    const requestedTargetX = draggedTargetX(simulation.targetX, deltaPixels, getWorldView().pixelsPerUnit);
    simulation.moveTarget(requestedTargetX);
    activeDrag.pushedEdge = pushedRoadEdge(requestedTargetX, simulation.targetX);
  }

  function endDrag(pointerEvent: PointerEvent): void {
    if (activeDrag?.pointerId === pointerEvent.pointerId) activeDrag = null;
  }

  canvas.addEventListener('pointerdown', (pointerEvent) => {
    if (!doesPointerDownStartDrag(activeDrag !== null, pointerEvent.clientY, getTopBarBottomY())) return;
    const simulation = getSimulation();
    activeDrag = {
      pointerId: pointerEvent.pointerId,
      simulation,
      pointerX: pointerEvent.clientX,
      pushedEdge: null,
    };
    canvas.setPointerCapture(pointerEvent.pointerId);
    simulation.start();
  });

  canvas.addEventListener('pointermove', (pointerEvent) => {
    if (activeDrag === null || activeDrag.pointerId !== pointerEvent.pointerId) return;
    const simulation = getSimulation();
    if (!doesHeldFingerSteer(activeDrag.simulation === simulation, simulation.phase)) {
      activeDrag = null;
      return;
    }
    activeDrag.simulation = simulation;
    // Missing in older iOS Safari, and in Chrome when the page is not served over https.
    const coalescedEvents =
      typeof pointerEvent.getCoalescedEvents === 'function' ? pointerEvent.getCoalescedEvents() : [];
    const pointerPositions = coalescedEvents.length > 0 ? coalescedEvents : [pointerEvent];
    for (const pointerPosition of pointerPositions) followPointer(pointerPosition.clientX);
  });

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  return () => (activeDrag === null ? null : activeDrag.pushedEdge);
}
