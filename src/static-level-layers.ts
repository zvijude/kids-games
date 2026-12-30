import {
  addCircleToPath,
  addColorStops,
  addLineToPath,
  fillCircleWithUnitGradient,
  scaleToWorldMeters,
} from './canvas-drawing';
import { BEE_HIVE_RADIUS_METERS } from './game-simulation';
import type {
  BeeHive,
  LavaDripper,
  LavaPool,
  LevelDefinition,
  SawBlade,
  SpikeStrip,
  TerrainPolygon,
  WorldPoint,
} from './level-definitions';
import { findTerrainBottomAbove } from './terrain-outline';
import { drawTerrain } from './terrain-renderer';
import type { WorldView } from './world-view';

const LAVA_GLOW_HEIGHT_METERS = 0.9;
const PIPE_WIDTH_METERS = 0.26;
const PIPE_MOUTH_WIDTH_METERS = 0.45;
const PIPE_RIVET_SPACING_METERS = 0.7;
/** A hive farther than this below the terrain hangs from a twig of its own: a longer rope would cross the level. */
const MAX_BEE_HIVE_ROPE_METERS = 3;
const TWIG_HEIGHT_ABOVE_BEE_HIVE_METERS = 0.45;
/** In meters of the world, and a bit above it, where a tall phone shows more sky. */
const CLOUDS = [
  { x: 1.7, y: 0.6, scale: 1 },
  { x: 7.4, y: 2.1, scale: 1.25 },
  { x: 3.6, y: 4.1, scale: 0.8 },
  { x: 8.2, y: 6.3, scale: 0.7 },
  { x: 0.8, y: 7.4, scale: 0.9 },
];
const CLOUD_PUFFS = [
  { x: -0.75, y: 0.1, radius: 0.5 },
  { x: -0.2, y: -0.15, radius: 0.7 },
  { x: 0.45, y: -0.05, radius: 0.6 },
  { x: 0.95, y: 0.15, radius: 0.42 },
];
/** From the top of a hive with radius 1 to its bottom. */
const BEE_HIVE_BANDS = [
  { y: -0.76, halfWidth: 0.4 },
  { y: -0.38, halfWidth: 0.72 },
  { y: 0, halfWidth: 0.86 },
  { y: 0.38, halfWidth: 0.76 },
  { y: 0.76, halfWidth: 0.46 },
];
const BEE_HIVE_BAND_HEIGHT = 0.46;

/** The parts of a level that never move, as pictures: the lava, which does move, is drawn between the two. */
export type StaticLevelLayers = { backgroundLayer: HTMLCanvasElement; foregroundLayer: HTMLCanvasElement };

/** The layers have the size and the scale of the canvas they are later copied to. */
export function createStaticLevelLayers(
  targetContext: CanvasRenderingContext2D,
  worldView: WorldView,
  levelDefinition: LevelDefinition,
): StaticLevelLayers {
  const { terrainPolygons } = levelDefinition;
  const backgroundLayer = createLayer(targetContext, (context) => {
    drawSky(context);
    scaleToWorldMeters(context, worldView);
    drawClouds(context);
    for (const lavaPool of levelDefinition.lavaPools) drawLavaGlow(context, lavaPool);
  });
  const foregroundLayer = createLayer(targetContext, (context) => {
    scaleToWorldMeters(context, worldView);
    const screenTopY = -worldView.offsetYPixels / worldView.pixelsPerMeter;
    for (const lavaDripper of levelDefinition.lavaDrippers) {
      drawLavaPipe(context, lavaDripper, findTerrainBottomAbove(terrainPolygons, lavaDripper) ?? screenTopY);
    }
    drawTerrain(context, levelDefinition);
    for (const spikeStrip of levelDefinition.spikeStrips) drawSpikeStrip(context, spikeStrip);
    for (const sawBlade of levelDefinition.sawBlades) drawSawBladePath(context, sawBlade);
    for (const beeHive of levelDefinition.beeHives) {
      drawBeeHiveRope(context, beeHive, terrainPolygons);
      drawBeeHive(context, beeHive);
    }
  });
  return { backgroundLayer, foregroundLayer };
}

function createLayer(
  targetContext: CanvasRenderingContext2D,
  drawLayer: (context: CanvasRenderingContext2D) => void,
): HTMLCanvasElement {
  const layer = document.createElement('canvas');
  layer.width = targetContext.canvas.width;
  layer.height = targetContext.canvas.height;
  const context = layer.getContext('2d');
  if (context === null) throw new Error('This browser has no more 2D canvases');
  context.setTransform(targetContext.getTransform());
  drawLayer(context);
  return layer;
}

function drawSky(context: CanvasRenderingContext2D): void {
  const { width, height } = context.canvas;
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = addColorStops(context.createLinearGradient(0, 0, 0, height), [
    [0, '#b9e0f7'],
    [0.45, '#e0f2fc'],
    [1, '#fcfeff'],
  ]);
  context.fillRect(0, 0, width, height);
  context.restore();
}

function drawClouds(context: CanvasRenderingContext2D): void {
  const puffGradient = addColorStops(context.createRadialGradient(-0.2, -0.3, 0, 0, 0, 1), [
    [0, 'rgb(255 255 255 / 95%)'],
    [0.55, 'rgb(255 255 255 / 75%)'],
    [1, 'rgb(255 255 255 / 0%)'],
  ]);
  for (const cloud of CLOUDS) {
    for (const puff of CLOUD_PUFFS) {
      const puffCenter = { x: cloud.x + puff.x * cloud.scale, y: cloud.y + puff.y * cloud.scale };
      fillCircleWithUnitGradient(context, puffCenter, puff.radius * cloud.scale, puffGradient);
    }
  }
}

function drawLavaGlow(context: CanvasRenderingContext2D, lavaPool: LavaPool): void {
  context.save();
  context.translate(lavaPool.centerX, lavaPool.centerY - lavaPool.height / 2);
  // An ellipse that fades to its sides too: a pool beside a low ledge would end the glow with a cut in the air.
  context.scale(lavaPool.width / 2 + 0.4, LAVA_GLOW_HEIGHT_METERS);
  const glowGradient = addColorStops(context.createRadialGradient(0, 0, 0, 0, 0, 1), [
    [0, 'rgb(255 130 30 / 65%)'],
    [0.5, 'rgb(255 140 40 / 35%)'],
    [1, 'rgb(255 140 40 / 0%)'],
  ]);
  fillCircleWithUnitGradient(context, { x: 0, y: 0 }, 1, glowGradient);
  context.restore();
}

/** The point of the dripper, where its drops appear, is at the mouth. */
function drawLavaPipe(context: CanvasRenderingContext2D, lavaDripper: LavaDripper, pipeTopY: number): void {
  const mouthHeight = 0.3;
  const mouthTop = -mouthHeight;
  const pipeTop = pipeTopY - lavaDripper.y;
  context.save();
  context.translate(lavaDripper.x, lavaDripper.y);
  context.lineWidth = 0.035;
  context.strokeStyle = '#1f262c';

  context.fillStyle = createSteelTubeGradient(context, PIPE_WIDTH_METERS / 2);
  context.fillRect(-PIPE_WIDTH_METERS / 2, pipeTop, PIPE_WIDTH_METERS, -pipeTop);
  context.strokeRect(-PIPE_WIDTH_METERS / 2, pipeTop, PIPE_WIDTH_METERS, -pipeTop);
  const rivetPath = new Path2D();
  const rivetHighlightPath = new Path2D();
  for (let rivetY = mouthTop - 0.25; rivetY > pipeTop; rivetY -= PIPE_RIVET_SPACING_METERS) {
    for (const rivetX of [-0.06, 0.06]) {
      addCircleToPath(rivetPath, { x: rivetX, y: rivetY }, 0.03);
      addCircleToPath(rivetHighlightPath, { x: rivetX - 0.008, y: rivetY - 0.01 }, 0.014);
    }
  }
  context.fillStyle = '#2b333a';
  context.fill(rivetPath);
  context.fillStyle = '#e3e9ee';
  context.fill(rivetHighlightPath);

  const glowGradient = addColorStops(context.createRadialGradient(0, 0, 0, 0, 0, 1), [
    [0, 'rgb(255 170 50 / 75%)'],
    [1, 'rgb(255 120 20 / 0%)'],
  ]);
  fillCircleWithUnitGradient(context, { x: 0, y: 0 }, 0.5, glowGradient);
  context.fillStyle = createSteelTubeGradient(context, PIPE_MOUTH_WIDTH_METERS / 2);
  context.fillRect(-PIPE_MOUTH_WIDTH_METERS / 2, mouthTop, PIPE_MOUTH_WIDTH_METERS, mouthHeight);
  context.strokeRect(-PIPE_MOUTH_WIDTH_METERS / 2, mouthTop, PIPE_MOUTH_WIDTH_METERS, mouthHeight);
  context.fillStyle = addColorStops(context.createLinearGradient(0, -0.1, 0, 0), [
    [0, '#d9480f'],
    [1, '#ffd94a'],
  ]);
  context.fillRect(-PIPE_MOUTH_WIDTH_METERS / 2, -0.1, PIPE_MOUTH_WIDTH_METERS, 0.1);
  context.restore();
}

function createSteelTubeGradient(context: CanvasRenderingContext2D, halfWidth: number): CanvasGradient {
  return addColorStops(context.createLinearGradient(-halfWidth, 0, halfWidth, 0), [
    [0, '#39424a'],
    [0.3, '#cbd4db'],
    [0.55, '#8b97a1'],
    [1, '#2d353c'],
  ]);
}

function drawSpikeStrip(context: CanvasRenderingContext2D, spikeStrip: SpikeStrip): void {
  const { width, height } = spikeStrip;
  // Half as wide as they are high, whatever the size of the strip: wider ones look blunt and harmless.
  const spikeCount = Math.max(1, Math.round(width / (height * 0.5)));
  const spikeWidth = width / spikeCount;
  // For a spike whose width is 1.
  const steelGradient = addColorStops(context.createLinearGradient(-0.5, 0, 0.5, 0), [
    [0, '#aab6c0'],
    [0.3, '#ffffff'],
    [0.5, '#b4bfc8'],
    [0.51, '#6d7983'],
    [1, '#3a444d'],
  ]);
  const redGradient = addColorStops(context.createLinearGradient(-0.15, 0, 0.15, 0), [
    [0, '#ff7b6b'],
    [0.5, '#e23a2e'],
    [0.51, '#a81712'],
    [1, '#7d0f0c'],
  ]);
  context.save();
  context.translate(spikeStrip.centerX, spikeStrip.centerY);
  context.rotate(spikeStrip.angleRadians);
  context.lineWidth = 0.03;
  context.lineJoin = 'round';
  context.strokeStyle = '#262e35';
  for (let spikeIndex = 0; spikeIndex < spikeCount; spikeIndex += 1) {
    context.save();
    context.translate(-width / 2 + (spikeIndex + 0.5) * spikeWidth, -height / 2);
    context.beginPath();
    addTriangleToPath(context, spikeWidth / 2, height);
    context.stroke();
    context.scale(spikeWidth, height);
    context.fillStyle = steelGradient;
    context.fill();
    context.beginPath();
    addTriangleToPath(context, 0.15, 0.3);
    context.fillStyle = redGradient;
    context.fill();
    context.restore();
  }
  const baseHeight = height * 0.18;
  context.fillStyle = addColorStops(context.createLinearGradient(0, height / 2 - baseHeight, 0, height / 2), [
    [0, '#7f8b95'],
    [1, '#2b333a'],
  ]);
  context.fillRect(-width / 2, height / 2 - baseHeight, width, baseHeight);
  context.restore();
}

/** Its tip is at the origin. */
function addTriangleToPath(context: CanvasRenderingContext2D, halfWidth: number, height: number): void {
  addLineToPath(context, [
    { x: -halfWidth, y: height },
    { x: 0, y: 0 },
    { x: halfWidth, y: height },
  ]);
  context.closePath();
}

/** Seen in every phase, so that the player can plan the line around the whole sweep of the blade. */
function drawSawBladePath(context: CanvasRenderingContext2D, sawBlade: SawBlade): void {
  context.save();
  context.beginPath();
  addLineToPath(context, [
    { x: sawBlade.fromX, y: sawBlade.fromY },
    { x: sawBlade.toX, y: sawBlade.toY },
  ]);
  context.setLineDash([0.2, 0.15]);
  context.lineCap = 'butt';
  // Light around dark, because the path crosses both the sky and the soil.
  context.lineWidth = 0.1;
  context.strokeStyle = 'rgb(255 255 255 / 60%)';
  context.stroke();
  context.lineWidth = 0.05;
  context.strokeStyle = '#59646e';
  context.stroke();
  context.restore();
}

/** Hangs the hive from the terrain close above it, or from a twig of its own when there is none. */
function drawBeeHiveRope(context: CanvasRenderingContext2D, beeHive: BeeHive, terrainPolygons: TerrainPolygon[]): void {
  const terrainBottom = findTerrainBottomAbove(terrainPolygons, beeHive);
  const hangsFromTerrain = terrainBottom !== null && beeHive.y - terrainBottom <= MAX_BEE_HIVE_ROPE_METERS;
  const ropeTop = {
    x: beeHive.x,
    y: hangsFromTerrain ? terrainBottom : beeHive.y - BEE_HIVE_RADIUS_METERS - TWIG_HEIGHT_ABOVE_BEE_HIVE_METERS,
  };
  context.save();
  context.beginPath();
  addLineToPath(context, [ropeTop, beeHive]);
  context.lineCap = 'butt';
  context.lineWidth = 0.11;
  context.strokeStyle = '#5b3a1c';
  context.stroke();
  // The lit threads of a twisted rope.
  context.setLineDash([0.07, 0.05]);
  context.lineWidth = 0.06;
  context.strokeStyle = '#c99a5e';
  context.stroke();
  context.restore();
  if (!hangsFromTerrain) drawTwig(context, ropeTop);
}

function drawTwig(context: CanvasRenderingContext2D, twigCenter: WorldPoint): void {
  context.save();
  context.translate(twigCenter.x, twigCenter.y);
  context.rotate(-0.1);
  context.lineCap = 'round';
  for (const { y, thickness, color } of [
    { y: 0, thickness: 0.18, color: '#472b13' },
    { y: 0, thickness: 0.13, color: '#7d5128' },
    { y: -0.03, thickness: 0.04, color: '#b98a55' },
  ]) {
    context.beginPath();
    context.moveTo(-0.5, y);
    context.lineTo(0.5, y);
    context.lineWidth = thickness;
    context.strokeStyle = color;
    context.stroke();
  }
  for (const { x, y, angleRadians } of [
    { x: -0.3, y: -0.14, angleRadians: -0.6 },
    { x: 0.42, y: -0.18, angleRadians: -0.4 },
  ]) {
    context.save();
    context.translate(x, y);
    context.rotate(angleRadians);
    context.beginPath();
    context.ellipse(0, 0, 0.21, 0.095, 0, 0, Math.PI * 2);
    context.fillStyle = addColorStops(context.createLinearGradient(0, -0.1, 0, 0.1), [
      [0, '#9fe06a'],
      [1, '#2f7f26'],
    ]);
    context.fill();
    context.lineWidth = 0.02;
    context.strokeStyle = '#235f1c';
    context.stroke();
    context.beginPath();
    context.moveTo(-0.17, 0);
    context.lineTo(0.17, 0);
    context.stroke();
    context.restore();
  }
  context.restore();
}

function drawBeeHive(context: CanvasRenderingContext2D, beeHive: BeeHive): void {
  context.save();
  context.translate(beeHive.x, beeHive.y);
  // From here on the radius of the hive is 1.
  context.scale(BEE_HIVE_RADIUS_METERS, BEE_HIVE_RADIUS_METERS);
  context.lineCap = 'round';
  const bandGradient = addColorStops(context.createLinearGradient(-0.9, 0, 0.9, 0), [
    [0, '#f3b22b'],
    [0.28, '#ffe58a'],
    [0.6, '#f0a41f'],
    [1, '#a85a0a'],
  ]);
  for (const { y, halfWidth } of BEE_HIVE_BANDS) {
    context.beginPath();
    context.moveTo(-halfWidth + BEE_HIVE_BAND_HEIGHT / 2, y);
    context.lineTo(halfWidth - BEE_HIVE_BAND_HEIGHT / 2, y);
    // Each band covers the lower outline of the band above it, and a dark groove is left between them.
    context.lineWidth = BEE_HIVE_BAND_HEIGHT + 0.12;
    context.strokeStyle = '#7a4206';
    context.stroke();
    context.lineWidth = BEE_HIVE_BAND_HEIGHT;
    context.strokeStyle = bandGradient;
    context.stroke();
  }

  context.beginPath();
  context.ellipse(-0.36, -0.42, 0.2, 0.075, -0.35, 0, Math.PI * 2);
  context.fillStyle = 'rgb(255 255 255 / 75%)';
  context.fill();

  drawHoneyDrip(context);
  context.beginPath();
  context.arc(0, 0.2, 0.31, 0, Math.PI * 2);
  context.fillStyle = '#8a4c08';
  context.fill();
  // Darkest at the top, as a hole that is lit from above is.
  fillCircleWithUnitGradient(
    context,
    { x: 0, y: 0.22 },
    0.26,
    addColorStops(context.createRadialGradient(0, -0.35, 0.1, 0, 0, 1), [
      [0, '#0f0702'],
      [0.7, '#2e1706'],
      [1, '#6a3b0c'],
    ]),
  );
  context.restore();
}

/** On a hive with radius 1. */
function drawHoneyDrip(context: CanvasRenderingContext2D): void {
  context.beginPath();
  context.moveTo(0.28, 0.3);
  context.lineTo(0.62, 0.3);
  context.quadraticCurveTo(0.6, 0.5, 0.56, 0.72);
  context.arc(0.47, 0.76, 0.1, 0, Math.PI);
  context.quadraticCurveTo(0.36, 0.5, 0.28, 0.3);
  context.closePath();
  context.fillStyle = addColorStops(context.createLinearGradient(0.28, 0, 0.62, 0), [
    [0, '#ffc933'],
    [1, '#e07f00'],
  ]);
  context.fill();
  context.lineWidth = 0.035;
  context.strokeStyle = '#a85a0a';
  context.stroke();
  context.beginPath();
  context.ellipse(0.43, 0.68, 0.025, 0.08, 0, 0, Math.PI * 2);
  context.fillStyle = 'rgb(255 255 255 / 80%)';
  context.fill();
}
