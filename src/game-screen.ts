import { LEVEL_DEFINITIONS } from './all-levels';
import { renderGameFrame } from './game-renderer';
import { GameSimulation, type GamePhase } from './game-simulation';
import { levelIndexToOpen, lossBannerText, stopwatchText, winCardOffer, winCardSide } from './level-flow';
import { createStarsRow, showLevelListScreen } from './level-list-screen';
import { attachPointerInput } from './pointer-input';
import { loadSavedProgress, saveLevelResult } from './saved-progress';
import {
  starsForInkUsed,
  THREE_STAR_REMAINING_INK_FRACTION,
  TWO_STAR_REMAINING_INK_FRACTION,
} from './star-rating';
import { computeWorldView, worldToScreen } from './world-view';

const MAX_FRAME_SECONDS = 0.1;
const WIN_CARD_DELAY_MILLISECONDS = 600;
const RESTART_AFTER_LOSS_DELAY_MILLISECONDS = 600;
/**
 * Where the stars sit on the ink bar, as the fraction of the star ink budget left below which each one is lost.
 * The first is at the empty end and is never lost: every win earns it, however long the line is.
 */
const INK_STAR_FRACTIONS = [0, TWO_STAR_REMAINING_INK_FRACTION, THREE_STAR_REMAINING_INK_FRACTION];

export function startGameScreen(
  canvas: HTMLCanvasElement,
  hudElement: HTMLElement,
  levelListElement: HTMLElement,
): void {
  const context = getCanvasContext(canvas);

  const levelListButton = createButton('round-button', '☰');
  levelListButton.setAttribute('aria-label', 'רשימת השלבים');
  const levelLabel = createDiv('level-label');
  const restartButton = createButton('round-button', '↻');
  restartButton.setAttribute('aria-label', 'להתחיל את השלב מחדש');
  const topBar = createDiv('top-bar');
  topBar.append(levelListButton, levelLabel, restartButton);

  const inkBarFill = createDiv('ink-bar-fill');
  const inkBar = createDiv('ink-bar');
  inkBar.append(inkBarFill);
  const inkStars = INK_STAR_FRACTIONS.map((inkFraction) => {
    const starElement = createDiv('ink-star');
    starElement.textContent = '⭐';
    starElement.style.insetInlineStart = `${inkFraction * 100}%`;
    inkBar.append(starElement);
    return { inkFraction, starElement };
  });

  const stopwatch = createDiv('stopwatch');
  const drawingHint = createDiv('drawing-hint');
  drawingHint.textContent = 'ציירו קו שיגן על הכלב';

  const lossBanner = createDiv('loss-banner');
  lossBanner.hidden = true;
  const winCard = createDiv('win-card');
  winCard.hidden = true;

  hudElement.append(topBar, inkBar, stopwatch, drawingHint, lossBanner, winCard);

  let levelIndex = levelIndexToOpen(loadSavedProgress(), LEVEL_DEFINITIONS.length);
  let gameSimulation = createGameSimulation(levelIndex);
  let handledPhase: GamePhase = gameSimulation.phase;
  let levelEndTimeoutId: number | undefined;
  let worldView = computeWorldView(canvas.clientWidth, canvas.clientHeight);
  let previousFrameMilliseconds: number | null = null;

  function openLevel(newLevelIndex: number): void {
    // Whatever was to come after the end of the previous level (its card, its restart, the next level) is off.
    window.clearTimeout(levelEndTimeoutId);
    winCard.hidden = true;
    lossBanner.hidden = true;
    levelIndex = newLevelIndex;
    gameSimulation = createGameSimulation(newLevelIndex);
    handledPhase = gameSimulation.phase;
  }

  function openLevelList(): void {
    // The level under the list goes back to its start, otherwise it would be played to its end unseen.
    openLevel(levelIndex);
    showLevelListScreen(levelListElement, loadSavedProgress(), LEVEL_DEFINITIONS.length, openLevel);
  }

  function showWinCard(stars: number): void {
    const cardTitle = createDiv('card-title');
    cardTitle.textContent = 'הושלם!';
    const cardHeader = createDiv('card-header');
    cardHeader.append(cardTitle, createStarsRow(stars));
    winCard.replaceChildren(cardHeader);

    const offer = winCardOffer(levelIndex, LEVEL_DEFINITIONS.length);
    if (offer.action === 'openNextLevel') {
      const nextLevelButton = createButton('card-button', 'השלב הבא');
      nextLevelButton.addEventListener('click', () => openLevel(offer.nextLevelIndex));
      winCard.append(nextLevelButton);
      levelEndTimeoutId = window.setTimeout(
        () => openLevel(offer.nextLevelIndex),
        // Counted from the win, and the card itself comes a moment after it.
        offer.automaticAfterMilliseconds - WIN_CARD_DELAY_MILLISECONDS,
      );
    } else {
      const allLevelsCompletedText = createDiv('all-levels-completed-text');
      allLevelsCompletedText.textContent = 'סיימת את כל השלבים!';
      const cardLevelListButton = createButton('card-button', 'שלבים');
      cardLevelListButton.addEventListener('click', openLevelList);
      winCard.append(allLevelsCompletedText, cardLevelListButton);
    }

    const petScreenHeights = gameSimulation
      .petSnapshots()
      .map((petSnapshot) => worldToScreen(worldView, petSnapshot).y);
    winCard.classList.toggle('win-card-top', winCardSide(petScreenHeights, canvas.clientHeight) === 'top');
    winCard.hidden = false;
  }

  function handleWin(): void {
    const stars = starsForInkUsed(gameSimulation.levelDefinition, gameSimulation.inkUsedMeters);
    saveLevelResult(levelIndex, stars);
    vibrate(60);
    levelEndTimeoutId = window.setTimeout(() => showWinCard(stars), WIN_CARD_DELAY_MILLISECONDS);
  }

  function handleLoss(): void {
    levelEndTimeoutId = window.setTimeout(() => openLevel(levelIndex), RESTART_AFTER_LOSS_DELAY_MILLISECONDS);
  }

  /** The run goes on for 1 to 4 seconds after a pet is hurt and only then is lost, but the player is told at once. */
  function showLossBannerOnHurt(): void {
    // Once shown it stays as it is: another pet that is hurt later is not what lost the level.
    if (!lossBanner.hidden) return;
    const bannerText = lossBannerText(gameSimulation.petSnapshots());
    if (bannerText === '') return;
    lossBanner.textContent = bannerText;
    lossBanner.hidden = false;
    vibrate(120);
  }

  function updateHud(): void {
    setTextIfChanged(levelLabel, `שלב ${levelIndex + 1}`);
    const { starInkBudgetMeters } = gameSimulation.levelDefinition;
    const remainingInkFraction = Math.max(0, 1 - gameSimulation.inkUsedMeters / starInkBudgetMeters);
    inkBarFill.style.transform = `scaleX(${remainingInkFraction})`;
    for (const { inkFraction, starElement } of inkStars) {
      starElement.classList.toggle('ink-star-lost', remainingInkFraction < inkFraction);
    }
    // The banner takes the place of the stopwatch, which is frozen by then.
    stopwatch.hidden = gameSimulation.phase !== 'running' || !lossBanner.hidden;
    setTextIfChanged(stopwatch, stopwatchText(gameSimulation.secondsRemaining, gameSimulation.isOvertime));
    stopwatch.classList.toggle('stopwatch-overtime', gameSimulation.isOvertime);
    drawingHint.hidden = levelIndex !== 0 || gameSimulation.phase !== 'drawing';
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
    showLossBannerOnHurt();
    updateHud();
    renderGameFrame(context, worldView, gameSimulation, getBlockedFingerPoint(), frameMilliseconds / 1000);
    requestAnimationFrame(runFrame);
  }

  levelListButton.addEventListener('click', openLevelList);
  restartButton.addEventListener('click', () => openLevel(levelIndex));
  // A long press while drawing opens the browser menu on Android and cancels the stroke.
  document.addEventListener('contextmenu', (contextMenuEvent) => contextMenuEvent.preventDefault());
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('orientationchange', resizeCanvas);
  const getBlockedFingerPoint = attachPointerInput(
    canvas,
    () => worldView,
    () => gameSimulation,
    () => inkBar.getBoundingClientRect().bottom,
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

// Runs on every frame: writing the same text again would still make the browser lay the page out again.
function setTextIfChanged(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

function vibrate(vibrationMilliseconds: number): void {
  // iOS has no vibration.
  if ('vibrate' in navigator) navigator.vibrate(vibrationMilliseconds);
}
