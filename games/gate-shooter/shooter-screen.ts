import { addFeedbackEffects, createShooterEffects } from './shooter-effects';
import { renderShooterFrame } from './shooter-renderer';
import { loadShooterSavedProgress, saveStageReached } from './shooter-saved-progress';
import { ShooterSimulation, type ShooterPhase } from './shooter-simulation';
import { computeShooterWorldView } from './shooter-world-view';
import { attachSquadDragInput } from './squad-drag-input';
import {
  continuationAfterStage,
  doesStageStartByItself,
  lossLineText,
  stageNumberToOpen,
  WIN_CARD_DELAY_MILLISECONDS,
  type StageOpeningReason,
} from './stage-flow';
import { generateStagePlan } from './stage-generator';

const MAX_FRAME_SECONDS = 0.1;
const WIN_VIBRATION_PATTERN = [40, 60, 90];
const LOSS_VIBRATION_PATTERN = [220];

export function startShooterScreen(canvas: HTMLCanvasElement, hudElement: HTMLElement): void {
  const context = getCanvasContext(canvas);

  const stageLabel = createDiv('stage-label');
  const restartButton = createButton('restart-button', '↻');
  restartButton.setAttribute('aria-label', 'להתחיל את השלב מחדש');
  const topBar = createDiv('top-bar');
  topBar.append(stageLabel, restartButton);

  const lossLine = createDiv('loss-line');
  const winTitle = createDiv('win-title');
  winTitle.textContent = 'ניצחון!';
  const nextStageButton = createButton('next-stage-button', 'לשלב הבא');
  const winCard = createDiv('win-card');
  winCard.append(winTitle, nextStageButton);
  const dragHint = createDiv('drag-hint');
  dragHint.textContent = 'גררו ימינה ושמאלה';

  hudElement.append(topBar, lossLine, winCard, dragHint);

  let stageNumber = stageNumberToOpen(loadShooterSavedProgress());
  let simulation = createSimulation(stageNumber);
  let effects = createShooterEffects();
  let handledPhase: ShooterPhase = simulation.phase;
  let winCardTimeoutId: number | undefined;
  let continuationTimeoutId: number | undefined;
  let worldView = computeShooterWorldView(canvas.clientWidth, canvas.clientHeight);
  let previousFrameMilliseconds: number | null = null;

  function openStage(newStageNumber: number, openingReason: StageOpeningReason): void {
    // Whatever was to come after the end of the previous stage is off.
    window.clearTimeout(winCardTimeoutId);
    window.clearTimeout(continuationTimeoutId);
    winCard.hidden = true;
    lossLine.hidden = true;
    stageNumber = newStageNumber;
    stageLabel.textContent = `שלב ${newStageNumber}`;
    simulation = createSimulation(newStageNumber);
    effects = createShooterEffects();
    if (doesStageStartByItself(openingReason)) simulation.start();
    handledPhase = simulation.phase;
  }

  function handleStageEnd(result: 'won' | 'lost'): void {
    const continuation = continuationAfterStage(stageNumber, result);
    if (result === 'won') {
      saveStageReached(continuation.stageNumber);
      winCardTimeoutId = window.setTimeout(() => {
        winCard.hidden = false;
      }, WIN_CARD_DELAY_MILLISECONDS);
      vibrate(WIN_VIBRATION_PATTERN);
    } else {
      if (simulation.lossCause !== null) {
        lossLine.textContent = lossLineText(simulation.lossCause);
        lossLine.hidden = false;
      }
      vibrate(LOSS_VIBRATION_PATTERN);
    }
    continuationTimeoutId = window.setTimeout(
      () => openStage(continuation.stageNumber, continuation.openingReason),
      continuation.afterMilliseconds,
    );
  }

  function resizeCanvas(): void {
    const devicePixelRatio = window.devicePixelRatio;
    canvas.width = Math.round(canvas.clientWidth * devicePixelRatio);
    canvas.height = Math.round(canvas.clientHeight * devicePixelRatio);
    // Setting the canvas size resets its transform, so the scale is set again after every resize.
    context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    worldView = computeShooterWorldView(canvas.clientWidth, canvas.clientHeight);
  }

  function runFrame(frameMilliseconds: number): void {
    const elapsedSeconds =
      previousFrameMilliseconds === null ? 0 : (frameMilliseconds - previousFrameMilliseconds) / 1000;
    previousFrameMilliseconds = frameMilliseconds;
    const timeSeconds = frameMilliseconds / 1000;
    // Frames stop while the tab is hidden, so the first one after the return spans the whole absence.
    // Without the cap the stage would be played to its end in that single frame.
    simulation.step(Math.min(elapsedSeconds, MAX_FRAME_SECONDS));
    addFeedbackEffects(effects, simulation.takeFeedback(), timeSeconds);
    effects.pushedRoadEdge = getPushedRoadEdge();
    if (simulation.phase !== handledPhase) {
      handledPhase = simulation.phase;
      if (handledPhase === 'won' || handledPhase === 'lost') handleStageEnd(handledPhase);
    }
    dragHint.hidden = simulation.phase !== 'waiting';
    renderShooterFrame(context, worldView, simulation, effects, timeSeconds);
    requestAnimationFrame(runFrame);
  }

  restartButton.addEventListener('click', () => openStage(stageNumber, 'restartButton'));
  nextStageButton.addEventListener('click', () => openStage(stageNumber + 1, 'previousStageWon'));
  // A long press while dragging opens the browser menu on Android and cancels the drag.
  document.addEventListener('contextmenu', (contextMenuEvent) => contextMenuEvent.preventDefault());
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('orientationchange', resizeCanvas);
  const getPushedRoadEdge = attachSquadDragInput(
    canvas,
    () => worldView,
    () => simulation,
    () => topBar.getBoundingClientRect().bottom,
  );
  openStage(stageNumber, 'pageLoad');
  resizeCanvas();
  requestAnimationFrame(runFrame);
}

function getCanvasContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('This browser has no 2D canvas');
  return context;
}

function createSimulation(stageNumber: number): ShooterSimulation {
  return new ShooterSimulation(generateStagePlan(stageNumber), stageNumber);
}

function createDiv(className: string): HTMLDivElement {
  const divElement = document.createElement('div');
  divElement.className = className;
  return divElement;
}

function createButton(className: string, buttonText: string): HTMLButtonElement {
  const buttonElement = document.createElement('button');
  buttonElement.type = 'button';
  buttonElement.className = className;
  buttonElement.textContent = buttonText;
  return buttonElement;
}

function vibrate(vibrationPattern: number[]): void {
  // iOS has no vibration.
  if ('vibrate' in navigator) navigator.vibrate(vibrationPattern);
}
