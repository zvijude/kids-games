import { startShooterScreen } from './shooter-screen';

const canvas = document.querySelector<HTMLCanvasElement>('#shooter-canvas');
const hudElement = document.querySelector<HTMLElement>('#shooter-hud');
if (canvas === null || hudElement === null) {
  throw new Error('index.html must contain #shooter-canvas and #shooter-hud');
}
if (new URLSearchParams(window.location.search).has('look')) {
  // Loaded only here: the scene brings three.js with it, which the game itself must not download.
  void import('./bridge-scene/start-bridge-scene').then(({ startBridgeScene }) => startBridgeScene(canvas, hudElement));
} else {
  startShooterScreen(canvas, hudElement);
}
