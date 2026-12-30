import { createBridgeRenderer } from './bridge-renderer';
import { createDemoDriver, type DemoDriver } from './demo-driver';
import { loadSceneModels } from './scene-models';
import { readSceneRequest } from './scene-request';
import { createSceneStatus } from './scene-status';

/** Above 1, so that a thumb crosses the whole bridge without crossing the whole screen. */
const DRAG_GAIN = 1.25;
/** After the page was in the background the demo goes on from where it was, and does not catch up. */
const LONGEST_FRAME_SECONDS = 0.1;

export async function startBridgeScene(canvas: HTMLCanvasElement, hudElement: HTMLElement): Promise<void> {
  const status = createSceneStatus(hudElement);
  status.showLoading();
  const request = readSceneRequest(window.location.search);
  const driver = createDemoDriver(request.zombieCount, request.squadX);
  const models = await loadSceneModels().catch((error: unknown) => {
    status.showFailure();
    throw error;
  });
  const renderer = createBridgeRenderer(canvas, models, driver.view);
  const fitToScreen = (): void => renderer.resize(window.innerWidth, window.innerHeight);
  fitToScreen();
  window.addEventListener('resize', fitToScreen);

  if (request.frozenSeconds !== null) {
    const { frozenSeconds } = request;
    driver.advance(frozenSeconds);
    const drawFrozen = (): void => {
      renderer.draw(driver.view, frozenSeconds);
      status.showFrozen(request.zombieCount, renderer.drawCalls());
    };
    window.addEventListener('resize', drawFrozen);
    requestAnimationFrame(drawFrozen);
    return;
  }

  attachDragging(canvas, driver, renderer.roadUnitsPerCssPixel);
  let seconds = 0;
  let previousTime: number | null = null;
  const drawNextFrame = (time: number): void => {
    requestAnimationFrame(drawNextFrame);
    const frameSeconds = previousTime === null ? 0 : (time - previousTime) / 1000;
    previousTime = time;
    const demoSeconds = Math.min(LONGEST_FRAME_SECONDS, frameSeconds);
    seconds += demoSeconds;
    driver.advance(demoSeconds);
    renderer.draw(driver.view, seconds);
    status.countFrame(frameSeconds, request.zombieCount, renderer.drawCalls());
  };
  requestAnimationFrame(drawNextFrame);
}

function attachDragging(canvas: HTMLCanvasElement, driver: DemoDriver, roadUnitsPerCssPixel: () => number): void {
  let finger: { pointerId: number; x: number } | null = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (finger !== null) return;
    finger = { pointerId: event.pointerId, x: event.clientX };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (finger?.pointerId !== event.pointerId) return;
    driver.moveSquad(driver.squadX + (event.clientX - finger.x) * roadUnitsPerCssPixel() * DRAG_GAIN);
    finger.x = event.clientX;
  });
  const release = (event: PointerEvent): void => {
    if (finger?.pointerId === event.pointerId) finger = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
}
