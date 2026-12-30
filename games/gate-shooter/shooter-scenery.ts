import { addColorStops, createLayer, fillEllipse, fillGlow, tracePolygon, traceRoundedRectangle } from './shooter-drawing';
import type { ShooterWorldView } from './shooter-world-view';
import { ROAD_HEIGHT, ROAD_WIDTH } from './stage-plan';

/** Wide enough to read as a barrier at the edge of a phone, narrow enough to leave the road to the gates. */
export const RAIL_WIDTH = 0.24;

/** The ground repeats itself after this many road units, so one picture that is this much taller can scroll forever. */
const GROUND_PATTERN_HEIGHT = 4;
/** Things appear at y = 0, and the haze hides them until this far down, so that nothing pops up out of nothing. */
export const HAZE_BOTTOM_Y = 2.3;
const HAZE_RGB = '247 178 140';
const FULL_CASTLE_SKY_HEIGHT = 3.6;

type SideDecoration = { kind: 'bush' | 'rock'; distanceFromRoad: number; y: number; size: number };

const SIDE_DECORATIONS: SideDecoration[] = [
  { kind: 'bush', distanceFromRoad: 1.1, y: 0.8, size: 0.62 },
  { kind: 'rock', distanceFromRoad: 2.3, y: 2.6, size: 0.42 },
  { kind: 'bush', distanceFromRoad: 3.6, y: 1.5, size: 0.85 },
  { kind: 'bush', distanceFromRoad: 5.4, y: 3.1, size: 0.7 },
  { kind: 'rock', distanceFromRoad: 6.7, y: 0.9, size: 0.6 },
  { kind: 'bush', distanceFromRoad: 8.3, y: 2.2, size: 0.95 },
  { kind: 'bush', distanceFromRoad: 10.6, y: 1.1, size: 0.75 },
  { kind: 'rock', distanceFromRoad: 12.4, y: 2.9, size: 0.5 },
];
/** In one repeat of the pattern. */
const ROAD_CRACKS = [
  [
    [1.1, 0.7],
    [1.45, 0.82],
    [1.6, 1.08],
    [2.0, 1.15],
  ],
  [
    [6.9, 1.7],
    [6.7, 1.45],
    [6.95, 1.25],
    [6.85, 0.98],
  ],
  [
    [2.9, 3.4],
    [3.2, 3.22],
    [3.3, 2.95],
  ],
  [
    [7.3, 3.5],
    [7.65, 3.42],
    [7.8, 3.15],
    [8.15, 3.1],
  ],
] as const;
const ROAD_PEBBLES = [
  { x: 0.9, y: 1.7, radius: 0.05 },
  { x: 2.6, y: 0.5, radius: 0.04 },
  { x: 3.4, y: 1.6, radius: 0.06 },
  { x: 5.4, y: 0.7, radius: 0.05 },
  { x: 6.1, y: 2.6, radius: 0.04 },
  { x: 7.9, y: 0.6, radius: 0.06 },
  { x: 8.1, y: 2.4, radius: 0.04 },
  { x: 1.5, y: 2.7, radius: 0.06 },
  { x: 3.9, y: 3.6, radius: 0.04 },
  { x: 5.9, y: 3.5, radius: 0.06 },
];
/** Heights of the far mountains above the horizon, at equal steps across the screen. */
const FAR_MOUNTAIN_HEIGHTS = [1, 1.9, 1.3, 2.3, 1.5, 1.1, 1.8, 1.2, 2.2, 1.6, 1.9, 0.9];
const NEAR_MOUNTAIN_HEIGHTS = [1.2, 0.6, 1, 0.5, 0.35, 0.5, 0.4, 0.9, 0.6, 1.3, 0.7, 1.1];

type SceneryLayers = { groundLayer: HTMLCanvasElement; skyLayer: HTMLCanvasElement };

let sceneryCache: { cacheKey: string; layers: SceneryLayers } | null = null;

export function drawGround(
  context: CanvasRenderingContext2D,
  worldView: ShooterWorldView,
  scrolledDistance: number,
): void {
  const { groundLayer } = getSceneryLayers(context, worldView);
  const pixelScale = context.getTransform().a;
  const scrolledPixels = (scrolledDistance % GROUND_PATTERN_HEIGHT) * worldView.pixelsPerUnit;
  const top = scrolledPixels - GROUND_PATTERN_HEIGHT * worldView.pixelsPerUnit;
  context.drawImage(
    groundLayer,
    0,
    // On a whole pixel of the screen: between two pixels the lines of the road would shimmer as it scrolls.
    Math.round(top * pixelScale) / pixelScale,
    groundLayer.width / pixelScale,
    groundLayer.height / pixelScale,
  );
}

/** Drawn over the things on the road: the far end of the road is in it, and they come out of its haze. */
export function drawSkyAndHaze(context: CanvasRenderingContext2D, worldView: ShooterWorldView): void {
  const { skyLayer } = getSceneryLayers(context, worldView);
  const pixelScale = context.getTransform().a;
  context.drawImage(skyLayer, 0, 0, skyLayer.width / pixelScale, skyLayer.height / pixelScale);
}

function getSceneryLayers(context: CanvasRenderingContext2D, worldView: ShooterWorldView): SceneryLayers {
  const { width, height } = context.canvas;
  const pixelScale = context.getTransform().a;
  const cacheKey = `${width}x${height}x${pixelScale}`;
  if (sceneryCache?.cacheKey === cacheKey) return sceneryCache.layers;
  const { pixelsPerUnit, offsetXPixels, offsetYPixels } = worldView;
  const unitPixels = pixelsPerUnit * pixelScale;
  const leftX = -offsetXPixels / pixelsPerUnit;
  const screenTopY = -offsetYPixels / pixelsPerUnit;

  const groundLayer = createLayer(width, height + GROUND_PATTERN_HEIGHT * unitPixels, (layerContext) => {
    layerContext.scale(unitPixels, unitPixels);
    layerContext.translate(-leftX, 0);
    drawGroundPattern(layerContext, leftX, ROAD_HEIGHT - screenTopY + GROUND_PATTERN_HEIGHT);
  });
  const skyLayer = createLayer(width, (HAZE_BOTTOM_Y - screenTopY) * unitPixels, (layerContext) => {
    layerContext.scale(unitPixels, unitPixels);
    layerContext.translate(-leftX, -screenTopY);
    drawSky(layerContext, leftX, screenTopY);
  });
  sceneryCache = { cacheKey, layers: { groundLayer, skyLayer } };
  return sceneryCache.layers;
}

function drawGroundPattern(context: CanvasRenderingContext2D, leftX: number, height: number): void {
  const screenWidth = ROAD_WIDTH - 2 * leftX;
  context.fillStyle = '#4d7d6c';
  context.fillRect(leftX, 0, screenWidth, height);
  const repeatCount = Math.ceil(height / GROUND_PATTERN_HEIGHT);
  for (let repeatIndex = 0; repeatIndex < repeatCount; repeatIndex += 1) {
    const repeatTop = repeatIndex * GROUND_PATTERN_HEIGHT;
    context.fillStyle = 'rgb(255 255 255 / 5%)';
    context.fillRect(leftX, repeatTop, screenWidth, GROUND_PATTERN_HEIGHT / 2);
    for (const decoration of SIDE_DECORATIONS) {
      if (decoration.distanceFromRoad - decoration.size > -leftX) continue;
      const decorationY = repeatTop + decoration.y;
      drawSideDecoration(context, decoration, -decoration.distanceFromRoad, decorationY);
      drawSideDecoration(context, decoration, ROAD_WIDTH + decoration.distanceFromRoad, decorationY);
    }
  }

  context.fillStyle = addColorStops(context.createLinearGradient(0, 0, ROAD_WIDTH, 0), [
    [0, '#3d4263'],
    [0.12, '#555b80'],
    [0.5, '#636a92'],
    [0.88, '#555b80'],
    [1, '#3d4263'],
  ]);
  context.fillRect(0, 0, ROAD_WIDTH, height);
  for (let repeatIndex = 0; repeatIndex < repeatCount; repeatIndex += 1) {
    drawRoadSurface(context, repeatIndex * GROUND_PATTERN_HEIGHT);
  }
  drawRail(context, 0, height);
  drawRail(context, ROAD_WIDTH - RAIL_WIDTH, height);
}

function drawSideDecoration(
  context: CanvasRenderingContext2D,
  { kind, size }: SideDecoration,
  x: number,
  y: number,
): void {
  fillEllipse(context, x + size * 0.15, y + size * 0.55, size * 1.1, size * 0.4, 'rgb(20 30 50 / 30%)');
  if (kind === 'rock') {
    tracePolygon(context, [
      [x - size, y + size * 0.5],
      [x - size * 0.7, y - size * 0.3],
      [x - size * 0.1, y - size * 0.7],
      [x + size * 0.6, y - size * 0.35],
      [x + size, y + size * 0.5],
    ]);
    context.fillStyle = '#7d8199';
    context.fill();
    tracePolygon(context, [
      [x - size * 0.7, y - size * 0.3],
      [x - size * 0.1, y - size * 0.7],
      [x + size * 0.6, y - size * 0.35],
      [x, y],
    ]);
    context.fillStyle = '#a9aec4';
    context.fill();
    return;
  }
  for (const [puffX, puffY, puffRadius] of [
    [-0.5, 0.1, 0.6],
    [0.5, 0.12, 0.58],
    [0, -0.25, 0.72],
  ] as const) {
    const centerX = x + puffX * size;
    const centerY = y + puffY * size;
    const radius = puffRadius * size;
    const leafGradient = context.createRadialGradient(
      centerX - radius * 0.3,
      centerY - radius * 0.4,
      0,
      centerX,
      centerY,
      radius,
    );
    addColorStops(leafGradient, [
      [0, '#8cc48a'],
      [0.6, '#4f9270'],
      [1, '#35705c'],
    ]);
    fillEllipse(context, centerX, centerY, radius, radius, leafGradient);
  }
}

function drawRoadSurface(context: CanvasRenderingContext2D, top: number): void {
  for (const roadCrack of ROAD_CRACKS) {
    for (const [lineOffset, lineColor] of [
      [0.03, 'rgb(255 255 255 / 9%)'],
      [0, 'rgb(28 30 58 / 22%)'],
    ] as const) {
      context.beginPath();
      for (const [x, y] of roadCrack) context.lineTo(x, top + y + lineOffset);
      context.lineWidth = 0.035;
      context.lineJoin = 'round';
      context.strokeStyle = lineColor;
      context.stroke();
    }
  }
  for (const { x, y, radius } of ROAD_PEBBLES) {
    fillEllipse(context, x + 0.02, top + y + 0.03, radius, radius * 0.7, 'rgb(28 30 58 / 35%)');
    fillEllipse(context, x, top + y, radius, radius * 0.7, 'rgb(200 205 235 / 40%)');
  }
  for (const seamOffset of [0, GROUND_PATTERN_HEIGHT / 2]) {
    context.fillStyle = 'rgb(28 30 58 / 30%)';
    context.fillRect(0, top + seamOffset, ROAD_WIDTH, 0.045);
    context.fillStyle = 'rgb(255 255 255 / 10%)';
    context.fillRect(0, top + seamOffset + 0.045, ROAD_WIDTH, 0.03);
    // The middle line of the road is also the line between the two gates of a row.
    traceRoundedRectangle(context, ROAD_WIDTH / 2 - 0.06, top + seamOffset + 0.5, 0.12, 1, 0.05);
    context.fillStyle = 'rgb(236 238 255 / 42%)';
    context.fill();
  }
}

function drawRail(context: CanvasRenderingContext2D, left: number, height: number): void {
  const isLeftRail = left === 0;
  const shadowLeft = isLeftRail ? RAIL_WIDTH : left - 0.4;
  const shadowStart = isLeftRail ? shadowLeft : shadowLeft + 0.4;
  const shadowEnd = isLeftRail ? shadowLeft + 0.4 : shadowLeft;
  context.fillStyle = addColorStops(context.createLinearGradient(shadowStart, 0, shadowEnd, 0), [
    [0, 'rgb(20 20 48 / 45%)'],
    [1, 'rgb(20 20 48 / 0%)'],
  ]);
  context.fillRect(shadowLeft, 0, 0.4, height);
  context.fillStyle = addColorStops(context.createLinearGradient(left, 0, left + RAIL_WIDTH, 0), [
    [0, '#8d95ba'],
    [0.35, '#eef1ff'],
    [0.7, '#a9b0d2'],
    [1, '#626a92'],
  ]);
  context.fillRect(left, 0, RAIL_WIDTH, height);
  // One lamp per two units: they are what shows, at the corner of the eye, that the squad runs forward.
  for (let postTop = 0.86; postTop < height; postTop += 2) {
    traceRoundedRectangle(context, left - 0.03, postTop, RAIL_WIDTH + 0.06, 0.42, 0.07);
    context.fillStyle = '#4a5178';
    context.fill();
    traceRoundedRectangle(context, left + 0.04, postTop + 0.07, RAIL_WIDTH - 0.08, 0.28, 0.05);
    context.fillStyle = '#ffb43c';
    context.fill();
  }
}

function drawSky(context: CanvasRenderingContext2D, leftX: number, screenTopY: number): void {
  const screenWidth = ROAD_WIDTH - 2 * leftX;
  if (screenTopY < 0) {
    context.fillStyle = addColorStops(context.createLinearGradient(0, screenTopY, 0, 0), [
      [0, '#252a5c'],
      [0.4, '#5a4488'],
      [0.75, '#c96f82'],
      [1, `rgb(${HAZE_RGB})`],
    ]);
    // A little past the horizon, where the haze takes over: two edges that only touch leave a thin line between them.
    context.fillRect(leftX, screenTopY, screenWidth, -screenTopY + 0.02);
    const skyScale = Math.min(1, -screenTopY / FULL_CASTLE_SKY_HEIGHT);
    context.save();
    // Only the half above the horizon: this layer lies over the road, and the other half would light up its middle.
    context.beginPath();
    context.moveTo(leftX, screenTopY);
    context.lineTo(leftX + screenWidth, screenTopY);
    context.lineTo(leftX + screenWidth, 0);
    context.lineTo(leftX, 0);
    context.closePath();
    context.clip();
    fillGlow(context, ROAD_WIDTH / 2, -0.4 * skyScale, 4.6 * skyScale, 3 * skyScale, '255 214 150', 0.85);
    context.restore();
    drawMountains(context, leftX, screenWidth, FAR_MOUNTAIN_HEIGHTS, skyScale, '#8d5a8c');
    drawCastle(context, skyScale);
    drawMountains(context, leftX, screenWidth, NEAR_MOUNTAIN_HEIGHTS, skyScale, '#6d4a82');
    context.fillStyle = addColorStops(context.createLinearGradient(0, -1.5 * skyScale, 0, 0), [
      [0, `rgb(${HAZE_RGB} / 0)`],
      [1, `rgb(${HAZE_RGB})`],
    ]);
    context.fillRect(leftX, -1.5 * skyScale, screenWidth, 1.5 * skyScale + 0.02);
  }
  context.fillStyle = addColorStops(context.createLinearGradient(0, 0, 0, HAZE_BOTTOM_Y), [
    [0, `rgb(${HAZE_RGB})`],
    [0.2, `rgb(${HAZE_RGB} / 0.82)`],
    [0.55, `rgb(${HAZE_RGB} / 0.32)`],
    [1, `rgb(${HAZE_RGB} / 0)`],
  ]);
  context.fillRect(leftX, 0, screenWidth, HAZE_BOTTOM_Y);
}

function drawMountains(
  context: CanvasRenderingContext2D,
  leftX: number,
  screenWidth: number,
  mountainHeights: number[],
  skyScale: number,
  color: string,
): void {
  const stepWidth = screenWidth / (mountainHeights.length - 1);
  tracePolygon(context, [
    [leftX, 0.02],
    ...mountainHeights.map((height, index): [number, number] => [leftX + index * stepWidth, -height * skyScale]),
    [leftX + screenWidth, 0.02],
  ]);
  context.fillStyle = color;
  context.fill();
}

/** The enemy's castle, where the army comes from. It stands on the horizon in the middle of the road. */
function drawCastle(context: CanvasRenderingContext2D, skyScale: number): void {
  context.save();
  context.translate(ROAD_WIDTH / 2, 0);
  context.scale(skyScale, skyScale);
  const wallGradient = addColorStops(context.createLinearGradient(0, -3, 0, 0), [
    [0, '#33235c'],
    [1, '#6b3f78'],
  ]);
  drawCastleTower(context, -1.55, 0.62, 1.5, wallGradient);
  drawCastleTower(context, 1.55, 0.62, 1.5, wallGradient);
  context.fillStyle = wallGradient;
  context.fillRect(-1.6, -1.05, 3.2, 1.05);
  for (let battlementX = -1.3; battlementX < 1.3; battlementX += 0.36) {
    context.fillRect(battlementX, -1.22, 0.2, 0.2);
  }
  drawCastleTower(context, -0.72, 0.56, 2.05, wallGradient);
  drawCastleTower(context, 0.72, 0.56, 2.05, wallGradient);
  drawCastleTower(context, 0, 0.8, 2.5, wallGradient);
  for (const [windowX, windowY] of [
    [0, -2.1],
    [-0.72, -1.7],
    [0.72, -1.7],
    [-1.55, -1.15],
    [1.55, -1.15],
    [-0.16, -1.45],
    [0.16, -1.45],
  ] as const) {
    fillGlow(context, windowX, windowY, 0.26, 0.3, '255 120 60', 0.7);
    traceRoundedRectangle(context, windowX - 0.055, windowY - 0.12, 0.11, 0.24, 0.05);
    context.fillStyle = '#ffd27a';
    context.fill();
  }
  context.restore();
}

function drawCastleTower(
  context: CanvasRenderingContext2D,
  centerX: number,
  width: number,
  height: number,
  wallGradient: CanvasGradient,
): void {
  const left = centerX - width / 2;
  context.fillStyle = wallGradient;
  context.fillRect(left, -height, width, height);
  // The side away from the sun, which stands behind the middle tower.
  context.fillStyle = 'rgb(20 10 50 / 22%)';
  context.fillRect(centerX > 0 ? centerX : left, -height, width / 2, height);
  tracePolygon(context, [
    [left - 0.1, -height],
    [centerX, -height - width * 1.05],
    [left + width + 0.1, -height],
  ]);
  context.fillStyle = '#a8324f';
  context.fill();
  tracePolygon(context, [
    [centerX, -height - width * 1.05],
    [left + width + 0.1, -height],
    [centerX, -height],
  ]);
  context.fillStyle = 'rgb(30 10 50 / 30%)';
  context.fill();
}
