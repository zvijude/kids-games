import { startGameScreen } from './game-screen';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
const hudElement = document.querySelector<HTMLElement>('#game-hud');
if (canvas === null || hudElement === null) {
  throw new Error('index.html must contain #game-canvas and #game-hud');
}
startGameScreen(canvas, hudElement);
