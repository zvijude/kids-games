import {
  addCircleToPath,
  addColorStops,
  addLineToPath,
  drawEmojiAtOrigin,
  fillCircleWithUnitGradient,
  fillTeardrop,
  setTextStyle,
  TEXT_PIXELS_PER_METER,
} from './canvas-drawing';
import {
  BOMB_BLAST_RADIUS_METERS,
  BOMB_RADIUS_METERS,
  LAVA_DROP_RADIUS_METERS,
  type BombSnapshot,
  type BoulderSnapshot,
  type ExplosionSnapshot,
  type LooseBoxSnapshot,
  type SawBladeSnapshot,
} from './game-simulation';
import type { LavaPool, WorldPoint } from './level-definitions';

const LAVA_WAVE_HEIGHT_METERS = 0.12;
const LAVA_WAVE_LENGTH_METERS = 1.2;
const LAVA_WAVE_POINT_DISTANCE_METERS = 0.1;
const LAVA_BUBBLE_SPACING_METERS = 0.8;
/** The simulation lists an explosion for this long; the burst reaches its full size at the end of it. */
const EXPLOSION_VISIBLE_SECONDS = 0.4;
/** Large enough for the ball of the glyph, without its fuse, to be as big as the body of the bomb. */
const BOMB_FONT_SIZE_METERS = 2.45 * BOMB_RADIUS_METERS;
const SAW_TOOTH_COUNT = 14;
const SAW_DISC_RADIUS = 0.8;
const PLANK_THICKNESS_METERS = 0.42;
/** Inside a boulder of radius 1. Uneven on purpose, so that its rolling is visible. */
const BOULDER_CRACKS: WorldPoint[][] = [
  [
    { x: -0.65, y: -0.45 },
    { x: -0.25, y: -0.3 },
    { x: -0.1, y: 0.1 },
    { x: 0.2, y: 0.2 },
  ],
  [
    { x: -0.25, y: -0.3 },
    { x: 0.05, y: -0.65 },
  ],
  [
    { x: 0.35, y: 0.75 },
    { x: 0.5, y: 0.4 },
    { x: 0.8, y: 0.25 },
  ],
];
const BOULDER_PITS = [
  { x: 0.42, y: -0.38, radius: 0.09 },
  { x: 0.62, y: -0.16, radius: 0.05 },
  { x: -0.55, y: 0.12, radius: 0.08 },
  { x: -0.4, y: 0.36, radius: 0.045 },
  { x: 0.05, y: 0.55, radius: 0.07 },
  { x: -0.12, y: -0.78, radius: 0.05 },
  { x: 0.22, y: -0.12, radius: 0.04 },
];
const BOULDER_FACETS:{ color: string; corners: WorldPoint[] }[] = [
  {
    color: 'rgb(255 255 255 / 20%)',
    corners: [
      { x: 0.05, y: -0.65 },
      { x: 0.6, y: -0.6 },
      { x: 0.8, y: -0.05 },
      { x: 0.2, y: 0.2 },
      { x: -0.1, y: 0.1 },
      { x: -0.25, y: -0.3 },
    ],
  },
  {
    color: 'rgb(30 30 26 / 20%)',
    corners: [
      { x: -0.65, y: -0.45 },
      { x: -0.25, y: -0.3 },
      { x: -0.1, y: 0.1 },
      { x: -0.45, y: 0.6 },
      { x: -0.88, y: 0.2 },
    ],
  },
  {
    color: 'rgb(30 30 26 / 12%)',
    corners: [
      { x: 0.2, y: 0.2 },
      { x: 0.5, y: 0.4 },
      { x: 0.35, y: 0.75 },
      { x: -0.1, y: 0.88 },
      { x: -0.45, y: 0.6 },
      { x: -0.1, y: 0.1 },
    ],
  },
];
/** The grain of a plank whose length and thickness are 1, from its center. Uneven, as wood is. */
const WOOD_GRAIN_LINES = [
  { fromX: -0.42, toX: 0.1, y: -0.22 },
  { fromX: 0.18, toX: 0.42, y: -0.18 },
  { fromX: -0.34, toX: 0.36, y: 0.04 },
  { fromX: -0.42, toX: -0.05, y: 0.26 },
  { fromX: 0.04, toX: 0.38, y: 0.24 },
];

/** Built once for a level. Unless said otherwise, each one is around the origin for a shape of radius 1. */
export type HazardGradients = {
  lavaDropGradient: CanvasGradient;
  rockGradient: CanvasGradient;
  bladeGradient: CanvasGradient;
  hubGradient: CanvasGradient;
  /** For a plank whose thickness is 1. */
  plankGradient: CanvasGradient;
  bombWarningGradient: CanvasGradient;
  explosionFlashGradient: CanvasGradient;
};

export function createHazardGradients(context: CanvasRenderingContext2D): HazardGradients {
  return {
    lavaDropGradient: addColorStops(context.createRadialGradient(-0.15, 0.1, 0, 0, 0, 1.6), [
      [0, '#fffbd0'],
      [0.25, '#ffd83d'],
      [0.5, '#ff8a14'],
      [0.8, '#d63a06'],
      [1, '#a82400'],
    ]),
    rockGradient: addColorStops(context.createRadialGradient(-0.4, -0.45, 0.05, 0, 0, 1), [
      [0, '#dcdad2'],
      [0.4, '#a5a39b'],
      [0.8, '#6f6d66'],
      [1, '#45433e'],
    ]),
    bladeGradient: addColorStops(context.createRadialGradient(0, 0, 0.2, 0, 0, SAW_DISC_RADIUS), [
      [0, '#8f9ba5'],
      [0.45, '#e9eef2'],
      [0.6, '#b3bec7'],
      [0.85, '#dfe5ea'],
      [1, '#8a96a0'],
    ]),
    hubGradient: addColorStops(context.createRadialGradient(-0.3, -0.35, 0, 0, 0, 1), [
      [0, '#ff9c8a'],
      [0.45, '#d9352a'],
      [1, '#7d120d'],
    ]),
    plankGradient: addColorStops(context.createLinearGradient(0, -0.5, 0, 0.5), [
      [0, '#f2cd92'],
      [0.35, '#d7a05c'],
      [1, '#9a6229'],
    ]),
    bombWarningGradient: addColorStops(context.createRadialGradient(0, 0, 0, 0, 0, 1), [
      [0, 'rgb(255 30 20 / 95%)'],
      [0.55, 'rgb(255 40 20 / 75%)'],
      [1, 'rgb(255 60 20 / 0%)'],
    ]),
    explosionFlashGradient: addColorStops(context.createRadialGradient(0, 0, 0, 0, 0, 1), [
      [0, 'rgb(255 252 220 / 100%)'],
      [0.3, 'rgb(255 214 80 / 95%)'],
      [0.65, 'rgb(255 122 20 / 75%)'],
      [1, 'rgb(230 60 0 / 0%)'],
    ]),
  };
}

/** From the top of the pool, at height 0, to its bottom. */
export function createLavaPoolGradient(context: CanvasRenderingContext2D, lavaPool: LavaPool): CanvasGradient {
  return addColorStops(context.createLinearGradient(0, 0, 0, lavaPool.height), [
    [0, '#ffc02e'],
    [0.18, '#ff8a1a'],
    [0.5, '#e8420f'],
    [1, '#8f1206'],
  ]);
}

export function drawLavaPool(
  context: CanvasRenderingContext2D,
  lavaPool: LavaPool,
  lavaPoolGradient: CanvasGradient,
  animationSeconds: number,
): void {
  const { width, height } = lavaPool;
  // The waves only dip below the top of the deadly zone: lava that is drawn is always lava that hurts.
  const surfacePoints = createWavePoints(width, animationSeconds * 2);
  const innerWavePoints = createWavePoints(width, 2 - animationSeconds * 1.4).map(({ x, y }) => ({ x, y: y + 0.28 }));
  context.save();
  context.translate(lavaPool.centerX - width / 2, lavaPool.centerY - height / 2);
  context.beginPath();
  addLineToPath(context, [...surfacePoints, { x: width, y: height }, { x: 0, y: height }]);
  context.closePath();
  context.fillStyle = lavaPoolGradient;
  context.fill();
  context.beginPath();
  addLineToPath(context, [...surfacePoints, ...innerWavePoints.reverse()]);
  context.closePath();
  context.fillStyle = 'rgb(255 214 74 / 55%)';
  context.fill();
  drawLavaBubbles(context, lavaPool, animationSeconds);

  context.beginPath();
  addLineToPath(context, surfacePoints);
  context.lineJoin = 'round';
  context.lineWidth = 0.09;
  context.strokeStyle = '#ffe35c';
  context.stroke();
  context.lineWidth = 0.03;
  context.strokeStyle = '#fffbe0';
  context.stroke();
  context.restore();
}

function createWavePoints(widthMeters: number, phaseRadians: number): WorldPoint[] {
  const pointCount = Math.max(1, Math.ceil(widthMeters / LAVA_WAVE_POINT_DISTANCE_METERS)) + 1;
  return Array.from({ length: pointCount }, (_unusedValue, pointIndex) => {
    const x = (widthMeters * pointIndex) / (pointCount - 1);
    const wavePhase = (x / LAVA_WAVE_LENGTH_METERS) * 2 * Math.PI + phaseRadians;
    return { x, y: ((1 + Math.sin(wavePhase)) / 2) * LAVA_WAVE_HEIGHT_METERS };
  });
}

/** The origin is the top left corner of the pool. */
function drawLavaBubbles(context: CanvasRenderingContext2D, lavaPool: LavaPool, animationSeconds: number): void {
  const bubbleCount = Math.max(2, Math.round(lavaPool.width / LAVA_BUBBLE_SPACING_METERS));
  const bubblePath = new Path2D();
  const highlightPath = new Path2D();
  for (let bubbleIndex = 0; bubbleIndex < bubbleCount; bubbleIndex += 1) {
    // Multiples of the golden ratio spread the bubbles evenly without a visible order.
    const spread = (bubbleIndex * 0.618 + 0.3) % 1;
    const riseSeconds = 3.5 + (bubbleIndex % 3) * 1.1;
    const riseFraction = (animationSeconds / riseSeconds + spread * 3) % 1;
    const radius = 0.03 + 0.07 * riseFraction;
    const center = {
      x: 0.15 + spread * (lavaPool.width - 0.3),
      y: lavaPool.height - riseFraction * (lavaPool.height - LAVA_WAVE_HEIGHT_METERS - radius),
    };
    addCircleToPath(bubblePath, center, radius);
    addCircleToPath(highlightPath, { x: center.x - radius * 0.3, y: center.y - radius * 0.35 }, radius * 0.3);
  }
  context.fillStyle = 'rgb(255 178 48 / 60%)';
  context.fill(bubblePath);
  context.lineWidth = 0.02;
  context.strokeStyle = 'rgb(255 236 140 / 85%)';
  context.stroke(bubblePath);
  context.fillStyle = 'rgb(255 255 235 / 90%)';
  context.fill(highlightPath);
}

export function drawLavaDrop(
  context: CanvasRenderingContext2D,
  center: WorldPoint,
  { lavaDropGradient }: HazardGradients,
): void {
  fillTeardrop(context, center, LAVA_DROP_RADIUS_METERS, lavaDropGradient);
}

export function drawBoulder(
  context: CanvasRenderingContext2D,
  { x, y, radius, angleRadians }: BoulderSnapshot,
  { rockGradient }: HazardGradients,
): void {
  // The light stays at the top left while the rock turns under it.
  fillCircleWithUnitGradient(context, { x, y }, radius, rockGradient);
  context.save();
  context.translate(x, y);
  context.scale(radius, radius);
  context.save();
  context.rotate(angleRadians);
  for (const { color, corners } of BOULDER_FACETS) {
    context.beginPath();
    addLineToPath(context, corners);
    context.closePath();
    context.fillStyle = color;
    context.fill();
  }
  context.lineCap = 'round';
  context.lineJoin = 'round';
  // The light edge beside each pit and crack gives it depth.
  for (const { shift, lineWidth, crackColor } of [
    { shift: 0.025, lineWidth: 0.035, crackColor: 'rgb(255 255 255 / 40%)' },
    { shift: 0, lineWidth: 0.035, crackColor: '#45423c' },
  ]) {
    context.beginPath();
    for (const { x: pitX, y: pitY, radius: pitRadius } of BOULDER_PITS) {
      addCircleToPath(context, { x: pitX + shift, y: pitY + shift }, pitRadius);
    }
    context.fillStyle = crackColor;
    context.fill();
    context.beginPath();
    for (const boulderCrack of BOULDER_CRACKS) {
      addLineToPath(
        context,
        boulderCrack.map((crackPoint) => ({ x: crackPoint.x + shift, y: crackPoint.y + shift })),
      );
    }
    context.lineWidth = lineWidth;
    context.strokeStyle = crackColor;
    context.stroke();
  }
  context.restore();
  // Inside the radius, so the rock is exactly as big as its body.
  context.beginPath();
  context.arc(0, 0, 0.965, 0, Math.PI * 2);
  context.lineWidth = 0.07;
  context.strokeStyle = '#33312d';
  context.stroke();
  context.restore();
}

export function drawBomb(
  context: CanvasRenderingContext2D,
  bombSnapshot: BombSnapshot,
  { bombWarningGradient }: HazardGradients,
): void {
  const { secondsUntilExplosion } = bombSnapshot;
  if (secondsUntilExplosion <= 1) {
    const warningRadius = BOMB_RADIUS_METERS * (1.9 + 0.35 * Math.sin(secondsUntilExplosion * 25));
    fillCircleWithUnitGradient(context, bombSnapshot, warningRadius, bombWarningGradient);
  }
  context.save();
  context.translate(bombSnapshot.x, bombSnapshot.y);
  context.save();
  context.rotate(bombSnapshot.angleRadians);
  // The ball is at the lower left of the glyph, opposite the fuse, and it is the ball that belongs on the body.
  context.translate(0.08 * BOMB_FONT_SIZE_METERS, -0.09 * BOMB_FONT_SIZE_METERS);
  drawEmojiAtOrigin(context, '💣', BOMB_FONT_SIZE_METERS);
  context.restore();

  // Outside the rotation: the number stays upright while the bomb rolls.
  context.scale(1 / TEXT_PIXELS_PER_METER, 1 / TEXT_PIXELS_PER_METER);
  setTextStyle(context, 1.15 * BOMB_RADIUS_METERS * TEXT_PIXELS_PER_METER);
  const secondsText = String(Math.ceil(secondsUntilExplosion));
  context.lineJoin = 'round';
  context.lineWidth = 0.09 * TEXT_PIXELS_PER_METER;
  context.strokeStyle = '#141414';
  context.strokeText(secondsText, 0, 0);
  context.fillStyle = '#ffffff';
  context.fillText(secondsText, 0, 0);
  context.restore();
}

export function drawExplosion(
  context: CanvasRenderingContext2D,
  explosionSnapshot: ExplosionSnapshot,
  { explosionFlashGradient }: HazardGradients,
): void {
  const progress = Math.min(1, explosionSnapshot.ageSeconds / EXPLOSION_VISIBLE_SECONDS);
  // The square root makes it jump out at once and slow down towards its full size.
  const growth = Math.sqrt(progress);
  context.save();
  context.globalAlpha = 1 - progress * progress;
  fillCircleWithUnitGradient(context, explosionSnapshot, BOMB_BLAST_RADIUS_METERS * growth, explosionFlashGradient);
  context.translate(explosionSnapshot.x, explosionSnapshot.y);
  // The size of the font stays the same while it grows: a new size on every frame would draw a new glyph each time.
  const glyphScale = 0.25 + 0.75 * growth;
  context.scale(glyphScale, glyphScale);
  drawEmojiAtOrigin(context, '💥', 1.3 * BOMB_BLAST_RADIUS_METERS);
  context.restore();
}

export function drawSawBlade(
  context: CanvasRenderingContext2D,
  { x, y, radius, angleRadians }: SawBladeSnapshot,
  { bladeGradient, hubGradient }: HazardGradients,
): void {
  context.save();
  context.translate(x, y);
  context.scale(radius, radius);
  context.save();
  context.rotate(angleRadians);
  drawSawTeeth(context);
  context.restore();

  context.beginPath();
  context.arc(0, 0, SAW_DISC_RADIUS, 0, Math.PI * 2);
  context.fillStyle = bladeGradient;
  context.fill();
  // Two opposite reflections. They do not turn with the blade, as light on a spinning disc does not.
  context.beginPath();
  for (const reflectionAngle of [-2.6, -2.6 + Math.PI]) {
    context.moveTo(0, 0);
    context.arc(0, 0, SAW_DISC_RADIUS, reflectionAngle, reflectionAngle + 0.6);
    context.closePath();
  }
  context.fillStyle = 'rgb(255 255 255 / 55%)';
  context.fill();
  context.beginPath();
  context.arc(0, 0, SAW_DISC_RADIUS, 0, Math.PI * 2);
  context.lineWidth = 0.04;
  context.strokeStyle = '#5a6670';
  context.stroke();

  fillCircleWithUnitGradient(context, { x: 0, y: 0 }, 0.36, hubGradient);
  context.beginPath();
  context.arc(0, 0, 0.36, 0, Math.PI * 2);
  context.strokeStyle = '#4d0b08';
  context.stroke();
  context.rotate(angleRadians);
  drawHubBolt(context);
  context.restore();
}

/** On a blade of radius 1, whose disc covers the roots of the teeth. */
function drawSawTeeth(context: CanvasRenderingContext2D): void {
  const lightSidePath = new Path2D();
  const darkSidePath = new Path2D();
  const toothAngle = (2 * Math.PI) / SAW_TOOTH_COUNT;
  const rootRadius = SAW_DISC_RADIUS - 0.04;
  for (let toothIndex = 0; toothIndex < SAW_TOOTH_COUNT; toothIndex += 1) {
    const rootAngle = toothIndex * toothAngle;
    const toothBack = pointOnCircle(rootRadius, rootAngle);
    const toothMiddle = pointOnCircle(rootRadius, rootAngle + toothAngle * 0.6);
    const toothFront = pointOnCircle(rootRadius, rootAngle + toothAngle);
    // The tip is right over the front, which leans every tooth to the direction of the spin.
    const tip = pointOnCircle(1, rootAngle + toothAngle);
    addLineToPath(lightSidePath, [toothBack, tip, toothMiddle]);
    lightSidePath.closePath();
    addLineToPath(darkSidePath, [toothMiddle, tip, toothFront]);
    darkSidePath.closePath();
  }
  context.lineWidth = 0.05;
  context.lineJoin = 'round';
  context.strokeStyle = '#3c464f';
  context.stroke(lightSidePath);
  context.stroke(darkSidePath);
  context.fillStyle = '#eef2f5';
  context.fill(lightSidePath);
  context.fillStyle = '#6f7b85';
  context.fill(darkSidePath);
}

/** On a blade of radius 1. Its corners are what shows the spin near the center. */
function drawHubBolt(context: CanvasRenderingContext2D): void {
  context.beginPath();
  addLineToPath(
    context,
    Array.from({ length: 6 }, (_unusedValue, cornerIndex) => pointOnCircle(0.17, (cornerIndex * Math.PI) / 3)),
  );
  context.closePath();
  context.fillStyle = '#d5dce2';
  context.fill();
  context.lineWidth = 0.035;
  context.strokeStyle = '#3c464f';
  context.stroke();
  context.beginPath();
  context.moveTo(-0.09, 0);
  context.lineTo(0.09, 0);
  context.stroke();
}

function pointOnCircle(radius: number, angleRadians: number): WorldPoint {
  return { x: Math.cos(angleRadians) * radius, y: Math.sin(angleRadians) * radius };
}

export function drawLooseBox(
  context: CanvasRenderingContext2D,
  { centerX, centerY, width, height, angleRadians }: LooseBoxSnapshot,
  { plankGradient }: HazardGradients,
): void {
  // Always drawn lying along its longer side, where the grain runs, and turned a quarter when it stands.
  const length = Math.max(width, height);
  const thickness = Math.min(width, height);
  const plankCount = Math.max(1, Math.round(thickness / PLANK_THICKNESS_METERS));
  const plankThickness = thickness / plankCount;
  context.save();
  context.translate(centerX, centerY);
  context.rotate(width >= height ? angleRadians : angleRadians + Math.PI / 2);
  context.lineCap = 'round';
  context.lineJoin = 'miter';
  for (let plankIndex = 0; plankIndex < plankCount; plankIndex += 1) {
    context.save();
    context.translate(0, -thickness / 2 + (plankIndex + 0.5) * plankThickness);
    drawPlank(context, length, plankThickness, plankGradient);
    context.restore();
  }
  const frameWidth = 0.055;
  context.lineWidth = frameWidth;
  context.strokeStyle = '#5a3413';
  // Inside the box, so that two boxes resting on each other do not look overlapping.
  context.strokeRect(
    (frameWidth - length) / 2,
    (frameWidth - thickness) / 2,
    length - frameWidth,
    thickness - frameWidth,
  );
  context.restore();
}

/** The origin is the center of the plank. */
function drawPlank(
  context: CanvasRenderingContext2D,
  length: number,
  plankThickness: number,
  plankGradient: CanvasGradient,
): void {
  context.save();
  context.scale(1, plankThickness);
  context.fillStyle = plankGradient;
  context.fillRect(-length / 2, -0.5, length, 1);
  context.restore();

  context.beginPath();
  for (const { fromX, toX, y } of WOOD_GRAIN_LINES) {
    context.moveTo(fromX * length, y * plankThickness);
    context.quadraticCurveTo(
      ((fromX + toX) / 2) * length,
      (y + 0.1) * plankThickness,
      toX * length,
      y * plankThickness,
    );
  }
  context.lineWidth = 0.022;
  context.strokeStyle = 'rgb(110 64 22 / 65%)';
  context.stroke();
  // The gap below this plank; the lowest one is covered by the frame.
  context.lineCap = 'butt';
  context.beginPath();
  context.moveTo(-length / 2, plankThickness / 2);
  context.lineTo(length / 2, plankThickness / 2);
  context.lineWidth = 0.035;
  context.strokeStyle = '#5a3413';
  context.stroke();

  const nailRadius = Math.min(0.045, plankThickness * 0.15);
  const nailDistanceFromEnd = Math.min(0.17, length * 0.12);
  for (const nailX of [nailDistanceFromEnd - length / 2, length / 2 - nailDistanceFromEnd]) {
    context.beginPath();
    context.arc(nailX, 0, nailRadius, 0, Math.PI * 2);
    context.fillStyle = '#4b5259';
    context.fill();
    context.beginPath();
    context.arc(nailX - nailRadius * 0.3, -nailRadius * 0.3, nailRadius * 0.45, 0, Math.PI * 2);
    context.fillStyle = '#dfe5ea';
    context.fill();
  }
}
