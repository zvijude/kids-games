export type BridgeDragActions = {
  touch(): void;
  /** How far along the road's width the finger asks the soldier to move from where he was asked to be. */
  dragSoldier(roadUnits: number): void;
};

/** The soldier moves by exactly as much as the finger does, wherever on the screen the finger is. */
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
    actions.dragSoldier((event.clientX - finger.x) * roadUnitsPerCssPixel());
    finger.x = event.clientX;
  });
  const release = (event: PointerEvent): void => {
    if (finger?.pointerId === event.pointerId) finger = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
}
