import {
  addColorStops,
  createSprite,
  fillEllipse,
  tracePolygon,
  traceRoundedRectangle,
  type Sprite,
} from './shooter-drawing';
import { BOSS_RADIUS } from './stage-plan';

// The soldiers and the boss are drawn around (0, 0) for a body of radius 1, and scaled to their own radius when placed.
const SOLDIER_BOX = { left: -1.6, top: -3, width: 3.2, height: 4.7 };
const BOSS_BOX = { left: -1.8, top: -2.2, width: 3.6, height: 3.5 };
/** In road units: a bullet has one size. */
const BULLET_BOX = { left: -0.17, top: -0.34, width: 0.34, height: 0.9 };
/** A soldier's picture is made for this radius, the largest one drawn, and only ever scaled down. */
const LARGEST_SOLDIER_RADIUS = 0.34;
const OUTLINE_WIDTH = 0.13;

/** How far one leg is forward and the other back, in the pictures of one run cycle. */
const RUN_CYCLE_LEG_OFFSETS = [0, 0.24, 0, -0.24];

export type ShooterFigures = {
  /** One picture for each moment of the run. */
  squadSoldierRunCycle: Sprite[];
  enemySoldierRunCycle: Sprite[];
  boss: Sprite;
  bullet: Sprite;
};

let figuresCache: { unitPixels: number; figures: ShooterFigures } | null = null;

/** Called while the context is scaled to road units: the pictures are made at the size they take on the screen. */
export function getShooterFigures(context: CanvasRenderingContext2D): ShooterFigures {
  const unitPixels = context.getTransform().a;
  if (figuresCache?.unitPixels === unitPixels) return figuresCache.figures;
  const soldierPixels = unitPixels * LARGEST_SOLDIER_RADIUS;
  const figures = {
    squadSoldierRunCycle: RUN_CYCLE_LEG_OFFSETS.map((legOffset) =>
      createSprite(SOLDIER_BOX, soldierPixels, (spriteContext) => drawSquadSoldier(spriteContext, legOffset)),
    ),
    enemySoldierRunCycle: RUN_CYCLE_LEG_OFFSETS.map((legOffset) =>
      createSprite(SOLDIER_BOX, soldierPixels, (spriteContext) => drawEnemySoldier(spriteContext, legOffset)),
    ),
    boss: createSprite(BOSS_BOX, unitPixels * BOSS_RADIUS, drawBoss),
    bullet: createSprite(BULLET_BOX, unitPixels, drawBullet),
  };
  figuresCache = { unitPixels, figures };
  return figures;
}

function fillAndOutline(
  context: CanvasRenderingContext2D,
  fillStyle: string | CanvasGradient,
  outlineColor: string,
  outlineWidth: number,
): void {
  context.fillStyle = fillStyle;
  context.fill();
  context.lineWidth = outlineWidth;
  context.lineJoin = 'round';
  context.strokeStyle = outlineColor;
  context.stroke();
}

function createBallGradient(
  context: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radius: number,
  lightColor: string,
  middleColor: string,
  darkColor: string,
): CanvasGradient {
  const ballGradient = context.createRadialGradient(
    centerX - radius * 0.35,
    centerY - radius * 0.45,
    radius * 0.05,
    centerX,
    centerY,
    radius,
  );
  return addColorStops(ballGradient, [
    [0, lightColor],
    [0.45, middleColor],
    [1, darkColor],
  ]);
}

function traceCircle(context: CanvasRenderingContext2D, centerX: number, centerY: number, radius: number): void {
  context.beginPath();
  context.arc(centerX, centerY, radius, 0, Math.PI * 2);
}

function drawRunningLegs(
  context: CanvasRenderingContext2D,
  legOffset: number,
  legColor: string,
  outlineColor: string,
): void {
  for (const [legLeft, legShift] of [
    [-0.62, legOffset],
    [0.1, -legOffset],
  ] as const) {
    traceRoundedRectangle(context, legLeft, 0.35, 0.52, 0.85 + legShift, 0.18);
    fillAndOutline(context, legColor, outlineColor, OUTLINE_WIDTH);
  }
}

/** Seen from behind: he runs and fires away from the player. */
function drawSquadSoldier(context: CanvasRenderingContext2D, legOffset: number): void {
  const outlineColor = '#0d1f55';
  fillEllipse(context, 0.05, 1.2, 1.05, 0.36, 'rgb(18 16 44 / 38%)');
  drawRunningLegs(context, legOffset, '#1f3c94', outlineColor);

  traceRoundedRectangle(context, 0.6, -2.55, 0.26, 1.2, 0.06);
  fillAndOutline(context, '#5d6480', '#171a33', 0.09);
  traceRoundedRectangle(context, 0.5, -1.55, 0.46, 1.4, 0.1);
  fillAndOutline(context, '#343a56', '#171a33', 0.09);

  const torsoGradient = addColorStops(context.createLinearGradient(-0.8, 0, 0.8, 0), [
    [0, '#4a93ff'],
    [0.55, '#2b6cf0'],
    [1, '#1a47b8'],
  ]);
  traceRoundedRectangle(context, -0.8, -0.6, 1.6, 1.35, 0.4);
  fillAndOutline(context, torsoGradient, outlineColor, OUTLINE_WIDTH);
  traceRoundedRectangle(context, -0.46, -0.3, 0.92, 0.85, 0.2);
  fillAndOutline(context, '#1c3f9e', outlineColor, 0.08);
  context.fillStyle = '#ffcf4d';
  context.fillRect(-0.4, 0.02, 0.8, 0.14);
  traceCircle(context, 0.74, -0.28, 0.24);
  fillAndOutline(context, '#ffd3a8', outlineColor, 0.09);

  const helmetGradient = createBallGradient(context, 0, -1, 0.82, '#bfe0ff', '#3f8bff', '#1746b4');
  traceCircle(context, 0, -1, 0.8);
  fillAndOutline(context, helmetGradient, outlineColor, OUTLINE_WIDTH);
  traceRoundedRectangle(context, -0.84, -0.78, 1.68, 0.26, 0.12);
  fillAndOutline(context, '#2358cf', outlineColor, 0.08);
  fillEllipse(context, -0.28, -1.4, 0.26, 0.15, 'rgb(255 255 255 / 75%)');
}

/** Seen from the front, eyes and blade toward the player. */
function drawEnemySoldier(context: CanvasRenderingContext2D, legOffset: number): void {
  const outlineColor = '#4a0a18';
  fillEllipse(context, 0.05, 1.2, 1.05, 0.36, 'rgb(18 16 44 / 38%)');
  drawRunningLegs(context, legOffset, '#6d1626', outlineColor);

  tracePolygon(context, [
    [-1.24, -0.1],
    [-1.3, -1.75],
    [-1.08, -2.2],
    [-0.84, -1.75],
    [-0.88, -0.1],
  ]);
  fillAndOutline(context, '#dfe5f5', '#3a3f5c', 0.09);
  traceRoundedRectangle(context, -1.42, -0.25, 0.74, 0.2, 0.08);
  fillAndOutline(context, '#ffb43c', outlineColor, 0.08);

  const torsoGradient = addColorStops(context.createLinearGradient(-0.8, 0, 0.8, 0), [
    [0, '#ff6b5e'],
    [0.5, '#e2322f'],
    [1, '#a3142a'],
  ]);
  traceRoundedRectangle(context, -0.8, -0.6, 1.6, 1.35, 0.4);
  fillAndOutline(context, torsoGradient, outlineColor, OUTLINE_WIDTH);
  context.fillStyle = '#4a0a18';
  context.fillRect(-0.74, 0.3, 1.48, 0.2);
  context.fillStyle = '#ffb43c';
  context.fillRect(-0.16, 0.27, 0.32, 0.26);
  traceCircle(context, -1.02, 0.02, 0.24);
  fillAndOutline(context, '#8f1426', outlineColor, 0.09);

  tracePolygon(context, [
    [-0.24, -1.65],
    [0, -2.6],
    [0.24, -1.65],
  ]);
  fillAndOutline(context, '#ffe3b0', outlineColor, 0.1);
  const helmetGradient = createBallGradient(context, 0, -1, 0.82, '#ffb1a0', '#e8362f', '#96102a');
  traceCircle(context, 0, -1, 0.8);
  fillAndOutline(context, helmetGradient, outlineColor, OUTLINE_WIDTH);
  traceRoundedRectangle(context, -0.6, -1.1, 1.2, 0.52, 0.2);
  context.fillStyle = '#2a0710';
  context.fill();
  drawAngryEyes(context, 0.3, -0.84, 0.17);
}

function drawAngryEyes(
  context: CanvasRenderingContext2D,
  distanceFromMiddle: number,
  centerY: number,
  size: number,
): void {
  for (const side of [-1, 1]) {
    const eyeX = side * distanceFromMiddle;
    tracePolygon(context, [
      [eyeX - side * size * 1.1, centerY + size * 0.2],
      [eyeX + side * size * 1.1, centerY - size * 0.9],
      [eyeX + side * size * 0.9, centerY + size * 0.7],
      [eyeX - side * size * 0.6, centerY + size * 0.9],
    ]);
    context.fillStyle = '#ffe14d';
    context.fill();
  }
}

/** A giant in black iron: horns, spiked shoulders and a mace, several times the height of a soldier. */
function drawBoss(context: CanvasRenderingContext2D): void {
  const outlineColor = '#1d0714';
  const outlineWidth = 0.05;
  const ironGradient = addColorStops(context.createLinearGradient(-0.8, 0, 0.8, 0), [
    [0, '#6b5a80'],
    [0.4, '#43355a'],
    [1, '#241a38'],
  ]);
  fillEllipse(context, 0.03, 1.08, 1.25, 0.2, 'rgb(14 10 34 / 50%)');

  for (const side of [-1, 1]) {
    traceRoundedRectangle(context, side * 0.36 - 0.24, 0.45, 0.48, 0.62, 0.1);
    fillAndOutline(context, ironGradient, outlineColor, outlineWidth);
    traceRoundedRectangle(context, side * 0.38 - 0.31, 0.88, 0.62, 0.26, 0.1);
    fillAndOutline(context, '#8e1a2f', outlineColor, outlineWidth);
  }

  drawBossMace(context, outlineColor, outlineWidth);
  for (const side of [-1, 1]) {
    context.beginPath();
    context.moveTo(side * 0.82, -0.5);
    context.quadraticCurveTo(side * 1.42, -0.2, side * 1.24, 0.34);
    context.lineTo(side * 0.96, 0.32);
    context.quadraticCurveTo(side * 1.02, -0.02, side * 0.68, -0.12);
    context.closePath();
    fillAndOutline(context, '#b5243a', outlineColor, outlineWidth);
    traceCircle(context, side * 1.12, 0.42, 0.24);
    fillAndOutline(
      context,
      createBallGradient(context, side * 1.12, 0.42, 0.24, '#9d8bb8', '#4d3d68', '#241a38'),
      outlineColor,
      outlineWidth,
    );
  }

  context.beginPath();
  context.moveTo(-0.9, -0.62);
  context.quadraticCurveTo(0, -0.95, 0.9, -0.62);
  context.quadraticCurveTo(0.95, 0.1, 0.6, 0.66);
  context.lineTo(-0.6, 0.66);
  context.quadraticCurveTo(-0.95, 0.1, -0.9, -0.62);
  context.closePath();
  const torsoGradient = addColorStops(context.createLinearGradient(-0.9, -0.6, 0.9, 0.6), [
    [0, '#ff6a50'],
    [0.4, '#c9233a'],
    [1, '#6d0f2a'],
  ]);
  fillAndOutline(context, torsoGradient, outlineColor, outlineWidth);
  tracePolygon(context, [
    [-0.52, -0.5],
    [0.52, -0.5],
    [0.42, 0.12],
    [0, 0.4],
    [-0.42, 0.12],
  ]);
  fillAndOutline(context, ironGradient, outlineColor, outlineWidth * 0.8);
  drawBossSkullEmblem(context);
  context.fillStyle = '#2a1020';
  context.fillRect(-0.63, 0.46, 1.26, 0.19);
  traceRoundedRectangle(context, -0.17, 0.42, 0.34, 0.27, 0.06);
  fillAndOutline(context, '#ffc04a', outlineColor, outlineWidth * 0.8);

  for (const side of [-1, 1]) drawBossShoulder(context, side, outlineColor, outlineWidth);
  drawBossHead(context, ironGradient, outlineColor, outlineWidth);
}

function drawBossMace(context: CanvasRenderingContext2D, outlineColor: string, outlineWidth: number): void {
  traceRoundedRectangle(context, 1.05, -1.2, 0.14, 2.05, 0.05);
  fillAndOutline(context, '#8a5a3a', outlineColor, outlineWidth);
  const maceX = 1.12;
  const maceY = -1.42;
  for (let spikeIndex = 0; spikeIndex < 8; spikeIndex += 1) {
    const spikeRadians = (spikeIndex * Math.PI) / 4;
    const sideRadians = 0.32;
    tracePolygon(context, [
      [maceX + Math.cos(spikeRadians - sideRadians) * 0.33, maceY + Math.sin(spikeRadians - sideRadians) * 0.33],
      [maceX + Math.cos(spikeRadians) * 0.62, maceY + Math.sin(spikeRadians) * 0.62],
      [maceX + Math.cos(spikeRadians + sideRadians) * 0.33, maceY + Math.sin(spikeRadians + sideRadians) * 0.33],
    ]);
    fillAndOutline(context, '#ffe9c4', outlineColor, outlineWidth * 0.8);
  }
  traceCircle(context, maceX, maceY, 0.37);
  fillAndOutline(
    context,
    createBallGradient(context, maceX, maceY, 0.37, '#b9add0', '#5a4a76', '#241a38'),
    outlineColor,
    outlineWidth,
  );
}

function drawBossSkullEmblem(context: CanvasRenderingContext2D): void {
  context.fillStyle = '#ffe9c4';
  traceCircle(context, 0, -0.14, 0.2);
  context.fill();
  context.fillRect(-0.11, -0.02, 0.22, 0.16);
  context.fillStyle = '#2a1020';
  for (const side of [-1, 1]) {
    traceCircle(context, side * 0.08, -0.13, 0.055);
    context.fill();
  }
  context.fillRect(-0.05, 0.05, 0.025, 0.09);
  context.fillRect(0.025, 0.05, 0.025, 0.09);
}

function drawBossShoulder(
  context: CanvasRenderingContext2D,
  side: number,
  outlineColor: string,
  outlineWidth: number,
): void {
  const shoulderX = side * 0.9;
  const shoulderY = -0.56;
  for (const leanRadians of [-0.75, 0, 0.75]) {
    const spikeRadians = -Math.PI / 2 + side * 0.45 + leanRadians;
    const baseHalfRadians = 0.27;
    tracePolygon(context, [
      [
        shoulderX + Math.cos(spikeRadians - baseHalfRadians) * 0.36,
        shoulderY + Math.sin(spikeRadians - baseHalfRadians) * 0.36,
      ],
      [shoulderX + Math.cos(spikeRadians) * 0.68, shoulderY + Math.sin(spikeRadians) * 0.68],
      [
        shoulderX + Math.cos(spikeRadians + baseHalfRadians) * 0.36,
        shoulderY + Math.sin(spikeRadians + baseHalfRadians) * 0.36,
      ],
    ]);
    fillAndOutline(context, '#ffe9c4', outlineColor, outlineWidth * 0.8);
  }
  traceCircle(context, shoulderX, shoulderY, 0.4);
  fillAndOutline(
    context,
    createBallGradient(context, shoulderX, shoulderY, 0.4, '#ff9b80', '#cf2a3c', '#6d0f2a'),
    outlineColor,
    outlineWidth,
  );
}

function drawBossHead(
  context: CanvasRenderingContext2D,
  ironGradient: CanvasGradient,
  outlineColor: string,
  outlineWidth: number,
): void {
  for (const side of [-1, 1]) {
    context.beginPath();
    context.moveTo(side * 0.3, -1.16);
    context.quadraticCurveTo(side * 0.86, -1.2, side * 0.72, -1.95);
    context.quadraticCurveTo(side * 0.58, -1.52, side * 0.2, -1.5);
    context.closePath();
    fillAndOutline(context, '#ffe9c4', outlineColor, outlineWidth);
  }
  context.beginPath();
  context.moveTo(-0.46, -1.1);
  context.quadraticCurveTo(-0.44, -1.68, 0, -1.7);
  context.quadraticCurveTo(0.44, -1.68, 0.46, -1.1);
  context.quadraticCurveTo(0.42, -0.62, 0, -0.5);
  context.quadraticCurveTo(-0.42, -0.62, -0.46, -1.1);
  context.closePath();
  fillAndOutline(context, ironGradient, outlineColor, outlineWidth);
  fillEllipse(context, -0.17, -1.5, 0.13, 0.07, 'rgb(255 255 255 / 40%)');
  traceRoundedRectangle(context, -0.36, -1.24, 0.72, 0.32, 0.1);
  context.fillStyle = '#16060f';
  context.fill();
  drawAngryEyes(context, 0.18, -1.08, 0.13);
  for (const gapX of [-0.15, -0.03, 0.09]) {
    context.fillStyle = '#16060f';
    context.fillRect(gapX, -0.84, 0.06, 0.2);
  }
  for (const side of [-1, 1]) {
    tracePolygon(context, [
      [side * 0.2, -0.66],
      [side * 0.38, -1.0],
      [side * 0.34, -0.62],
    ]);
    fillAndOutline(context, '#ffffff', outlineColor, outlineWidth * 0.7);
  }
}

function drawBullet(context: CanvasRenderingContext2D): void {
  const tailGradient = addColorStops(context.createLinearGradient(0, -0.3, 0, 0.52), [
    [0, 'rgb(255 190 40 / 95%)'],
    [0.35, 'rgb(255 140 30 / 60%)'],
    [1, 'rgb(255 110 20 / 0%)'],
  ]);
  traceRoundedRectangle(context, -0.085, -0.32, 0.17, 0.84, 0.085);
  context.fillStyle = tailGradient;
  context.fill();
  const coreGradient = addColorStops(context.createLinearGradient(0, -0.26, 0, 0.2), [
    [0, '#ffffff'],
    [0.6, '#fff3a6'],
    [1, 'rgb(255 236 130 / 0%)'],
  ]);
  traceRoundedRectangle(context, -0.045, -0.28, 0.09, 0.36, 0.045);
  context.fillStyle = coreGradient;
  context.fill();
}
