import { renderGameFrame } from './game-renderer';
import { GameSimulation, type GamePhase } from './game-simulation';
import { LEVEL_DEFINITIONS } from './level-definitions';
import { levelIndexToOpen, nextLevelIndexAfterWin } from './level-flow';
import { attachPointerInput } from './pointer-input';
import { loadSavedProgress, saveLevelResult } from './saved-progress';
import { starsForInkUsed } from './star-rating';
import { computeWorldView } from './world-view';

const MAX_FRAME_SECONDS = 0.1;
const RESULT_CARD_DELAY_MILLISECONDS = 600;
const MAX_STARS = 3;

export function startGameScreen(canvas: HTMLCanvasElement, hudElement: HTMLElement): void {
  const context = getCanvasContext(canvas);

  const levelLabel = createHudElement('div', 'level-label');
  const restartButton = createHudElement('button', 'restart-button');
  restartButton.type = 'button';
  restartButton.textContent = '↻';
  restartButton.setAttribute('aria-label', 'להתחיל את השלב מחדש');
  const topBar = createHudElement('div', 'top-bar');
  topBar.append(levelLabel, restartButton);

  const drawingHint = createHudElement('div', 'drawing-hint');
  drawingHint.textContent = 'ציירו קו שיגן על הכלב';
  const inkMeterFill = createHudElement('div', 'ink-meter-fill');
  const inkMeter = createHudElement('div', 'ink-meter');
  inkMeter.append(inkMeterFill);
  const drawingPanel = createHudElement('div', 'drawing-panel');
  drawingPanel.append(drawingHint, inkMeter);

  const countdown = createHudElement('div', 'countdown');
  const resultCard = createHudElement('div', 'result-card');
  const resultOverlay = createHudElement('div', 'result-overlay');
  resultOverlay.hidden = true;
  resultOverlay.append(resultCard);

  hudElement.append(topBar, drawingPanel, countdown, resultOverlay);

  let levelIndex = levelIndexToOpen(loadSavedProgress(), LEVEL_DEFINITIONS.length);
  let gameSimulation = createGameSimulation(levelIndex);
  let handledPhase: GamePhase = gameSimulation.phase;
  let resultCardTimeoutId: number | undefined;
  let worldView = computeWorldView(canvas.clientWidth, canvas.clientHeight);
  let previousFrameMilliseconds: number | null = null;

  function openLevel(newLevelIndex: number): void {
    // A restart in the moment between the end of a level and its card must not show the old card.
    window.clearTimeout(resultCardTimeoutId);
    resultOverlay.hidden = true;
    levelIndex = newLevelIndex;
    gameSimulation = createGameSimulation(newLevelIndex);
    handledPhase = gameSimulation.phase;
  }

  function showResultCardAfterDelay(cardContent: HTMLElement[], buttonText: string, levelIndexOnClick: number): void {
    const cardButton = createHudElement('button', 'card-button');
    cardButton.type = 'button';
    cardButton.textContent = buttonText;
    cardButton.addEventListener('click', () => openLevel(levelIndexOnClick));
    resultCardTimeoutId = window.setTimeout(() => {
      resultCard.replaceChildren(...cardContent, cardButton);
      resultOverlay.hidden = false;
    }, RESULT_CARD_DELAY_MILLISECONDS);
  }

  function handleWin(): void {
    const stars = starsForInkUsed(gameSimulation.levelDefinition, gameSimulation.inkUsedMeters);
    saveLevelResult(levelIndex, stars);
    vibrate(60);
    const nextLevelIndex = nextLevelIndexAfterWin(levelIndex, LEVEL_DEFINITIONS.length);
    if (nextLevelIndex === null) {
      const cardTitle = createCardTitle('סיימתם את כל השלבים!');
      showResultCardAfterDelay([createStarsRow(stars), cardTitle], 'לשחק מההתחלה', 0);
    } else {
      showResultCardAfterDelay([createStarsRow(stars)], 'לשלב הבא', nextLevelIndex);
    }
  }

  function handleLoss(): void {
    vibrate([80, 50, 80]);
    showResultCardAfterDelay([createCardTitle('הדבורים עקצו!')], 'לנסות שוב', levelIndex);
  }

  function updateHud(): void {
    setTextIfChanged(levelLabel, `שלב ${levelIndex + 1}`);
    drawingPanel.hidden = gameSimulation.phase !== 'drawing';
    const remainingInkFraction = 1 - gameSimulation.inkUsedMeters / gameSimulation.levelDefinition.inkLimitMeters;
    inkMeterFill.style.transform = `scaleX(${Math.max(0, remainingInkFraction)})`;
    countdown.hidden = gameSimulation.phase !== 'running';
    setTextIfChanged(countdown, String(Math.ceil(gameSimulation.secondsRemaining)));
  }

  function resizeCanvas(): void {
    const devicePixelRatio = window.devicePixelRatio;
    canvas.width = Math.round(canvas.clientWidth * devicePixelRatio);
    canvas.height = Math.round(canvas.clientHeight * devicePixelRatio);
    // Setting the canvas size resets its transform, so the scale is set again after every resize.
    context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    worldView = computeWorldView(canvas.clientWidth, canvas.clientHeight);
  }

  function runFrame(frameMilliseconds: number): void {
    const elapsedSeconds =
      previousFrameMilliseconds === null ? 0 : (frameMilliseconds - previousFrameMilliseconds) / 1000;
    previousFrameMilliseconds = frameMilliseconds;
    // Frames stop while the tab is hidden, so the first one after the return spans the whole absence.
    // Without the cap the level would be played to its end in that single frame.
    gameSimulation.step(Math.min(elapsedSeconds, MAX_FRAME_SECONDS));
    if (gameSimulation.phase !== handledPhase) {
      handledPhase = gameSimulation.phase;
      if (handledPhase === 'won') handleWin();
      if (handledPhase === 'lost') handleLoss();
    }
    updateHud();
    renderGameFrame(context, worldView, gameSimulation);
    requestAnimationFrame(runFrame);
  }

  restartButton.addEventListener('click', () => openLevel(levelIndex));
  // A long press while drawing opens the browser menu on Android and cancels the stroke.
  document.addEventListener('contextmenu', (contextMenuEvent) => contextMenuEvent.preventDefault());
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('orientationchange', resizeCanvas);
  attachPointerInput(
    canvas,
    () => worldView,
    () => gameSimulation,
  );
  resizeCanvas();
  requestAnimationFrame(runFrame);
}

function getCanvasContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('This browser has no 2D canvas');
  return context;
}

function createGameSimulation(levelIndex: number): GameSimulation {
  const levelDefinition = LEVEL_DEFINITIONS[levelIndex];
  if (levelDefinition === undefined) throw new Error(`There is no level with index ${levelIndex}`);
  return new GameSimulation(levelDefinition, Date.now());
}

function createHudElement<TagName extends 'div' | 'button'>(
  tagName: TagName,
  className: string,
): HTMLElementTagNameMap[TagName] {
  const element = document.createElement(tagName);
  element.className = className;
  return element;
}

function createCardTitle(titleText: string): HTMLElement {
  const cardTitle = createHudElement('div', 'card-title');
  cardTitle.textContent = titleText;
  return cardTitle;
}

function createStarsRow(stars: number): HTMLElement {
  const starsRow = createHudElement('div', 'stars-row');
  for (let starNumber = 1; starNumber <= MAX_STARS; starNumber += 1) {
    const isEarned = starNumber <= stars;
    const star = createHudElement('div', isEarned ? 'star-earned' : 'star-missing');
    star.textContent = isEarned ? '⭐' : '☆';
    starsRow.append(star);
  }
  return starsRow;
}

// Runs on every frame: writing the same text again would still make the browser lay the page out again.
function setTextIfChanged(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

function vibrate(vibrationPattern: number | number[]): void {
  // iOS has no vibration.
  if ('vibrate' in navigator) navigator.vibrate(vibrationPattern);
}
