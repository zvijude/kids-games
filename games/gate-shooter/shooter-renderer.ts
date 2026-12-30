import {
  addColorStops,
  drawOutlinedNumber,
  drawSprite,
  fillGlow,
  fontSizeToFit,
  scaleToRoadUnits,
  traceRoundedRectangle,
  type Sprite,
} from './shooter-drawing';
import {
  drawFloatingNumbers,
  drawPuffsAndExplosions,
  gateBumpStrength,
  squadGainStrength,
  squadLossStrength,
  type ShooterEffects,
} from './shooter-effects';
import { getShooterFigures, type ShooterFigures } from './shooter-figures';
import { drawGateRow, drawGateRowNumbers, GATE_ROW_HEIGHT } from './shooter-gate-drawing';
import { drawGround, drawSkyAndHaze, HAZE_BOTTOM_Y, RAIL_WIDTH } from './shooter-scenery';
import type { EnemyView, ShooterSimulation } from './shooter-simulation';
import type { ShooterWorldView } from './shooter-world-view';
import type { RoadEdge } from './squad-drag-input';
import { BOSS_RADIUS, ROAD_HEIGHT, ROAD_WIDTH, SQUAD_LINE_Y } from './stage-plan';

const SQUAD_SOLDIER_RADIUS = 0.25;
const SQUAD_NEAREST_TO_EDGE = RAIL_WIDTH + SQUAD_SOLDIER_RADIUS;
const RUN_CYCLES_PER_SECOND = 2.6;
const BADGE_HEIGHT = 0.86;
const BADGE_GAP_UNDER_SQUAD = 0.75;
const BOSS_BAR_WIDTH = 3.6;
const BOSS_BAR_HEIGHT = 0.6;
/** Just above the far end of the road, where the bar waits until the boss has come down enough to carry it. */
const BOSS_BAR_HIGHEST_TOP_Y = -0.75;
const BOSS_BAR_APPEARING_DISTANCE = 1.2;
/** Half of it is past the edge of the road, and of a phone's screen. */
const PUSHED_EDGE_BAR_WIDTH = 0.64;

/** Things that stand on the road are drawn from the far end to the near one, so that the near ones cover the far. */
type StandingThing = { y: number; draw: () => void };

export function renderShooterFrame(
  context: CanvasRenderingContext2D,
  worldView: ShooterWorldView,
  simulation: ShooterSimulation,
  effects: ShooterEffects,
  timeSeconds: number,
): void {
  const enemies = simulation.enemies();
  const squadSoldiers = simulation.squadSoldierPositions();
  // The clock of the stage, which stands still while the stage waits for a touch: nobody runs in place.
  const runSeconds = simulation.elapsedSeconds;
  drawGround(context, worldView, simulation.elapsedSeconds * simulation.stagePlan.scrollSpeed);

  context.save();
  scaleToRoadUnits(context, worldView);
  const figures = getShooterFigures(context);
  const lossStrength = squadLossStrength(effects, timeSeconds);
  if (lossStrength > 0) fillGlow(context, simulation.squadX, SQUAD_LINE_Y, 3.2, 2.2, '255 40 40', 0.8 * lossStrength);
  for (const bullet of simulation.bullets()) drawSprite(context, figures.bullet, bullet.x, bullet.y, 1);

  if (effects.pushedRoadEdge !== null) drawPushedEdgeMarker(context, effects.pushedRoadEdge, timeSeconds);

  const gateRows = simulation.gateRows().map((gateRow) => ({
    gateRow,
    bumpStrengths: {
      left: gateBumpStrength(effects, 'left', gateRow.y, timeSeconds),
      right: gateBumpStrength(effects, 'right', gateRow.y, timeSeconds),
    },
  }));
  // A row that still reaches into the haze is drawn over it: at the fast stages the first choice waits there, and
  // washed-out gates cannot be read.
  const hazedGateRows = gateRows.filter(({ gateRow }) => gateRow.y < HAZE_BOTTOM_Y + GATE_ROW_HEIGHT);
  const standingThings: StandingThing[] = [
    ...gateRows.filter((gateRowDrawing) => !hazedGateRows.includes(gateRowDrawing)).map(({ gateRow, bumpStrengths }) => ({
      y: gateRow.y,
      draw: () => drawGateRow(context, gateRow, bumpStrengths),
    })),
    ...enemies.map((enemy) => ({
      y: enemy.y,
      draw: () => drawEnemy(context, figures, enemy, runSeconds),
    })),
    ...squadSoldiers.map((soldier, soldierIndex) => ({
      y: soldier.y,
      draw: () =>
        drawRunningSoldier(
          context,
          figures.squadSoldierRunCycle,
          // A large squad is wider than its stream of fire, and at the rail its side would be drawn off the screen.
          Math.min(ROAD_WIDTH - SQUAD_NEAREST_TO_EDGE, Math.max(SQUAD_NEAREST_TO_EDGE, soldier.x)),
          soldier.y,
          SQUAD_SOLDIER_RADIUS,
          soldierIndex * 0.37,
          runSeconds,
        ),
    })),
  ].sort((first, second) => first.y - second.y);
  for (const standingThing of standingThings) standingThing.draw();

  drawPuffsAndExplosions(context, effects, timeSeconds);
  context.restore();

  drawSkyAndHaze(context, worldView);

  context.save();
  scaleToRoadUnits(context, worldView);
  for (const { gateRow, bumpStrengths } of hazedGateRows) drawGateRow(context, gateRow, bumpStrengths);
  for (const { gateRow, bumpStrengths } of gateRows) drawGateRowNumbers(context, gateRow, bumpStrengths);
  const screenTopY = -worldView.offsetYPixels / worldView.pixelsPerUnit;
  for (const enemy of enemies) if (enemy.kind === 'boss') drawBossHealth(context, enemy, screenTopY);
  if (simulation.phase === 'waiting') drawDragArrows(context, simulation.squadX, timeSeconds);
  if (simulation.squadSize > 0) {
    // Under the squad: above it the badge lies on the number of the gate the squad is about to pass.
    const squadBottomY = Math.max(SQUAD_LINE_Y, ...squadSoldiers.map((soldier) => soldier.y));
    drawSquadBadge(
      context,
      simulation.squadSize,
      simulation.squadX,
      Math.min(ROAD_HEIGHT - BADGE_HEIGHT / 2 - 0.1, squadBottomY + BADGE_GAP_UNDER_SQUAD),
      squadGainStrength(effects, timeSeconds),
      lossStrength,
    );
  }
  drawFloatingNumbers(context, effects, simulation.squadX, timeSeconds);
  context.restore();
}

function drawRunningSoldier(
  context: CanvasRenderingContext2D,
  runCycle: Sprite[],
  x: number,
  y: number,
  radius: number,
  cycleOffset: number,
  timeSeconds: number,
): void {
  // Each soldier is at another moment of the run; a crowd in step looks like one stamped picture.
  const cyclePosition = (timeSeconds * RUN_CYCLES_PER_SECOND + cycleOffset) % 1;
  const sprite = runCycle[Math.floor(cyclePosition * runCycle.length)];
  if (sprite === undefined) return;
  const bounce = Math.abs(Math.sin(cyclePosition * Math.PI * 2)) * 0.18 * radius;
  drawSprite(context, sprite, x, y - bounce, radius);
}

function drawEnemy(
  context: CanvasRenderingContext2D,
  figures: ShooterFigures,
  enemy: EnemyView,
  timeSeconds: number,
): void {
  if (enemy.kind === 'soldier') {
    // By its place and not by its index: the index of the living changes whenever one of them dies.
    const cycleOffset = enemy.x * 1.7;
    drawRunningSoldier(context, figures.enemySoldierRunCycle, enemy.x, enemy.y, enemy.radius, cycleOffset, timeSeconds);
    return;
  }
  context.save();
  context.translate(enemy.x, enemy.y + enemy.radius);
  // It sways from foot to foot around the ground it stands on.
  context.rotate(Math.sin(timeSeconds * 4) * 0.045);
  const breath = 1 + Math.sin(timeSeconds * 8) * 0.012;
  drawSprite(context, figures.boss, 0, -enemy.radius, enemy.radius * breath);
  context.restore();
}

/**
 * Drawn over the haze: the squad already shoots the boss while his head is still in it, and his remaining health is
 * what tells the player whether the squad is large enough.
 */
function drawBossHealth(context: CanvasRenderingContext2D, boss: EnemyView, screenTopY: number): void {
  const healthFraction = Math.max(0, Math.min(1, boss.health / boss.maxHealth));
  const left = boss.x - BOSS_BAR_WIDTH / 2;
  const highestTop = Math.max(BOSS_BAR_HIGHEST_TOP_Y, screenTopY + 0.3);
  const top = Math.max(highestTop, boss.y - BOSS_RADIUS * 2.15 - BOSS_BAR_HEIGHT);
  const cornerRadius = BOSS_BAR_HEIGHT / 2;
  context.save();
  context.globalAlpha = Math.min(1, Math.max(0, boss.y) / BOSS_BAR_APPEARING_DISTANCE);
  traceRoundedRectangle(context, left, top, BOSS_BAR_WIDTH, BOSS_BAR_HEIGHT, cornerRadius);
  context.fillStyle = '#2a0b1c';
  context.fill();
  if (healthFraction > 0) {
    context.save();
    context.clip();
    context.fillStyle = addColorStops(context.createLinearGradient(0, top, 0, top + BOSS_BAR_HEIGHT), [
      [0, '#ff8a6a'],
      [0.45, '#f03340'],
      [1, '#b01230'],
    ]);
    context.fillRect(left, top, BOSS_BAR_WIDTH * healthFraction, BOSS_BAR_HEIGHT);
    context.restore();
  }
  traceRoundedRectangle(context, left, top, BOSS_BAR_WIDTH, BOSS_BAR_HEIGHT, cornerRadius);
  context.lineWidth = 0.08;
  context.strokeStyle = '#ffffff';
  context.stroke();
  const healthText = String(Math.ceil(boss.health));
  drawOutlinedNumber(
    context,
    healthText,
    boss.x,
    top + BOSS_BAR_HEIGHT / 2,
    fontSizeToFit(healthText, BOSS_BAR_WIDTH - 0.4, 0.92),
    '#ffffff',
    '#4a0618',
  );
  context.restore();
}

function drawSquadBadge(
  context: CanvasRenderingContext2D,
  squadSize: number,
  squadX: number,
  centerY: number,
  gainStrength: number,
  lossStrength: number,
): void {
  const sizeText = String(squadSize);
  const badgeWidth = Math.max(1.25, 0.62 + sizeText.length * 0.42);
  const furthestLeft = RAIL_WIDTH + badgeWidth / 2 + 0.1;
  const centerX = Math.min(ROAD_WIDTH - furthestLeft, Math.max(furthestLeft, squadX));
  context.save();
  context.translate(centerX, centerY);
  const pulseScale = 1 + 0.3 * gainStrength + 0.16 * lossStrength;
  context.scale(pulseScale, pulseScale);
  traceRoundedRectangle(context, -badgeWidth / 2, -BADGE_HEIGHT / 2 + 0.08, badgeWidth, BADGE_HEIGHT, 0.4);
  context.fillStyle = 'rgb(14 12 40 / 40%)';
  context.fill();
  traceRoundedRectangle(context, -badgeWidth / 2, -BADGE_HEIGHT / 2, badgeWidth, BADGE_HEIGHT, 0.4);
  const isLosing = lossStrength > gainStrength;
  context.fillStyle = addColorStops(context.createLinearGradient(0, -BADGE_HEIGHT / 2, 0, BADGE_HEIGHT / 2), [
    [0, isLosing ? '#ff7a66' : '#5aa8ff'],
    [1, isLosing ? '#c3152f' : '#1c4fd0'],
  ]);
  context.fill();
  context.lineWidth = 0.08;
  context.strokeStyle = '#ffffff';
  context.stroke();
  drawOutlinedNumber(context, sizeText, 0, 0, 0.72, '#ffffff', isLosing ? '#6d0a20' : '#0b2c86');
  context.restore();
}

/** Two arrows that move out from the squad, for a player who has not touched the screen yet. */
function drawDragArrows(context: CanvasRenderingContext2D, squadX: number, timeSeconds: number): void {
  const arrowProgress = (timeSeconds * 0.9) % 1;
  for (const side of [-1, 1]) {
    for (const arrowIndex of [0, 1]) {
      const arrowX = squadX + side * (1.75 + arrowIndex * 0.5 + arrowProgress * 0.45);
      context.globalAlpha = Math.sin(arrowProgress * Math.PI) * (arrowIndex === 0 ? 1 : 0.6);
      strokeChevron(context, arrowX, side, 0.3, 0.3, '#1c2150');
      strokeChevron(context, arrowX, side, 0.3, 0.16, '#ffffff');
    }
  }
  context.globalAlpha = 1;
}

/** Tells a player whose finger is past the rail why the squad does not follow it. */
function drawPushedEdgeMarker(context: CanvasRenderingContext2D, pushedEdge: RoadEdge, timeSeconds: number): void {
  const edgeX = pushedEdge === 'left' ? 0 : ROAD_WIDTH;
  const pulse = 0.75 + 0.25 * Math.sin(timeSeconds * 14);
  fillGlow(context, edgeX, SQUAD_LINE_Y, 1.9, 3.4, '255 150 30', pulse);
  traceRoundedRectangle(context, edgeX - PUSHED_EDGE_BAR_WIDTH / 2, SQUAD_LINE_Y - 2, PUSHED_EDGE_BAR_WIDTH, 4, 0.2);
  context.fillStyle = '#ff9a1f';
  context.fill();
  context.lineWidth = 0.08;
  context.strokeStyle = '#fff0c4';
  context.stroke();
}

function strokeChevron(
  context: CanvasRenderingContext2D,
  tipX: number,
  side: number,
  size: number,
  lineWidth: number,
  color: string,
): void {
  context.beginPath();
  context.moveTo(tipX - side * size, SQUAD_LINE_Y - size * 1.3);
  context.lineTo(tipX, SQUAD_LINE_Y);
  context.lineTo(tipX - side * size, SQUAD_LINE_Y + size * 1.3);
  context.lineWidth = lineWidth;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.strokeStyle = color;
  context.stroke();
}
