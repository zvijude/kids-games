import { startBridgeScreen } from './bridge-screen';

const canvas = document.querySelector<HTMLCanvasElement>('#shooter-canvas');
const hudElement = document.querySelector<HTMLElement>('#shooter-hud');
if (canvas === null || hudElement === null) {
  throw new Error('index.html must contain #shooter-canvas and #shooter-hud');
}
// A direct import, and not one after the page opened: the loading line is in index.html and is painted before any of
// this arrives, so splitting the code would only add a round trip before the scene.
void startBridgeScreen(canvas, hudElement);
