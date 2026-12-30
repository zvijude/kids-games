import { startShooterScreen } from './shooter-screen';

const canvas = document.querySelector<HTMLCanvasElement>('#shooter-canvas');
const hudElement = document.querySelector<HTMLElement>('#shooter-hud');
if (canvas === null || hudElement === null) {
  throw new Error('index.html must contain #shooter-canvas and #shooter-hud');
}
startShooterScreen(canvas, hudElement);
