/** Above 1, so that a thumb crosses the whole bridge without crossing the whole screen. */
const DRAG_GAIN = 1.25;

export type BridgeDragActions = {
  touch(): void;
  /** How far along the road's width the finger asks the squad to move from where it was asked to be. */
  dragSquad(roadUnits: number): void;
};

/** The squad moves by as much as the finger does, wherever on the screen the finger is. */
export function attachBridgeDragInput(
  canvas: HTMLCanvasElement,
  roadUnitsPerCssPixel: () => number,
  actions: BridgeDragActions,
): void {
  let finger: { pointerId: number; x: number } | null = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (finger !== null) return;
    finger = { pointerId: event.pointerId, x: event.clientX };
    canvas.setPointerCapture(event.pointerId);
    actions.touch();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (finger?.pointerId !== event.pointerId) return;
    actions.dragSquad((event.clientX - finger.x) * roadUnitsPerCssPixel() * DRAG_GAIN);
    finger.x = event.clientX;
  });
  const release = (event: PointerEvent): void => {
    if (finger?.pointerId === event.pointerId) finger = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
}
