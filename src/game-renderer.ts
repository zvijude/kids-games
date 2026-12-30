import {
  BEE_HIVE_RADIUS_METERS,
  BEE_RADIUS_METERS,
  DRAWN_LINE_THICKNESS_METERS,
  PET_RADIUS_METERS,
  type BeeSnapshot,
  type GameSimulation,
} from './game-simulation';
import type { BeeHive, TerrainBox, WorldPoint } from './level-definitions';
import { worldToScreen, type WorldView } from './world-view';

const GRASS_STRIP_HEIGHT_METERS = 0.22;

/** Draws in CSS pixels: the caller has already scaled the context by devicePixelRatio. */
export function renderGameFrame(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  gameSimulation: GameSimulation,
): void {
  drawSky(context);
  for (const terrainBox of gameSimulation.levelDefinition.terrainBoxes) {
    drawTerrainBox(context, worldView, terrainBox);
  }
  for (const beeHive of gameSimulation.levelDefinition.beeHives) {
    drawBeeHive(context, worldView, beeHive);
  }
  drawDrawnLine(context, worldView, gameSimulation.drawnLineWorldPoints());
  drawPet(context, worldView, gameSimulation);
  for (const beeSnapshot of gameSimulation.beeSnapshots()) {
    drawBee(context, worldView, beeSnapshot);
  }
  if (gameSimulation.phase === 'lost') {
    drawStingBurst(context, worldView, gameSimulation.petSnapshot());
  }
}

function drawSky(context: CanvasRenderingContext2D): void {
  const { clientWidth, clientHeight } = context.canvas;
  const skyGradient = context.createLinearGradient(0, 0, 0, clientHeight);
  skyGradient.addColorStop(0, '#8fd3ff');
  skyGradient.addColorStop(1, '#dff3ff');
  context.fillStyle = skyGradient;
  context.fillRect(0, 0, clientWidth, clientHeight);
}

function drawTerrainBox(context: CanvasRenderingContext2D, worldView: WorldView, terrainBox: TerrainBox): void {
  const screenCenter = worldToScreen(worldView, { x: terrainBox.centerX, y: terrainBox.centerY });
  const widthPixels = terrainBox.width * worldView.pixelsPerMeter;
  const heightPixels = terrainBox.height * worldView.pixelsPerMeter;
  context.save();
  context.translate(screenCenter.x, screenCenter.y);
  context.rotate(terrainBox.angleRadians);
  context.fillStyle = '#7a5a3c';
  context.fillRect(-widthPixels / 2, -heightPixels / 2, widthPixels, heightPixels);
  if (terrainBox.angleRadians === 0) {
    const grassHeightPixels = Math.min(GRASS_STRIP_HEIGHT_METERS * worldView.pixelsPerMeter, heightPixels);
    context.fillStyle = '#5fae4b';
    context.fillRect(-widthPixels / 2, -heightPixels / 2, widthPixels, grassHeightPixels);
  }
  context.restore();
}

function drawBeeHive(context: CanvasRenderingContext2D, worldView: WorldView, beeHive: BeeHive): void {
  const screenCenter = worldToScreen(worldView, beeHive);
  const radiusPixels = BEE_HIVE_RADIUS_METERS * worldView.pixelsPerMeter;
  context.save();
  context.translate(screenCenter.x, screenCenter.y);
  context.beginPath();
  context.ellipse(0, 0, radiusPixels * 0.9, radiusPixels, 0, 0, Math.PI * 2);
  context.fillStyle = '#f4bd3a';
  context.fill();
  context.clip();
  context.fillStyle = '#d6931f';
  for (const stripeTop of [-0.7, -0.25, 0.2, 0.65]) {
    context.fillRect(-radiusPixels, stripeTop * radiusPixels, radiusPixels * 2, radiusPixels * 0.18);
  }
  context.beginPath();
  context.arc(0, radiusPixels * 0.3, radiusPixels * 0.26, 0, Math.PI * 2);
  context.fillStyle = '#3a2410';
  context.fill();
  context.restore();
}

function drawDrawnLine(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  drawnLineWorldPoints: WorldPoint[],
): void {
  context.beginPath();
  for (const worldPoint of drawnLineWorldPoints) {
    const screenPoint = worldToScreen(worldView, worldPoint);
    context.lineTo(screenPoint.x, screenPoint.y);
  }
  context.lineWidth = DRAWN_LINE_THICKNESS_METERS * worldView.pixelsPerMeter;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.strokeStyle = '#2b2b2b';
  context.stroke();
}

function drawPet(context: CanvasRenderingContext2D, worldView: WorldView, gameSimulation: GameSimulation): void {
  const petSnapshot = gameSimulation.petSnapshot();
  const screenPoint = worldToScreen(worldView, petSnapshot);
  context.save();
  context.translate(screenPoint.x, screenPoint.y);
  context.rotate(petSnapshot.angleRadians);
  drawEmojiAtOrigin(context, '🐶', 2.2 * PET_RADIUS_METERS * worldView.pixelsPerMeter);
  context.restore();
}

function drawBee(context: CanvasRenderingContext2D, worldView: WorldView, beeSnapshot: BeeSnapshot): void {
  const screenPoint = worldToScreen(worldView, beeSnapshot);
  context.save();
  context.translate(screenPoint.x, screenPoint.y);
  // The bee glyph faces left.
  if (beeSnapshot.velocityX > 0) context.scale(-1, 1);
  drawEmojiAtOrigin(context, '🐝', 3.2 * BEE_RADIUS_METERS * worldView.pixelsPerMeter);
  context.restore();
}

function drawStingBurst(context: CanvasRenderingContext2D, worldView: WorldView, petPosition: WorldPoint): void {
  const screenPoint = worldToScreen(worldView, petPosition);
  context.save();
  context.translate(screenPoint.x, screenPoint.y);
  drawEmojiAtOrigin(context, '💥', 2.2 * PET_RADIUS_METERS * worldView.pixelsPerMeter);
  context.restore();
}

function drawEmojiAtOrigin(context: CanvasRenderingContext2D, emoji: string, fontSizePixels: number): void {
  context.font = `${fontSizePixels}px "Apple Color Emoji", "Noto Color Emoji", "Segoe UI Emoji", sans-serif`;
  context.fillStyle = '#000000';
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  // Centered by the measured glyph and not by textBaseline 'middle': emoji fonts sit off the middle
  // by a different amount on each phone, and the pet would wobble around its body when it rolls.
  const emojiMetrics = context.measureText(emoji);
  const baselineY = (emojiMetrics.actualBoundingBoxAscent - emojiMetrics.actualBoundingBoxDescent) / 2;
  context.fillText(emoji, 0, baselineY);
}
