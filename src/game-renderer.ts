import {
  addColorStops,
  addLineToPath,
  drawEmojiAtOrigin,
  fillTeardrop,
  scaleToWorldMeters,
  setTextStyle,
  TEXT_PIXELS_PER_METER,
} from './canvas-drawing';
import {
  BEE_HIVE_RADIUS_METERS,
  BEE_RADIUS_METERS,
  BOMB_RADIUS_METERS,
  DRAWN_LINE_THICKNESS_METERS,
  LAVA_DROP_RADIUS_METERS,
  PET_RADIUS_METERS,
  type BeeSnapshot,
  type GameSimulation,
  type LooseBoxSnapshot,
  type PetSnapshot,
} from './game-simulation';
import {
  createHazardGradients,
  createLavaPoolGradient,
  drawBomb,
  drawBoulder,
  drawExplosion,
  drawLavaDrop,
  drawLavaPool,
  drawLooseBox,
  drawSawBlade,
  type HazardGradients,
} from './hazard-renderer';
import type { BeeHive, LavaPool, LevelDefinition, TerrainPolygon, WorldPoint } from './level-definitions';
import { createStaticLevelLayers, type StaticLevelLayers } from './static-level-layers';
import { findTerrainTopBelow } from './terrain-outline';
import { createTerrainPath } from './terrain-renderer';
import type { WorldView } from './world-view';

/** A swarm that comes sooner than this is as good as immediate, and a label for it would only be noise. */
const MIN_LABELED_RELEASE_SECONDS = 1;
/** The face of the glyph, without the ears at its sides, is then as wide as the body. */
const PET_FONT_SIZE_METERS = 2.05 * PET_RADIUS_METERS;
/** A body higher than this above the terrain has no shadow on it. */
const MAX_SHADOW_GAP_METERS = 0.7;

/** What is prepared once for a level and for a size of the canvas, because it is too heavy for every frame. */
type LevelGraphics = StaticLevelLayers & {
  levelDefinition: LevelDefinition;
  worldView: WorldView;
  terrainPath: Path2D;
  shadowGradient: CanvasGradient;
  hazardGradients: HazardGradients;
  lavaPools: { lavaPool: LavaPool; lavaPoolGradient: CanvasGradient }[];
};
type ShadowCaster = { x: number; y: number; halfWidth: number; halfHeight: number };

let latestLevelGraphics: LevelGraphics | null = null;

/**
 * Draws in CSS pixels: the caller has already scaled the context by devicePixelRatio, and gives a new worldView
 * whenever the size of the canvas changes.
 * blockedFingerPoint is where the finger is while the line cannot follow it, or null.
 * animationSeconds is any clock that keeps going: the lava moves before the run begins too.
 */
export function renderGameFrame(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  gameSimulation: GameSimulation,
  blockedFingerPoint: WorldPoint | null,
  animationSeconds: number,
): void {
  // A canvas that is not laid out yet has no size, and the browser refuses to copy an empty layer.
  if (context.canvas.width === 0 || context.canvas.height === 0) return;
  const { levelDefinition } = gameSimulation;
  const levelGraphics = getLevelGraphics(context, worldView, levelDefinition);
  const { hazardGradients } = levelGraphics;
  const isDrawingPhase = gameSimulation.phase === 'drawing';
  const drawnLineWorldPoints = gameSimulation.drawnLineWorldPoints();
  const petSnapshots = gameSimulation.petSnapshots();
  const looseBoxSnapshots = gameSimulation.looseBoxSnapshots();
  const boulderSnapshots = gameSimulation.boulderSnapshots();
  const bombSnapshots = gameSimulation.bombSnapshots();

  copyLayer(context, levelGraphics.backgroundLayer);
  context.save();
  scaleToWorldMeters(context, worldView);
  for (const { lavaPool, lavaPoolGradient } of levelGraphics.lavaPools) {
    drawLavaPool(context, lavaPool, lavaPoolGradient, animationSeconds);
  }
  copyLayer(context, levelGraphics.foregroundLayer);
  drawContactShadows(context, levelGraphics, [
    ...petSnapshots.map((petSnapshot) => createRoundShadowCaster(petSnapshot, PET_RADIUS_METERS)),
    ...boulderSnapshots.map((boulderSnapshot) => createRoundShadowCaster(boulderSnapshot, boulderSnapshot.radius)),
    ...bombSnapshots.map((bombSnapshot) => createRoundShadowCaster(bombSnapshot, BOMB_RADIUS_METERS)),
    ...looseBoxSnapshots.map(createBoxShadowCaster),
  ]);
  if (isDrawingPhase) {
    // Shows what the pipe does before the run begins, when the real drops are not there yet.
    for (const { x, y } of levelDefinition.lavaDrippers) {
      drawLavaDrop(context, { x, y: y + 2 * LAVA_DROP_RADIUS_METERS }, hazardGradients);
    }
    for (const beeHive of levelDefinition.beeHives) {
      if (beeHive.releaseSeconds >= MIN_LABELED_RELEASE_SECONDS) drawBeeHiveReleaseLabel(context, beeHive);
    }
  }
  for (const looseBoxSnapshot of looseBoxSnapshots) drawLooseBox(context, looseBoxSnapshot, hazardGradients);
  for (const boulderSnapshot of boulderSnapshots) drawBoulder(context, boulderSnapshot, hazardGradients);
  for (const bombSnapshot of bombSnapshots) drawBomb(context, bombSnapshot, hazardGradients);
  drawDrawnLine(context, drawnLineWorldPoints);
  for (const petSnapshot of petSnapshots) drawPet(context, petSnapshot);
  for (const sawBladeSnapshot of gameSimulation.sawBladeSnapshots()) {
    drawSawBlade(context, sawBladeSnapshot, hazardGradients);
  }
  for (const beeSnapshot of gameSimulation.beeSnapshots()) drawBee(context, beeSnapshot);
  for (const lavaDropSnapshot of gameSimulation.lavaDropSnapshots()) {
    drawLavaDrop(context, lavaDropSnapshot, hazardGradients);
  }
  for (const explosionSnapshot of gameSimulation.explosionSnapshots()) {
    drawExplosion(context, explosionSnapshot, hazardGradients);
  }
  // Last of all, because what hurt the pet is on top of it and would hide its mark.
  for (const petSnapshot of petSnapshots) {
    if (petSnapshot.hurtCause === null) continue;
    // Above the pet on the screen, however the pet itself is turned.
    drawRedCross(context, { x: petSnapshot.x, y: petSnapshot.y - 1.7 * PET_RADIUS_METERS }, 0.21, 0.13);
  }
  if (blockedFingerPoint !== null) {
    drawBlockedStroke(context, drawnLineWorldPoints.at(-1), blockedFingerPoint);
  }
  context.restore();
}

function getLevelGraphics(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  levelDefinition: LevelDefinition,
): LevelGraphics {
  if (latestLevelGraphics?.levelDefinition === levelDefinition && latestLevelGraphics.worldView === worldView) {
    return latestLevelGraphics;
  }
  latestLevelGraphics = {
    ...createStaticLevelLayers(context, worldView, levelDefinition),
    levelDefinition,
    worldView,
    terrainPath: createTerrainPath(levelDefinition.terrainPolygons),
    shadowGradient: addColorStops(context.createRadialGradient(0, 0, 0, 0, 0, 1), [
      [0, 'rgb(20 30 10 / 60%)'],
      [0.6, 'rgb(20 30 10 / 35%)'],
      [1, 'rgb(20 30 10 / 0%)'],
    ]),
    hazardGradients: createHazardGradients(context),
    lavaPools: levelDefinition.lavaPools.map((lavaPool) => ({
      lavaPool,
      lavaPoolGradient: createLavaPoolGradient(context, lavaPool),
    })),
  };
  return latestLevelGraphics;
}

/** The layer has the pixels of the canvas itself, so it is copied without any scale. */
function copyLayer(context: CanvasRenderingContext2D, layer: HTMLCanvasElement): void {
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.drawImage(layer, 0, 0);
  context.restore();
}

function createRoundShadowCaster({ x, y }: WorldPoint, radius: number): ShadowCaster {
  return { x, y, halfWidth: radius, halfHeight: radius };
}

function createBoxShadowCaster({ centerX, centerY, width, height, angleRadians }: LooseBoxSnapshot): ShadowCaster {
  const cosine = Math.abs(Math.cos(angleRadians));
  const sine = Math.abs(Math.sin(angleRadians));
  return {
    x: centerX,
    y: centerY,
    halfWidth: (cosine * width + sine * height) / 2,
    halfHeight: (sine * width + cosine * height) / 2,
  };
}

function drawContactShadows(
  context: CanvasRenderingContext2D,
  { levelDefinition, terrainPath, shadowGradient }: LevelGraphics,
  shadowCasters: ShadowCaster[],
): void {
  context.save();
  // A shadow falls only on the terrain, and does not go on in the air beyond the end of a ledge.
  context.clip(terrainPath);
  context.fillStyle = shadowGradient;
  for (const shadowCaster of shadowCasters) {
    drawContactShadow(context, levelDefinition.terrainPolygons, shadowCaster);
  }
  context.restore();
}

function drawContactShadow(
  context: CanvasRenderingContext2D,
  terrainPolygons: TerrainPolygon[],
  { x, y, halfWidth, halfHeight }: ShadowCaster,
): void {
  const terrainTop = findTerrainTopBelow(terrainPolygons, { x, y });
  if (terrainTop === null) return;
  const gap = Math.max(0, terrainTop.y - y - halfHeight);
  if (gap >= MAX_SHADOW_GAP_METERS) return;
  context.save();
  context.globalAlpha = 1 - gap / MAX_SHADOW_GAP_METERS;
  context.translate(x, terrainTop.y);
  context.rotate(terrainTop.angleRadians);
  context.scale(halfWidth, 0.16);
  context.beginPath();
  context.arc(0, 0, 1, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

/** Tells the player that this swarm comes only some seconds after the run begins. */
function drawBeeHiveReleaseLabel(context: CanvasRenderingContext2D, beeHive: BeeHive): void {
  const labelText = `⏱ ${Math.round(beeHive.releaseSeconds)}`;
  const pillHeight = 0.54 * TEXT_PIXELS_PER_METER;
  context.save();
  context.translate(beeHive.x, beeHive.y + BEE_HIVE_RADIUS_METERS + 0.4);
  context.scale(1 / TEXT_PIXELS_PER_METER, 1 / TEXT_PIXELS_PER_METER);
  setTextStyle(context, 0.4 * TEXT_PIXELS_PER_METER);
  const halfTextWidth = context.measureText(labelText).width / 2;
  // A thick line with round ends is the pill, and a slightly thicker one under it is its border.
  context.beginPath();
  context.moveTo(-halfTextWidth, 0);
  context.lineTo(halfTextWidth, 0);
  context.lineCap = 'round';
  context.lineWidth = pillHeight + 0.05 * TEXT_PIXELS_PER_METER;
  context.strokeStyle = '#9a9a9a';
  context.stroke();
  context.lineWidth = pillHeight;
  context.strokeStyle = '#ffffff';
  context.stroke();
  context.fillStyle = '#1c1c1c';
  context.fillText(labelText, 0, 0);
  context.restore();
}

function drawDrawnLine(context: CanvasRenderingContext2D, drawnLineWorldPoints: WorldPoint[]): void {
  // A path of its own, because the current path of the context would stay in its place when the origin moves.
  const linePath = new Path2D();
  addLineToPath(linePath, drawnLineWorldPoints);
  context.save();
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.lineWidth = DRAWN_LINE_THICKNESS_METERS;
  context.strokeStyle = '#1c1c1c';
  context.stroke(linePath);
  // A highlight on the side that the light comes from.
  context.translate(-0.03, -0.035);
  context.lineWidth = 0.05;
  context.strokeStyle = 'rgb(255 255 255 / 28%)';
  context.stroke(linePath);
  context.restore();
}

function drawPet(context: CanvasRenderingContext2D, petSnapshot: PetSnapshot): void {
  context.save();
  context.translate(petSnapshot.x, petSnapshot.y);
  context.rotate(petSnapshot.angleRadians);
  drawEmojiAtOrigin(context, '🐶', PET_FONT_SIZE_METERS);
  if (petSnapshot.hurtCause !== null) {
    for (const eyeX of [-0.4 * PET_RADIUS_METERS, 0.4 * PET_RADIUS_METERS]) {
      const tearCenter = { x: eyeX, y: 0.45 * PET_RADIUS_METERS };
      fillTeardrop(context, tearCenter, 0.17 * PET_RADIUS_METERS, '#1c6fc4');
      fillTeardrop(context, tearCenter, 0.13 * PET_RADIUS_METERS, '#6cc4ff');
    }
  }
  context.restore();
}

function drawBee(context: CanvasRenderingContext2D, beeSnapshot: BeeSnapshot): void {
  context.save();
  context.translate(beeSnapshot.x, beeSnapshot.y);
  // The bee glyph faces left.
  if (beeSnapshot.velocityX > 0) context.scale(-1, 1);
  drawEmojiAtOrigin(context, '🐝', 3.4 * BEE_RADIUS_METERS);
  context.restore();
}

/** Tells the player that the line has stopped, and from where it will go on. */
function drawBlockedStroke(
  context: CanvasRenderingContext2D,
  lastDrawnPoint: WorldPoint | undefined,
  blockedFingerPoint: WorldPoint,
): void {
  if (lastDrawnPoint !== undefined) {
    context.save();
    context.beginPath();
    addLineToPath(context, [lastDrawnPoint, blockedFingerPoint]);
    context.setLineDash([0.16, 0.12]);
    context.lineWidth = 0.07;
    context.lineCap = 'butt';
    context.strokeStyle = '#e02b2b';
    context.stroke();
    context.restore();
  }
  drawRedCross(context, blockedFingerPoint, 0.18, 0.1);
}

function drawRedCross(
  context: CanvasRenderingContext2D,
  crossCenter: WorldPoint,
  armMeters: number,
  lineWidthMeters: number,
): void {
  context.save();
  context.translate(crossCenter.x, crossCenter.y);
  context.beginPath();
  context.moveTo(-armMeters, -armMeters);
  context.lineTo(armMeters, armMeters);
  context.moveTo(armMeters, -armMeters);
  context.lineTo(-armMeters, armMeters);
  context.lineWidth = lineWidthMeters;
  context.lineCap = 'round';
  context.strokeStyle = '#e02b2b';
  context.stroke();
  context.restore();
}
