import { attachBridgeDragInput } from './bridge-drag-input';
import { createWarmUpWorldView } from './bridge-game/warm-up-world-view';
import { createBridgeHud, showLoadFailure } from './bridge-hud';
import { bridgeHudStateOf } from './bridge-hud-state';
import { readBridgePictureRequest, type BridgePictureRequest } from './bridge-picture-request';
import { createBridgeRenderer, type BridgeRenderer } from './bridge-scene/bridge-renderer';
import { loadSceneModels } from './bridge-scene/scene-models';
import { createPixelRatioWatch, watchFrameTime, type PixelRatioWatch } from './pixel-ratio-watch';
import { loadShooterSavedProgress, saveStageReached } from './shooter-saved-progress';
import { continuationAfterStage, stageNumberToOpen, type StageResult } from './stage-flow';
import { StageSession } from './stage-session';

/** Frames stop while the page is hidden; without the cap the first one after the return would play the whole absence. */
const LONGEST_FRAME_SECONDS = 0.1;
const VIBRATION_BY_RESULT: Record<StageResult, number[]> = { won: [40, 60, 90], lost: [220] };

export async function startBridgeScreen(canvas: HTMLCanvasElement, hudElement: HTMLElement): Promise<void> {
  // A long press while dragging opens the browser menu on Android and cancels the drag.
  document.addEventListener('contextmenu', (event) => event.preventDefault());
  // A phone may take the graphics memory from a page in the background. The pictures of the characters are drawn only
  // once, into that memory, so the page starts again; the stage that was reached is saved.
  canvas.addEventListener('webglcontextrestored', () => window.location.reload());
  try {
    const renderer = createBridgeRenderer(canvas, await loadSceneModels());
    const pixelRatioWatch = createPixelRatioWatch(window.devicePixelRatio);
    renderer.setPixelRatio(pixelRatioWatch.pixelRatio);
    const fitToScreen = (): void => renderer.resize(window.innerWidth, window.innerHeight);
    fitToScreen();
    window.addEventListener('resize', fitToScreen);
    const pictureRequest = readBridgePictureRequest(window.location.search);
    if (pictureRequest === null) playStages(canvas, hudElement, renderer, pixelRatioWatch);
    else await showPicture(hudElement, renderer, pictureRequest);
  } catch (error) {
    showLoadFailure(hudElement, () => window.location.reload());
    throw error;
  }
}

function playStages(
  canvas: HTMLCanvasElement,
  hudElement: HTMLElement,
  renderer: BridgeRenderer,
  pixelRatioWatch: PixelRatioWatch,
): void {
  const session = new StageSession(stageNumberToOpen(loadShooterSavedProgress()), Math.random);
  const hud = createBridgeHud(hudElement, {
    restart: () => session.restart(),
    openNextStage: () => session.openNextStage(),
  });
  attachBridgeDragInput(canvas, renderer.roadUnitsPerCssPixel, session);

  let sceneSeconds = 0;
  let previousMilliseconds: number | null = null;
  const runFrame = (milliseconds: number): void => {
    requestAnimationFrame(runFrame);
    const isFirstFrame = previousMilliseconds === null;
    const elapsedSeconds = previousMilliseconds === null ? 0 : (milliseconds - previousMilliseconds) / 1000;
    previousMilliseconds = milliseconds;
    const frameSeconds = Math.min(LONGEST_FRAME_SECONDS, elapsedSeconds);
    sceneSeconds += frameSeconds;
    const result = session.advance(frameSeconds);
    if (result === 'won') saveStageReached(continuationAfterStage(session.stageNumber, result).stageNumber);
    if (result !== null) vibrate(VIBRATION_BY_RESULT[result]);
    if (watchFrameTime(pixelRatioWatch, elapsedSeconds)) renderer.setPixelRatio(pixelRatioWatch.pixelRatio);
    // The browser shows only what the canvas holds when this function ends, so the warm-up, covered here by the real
    // picture, is never seen.
    // Twice: in its very first frame three.js draws the shadows before it has counted the lights that throw them, and
    // builds all the shadow programs again in the second one. What is not in that second frame would be built, and
    // freeze the picture, when it first comes down the road.
    if (isFirstFrame) for (let time = 0; time < 2; time++) renderer.draw(createWarmUpWorldView(), 0);
    renderer.draw(session.readDrawnView(), sceneSeconds);
    hud.show(bridgeHudStateOf(session));
    if (isFirstFrame) markSceneReady(renderer);
  };
  requestAnimationFrame(runFrame);
}

async function showPicture(
  hudElement: HTMLElement,
  renderer: BridgeRenderer,
  request: BridgePictureRequest,
): Promise<void> {
  // Loaded only here: the players that play by themselves are no part of the game.
  const { playUntilPicture } = await import('./bridge-picture');
  const picture = playUntilPicture(request);
  createBridgeHud(hudElement, { restart() {}, openNextStage() {} }).show(bridgeHudStateOf(picture));
  const drawPicture = (): void => {
    renderer.draw(picture.simulation.view, request.seconds);
    markSceneReady(renderer);
  };
  window.addEventListener('resize', drawPicture);
  requestAnimationFrame(drawPicture);
}

/** tools/take-scene-screenshots.mjs waits for these marks on the html element. */
function markSceneReady(renderer: BridgeRenderer): void {
  const { dataset } = document.documentElement;
  dataset.sceneState = 'ready';
  dataset.drawCalls = String(renderer.drawCalls());
}

function vibrate(vibrationPattern: number[]): void {
  // iOS has no vibration.
  if ('vibrate' in navigator) navigator.vibrate(vibrationPattern);
}
