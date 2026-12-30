import { startGameScreen } from './game-screen';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
const hudElement = document.querySelector<HTMLElement>('#game-hud');
const levelListElement = document.querySelector<HTMLElement>('#level-list');
if (canvas === null || hudElement === null || levelListElement === null) {
  throw new Error('index.html must contain #game-canvas, #game-hud and #level-list');
}
startGameScreen(canvas, hudElement, levelListElement);
