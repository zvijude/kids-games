import { drawOutlinedNumber, fillEllipse, fillGlow } from './shooter-drawing';
import type { ShooterFeedback } from './shooter-simulation';
import type { RoadEdge } from './squad-drag-input';
import { ROAD_WIDTH, type GateSideName } from './stage-plan';

const PUFF_SECONDS = 0.42;
const FLOATING_NUMBER_SECONDS = 1;
const BOSS_EXPLOSION_SECONDS = 1.1;
const GATE_BUMP_SECONDS = 0.16;
const SQUAD_PULSE_SECONDS = 0.3;
/** Losses closer in time than this are shown as one growing number: one number per soldier would be unreadable. */
const LOSS_GROUPING_SECONDS = 0.5;
/** Above the badge with the size of the squad, so that the change is read together with its result. */
const GAIN_NUMBER_START_Y = 9.9;
/** Beside the squad, toward the middle of the road: above the squad it would lie on a number gained just before. */
const LOSS_NUMBER_START_Y = 13;
const LOSS_NUMBER_DISTANCE = 2.6;
/** Rows are farther apart than this, so a bump is never shown on the wrong row. */
const GATE_BUMP_ROW_DISTANCE = 1;
/** A dense horde can lose dozens in one volley, and beyond this many more puffs only cost frames. */
const MAX_PUFFS = 70;
const MAX_PUFFS_PER_LOSS = 8;
const PUFF_PARTICLE_COUNT = 5;
const BOSS_DEBRIS_COUNT = 26;

type Puff = { startSeconds: number; x: number; y: number; rgbColor: string };
type GainNumber = { startSeconds: number; x: number; amount: number };
/** Has no place of its own: it stays beside the squad, which often runs away from the fight while it is shown. */
type LossNumber = { startSeconds: number; amount: number };
type BossExplosion = { startSeconds: number; x: number; y: number };
type GateBump = { startSeconds: number; y: number };

export type ShooterEffects = {
  puffs: Puff[];
  gainNumbers: GainNumber[];
  lossNumber: LossNumber | null;
  bossExplosions: BossExplosion[];
  latestGateBumps: Record<GateSideName, GateBump | null>;
  latestGainSeconds: number;
  latestLossSeconds: number;
  /** The edge of the road the finger is pushing past at the moment. */
  pushedRoadEdge: RoadEdge | null;
};

export function createShooterEffects(): ShooterEffects {
  return {
    puffs: [],
    gainNumbers: [],
    lossNumber: null,
    bossExplosions: [],
    latestGateBumps: { left: null, right: null },
    latestGainSeconds: Number.NEGATIVE_INFINITY,
    latestLossSeconds: Number.NEGATIVE_INFINITY,
    pushedRoadEdge: null,
  };
}

/** Called once a frame, also with an empty list: it is what removes the effects that ended. */
export function addFeedbackEffects(
  effects: ShooterEffects,
  feedbackList: ShooterFeedback[],
  timeSeconds: number,
): void {
  effects.puffs = effects.puffs.filter((puff) => timeSeconds - puff.startSeconds < PUFF_SECONDS);
  effects.gainNumbers = effects.gainNumbers.filter(isNumberVisible);
  if (effects.lossNumber !== null && !isNumberVisible(effects.lossNumber)) effects.lossNumber = null;
  effects.bossExplosions = effects.bossExplosions.filter(
    (bossExplosion) => timeSeconds - bossExplosion.startSeconds < BOSS_EXPLOSION_SECONDS,
  );
  for (const feedback of feedbackList) addFeedbackEffect(effects, feedback, timeSeconds);
  if (effects.puffs.length > MAX_PUFFS) effects.puffs = effects.puffs.slice(-MAX_PUFFS);

  function isNumberVisible({ startSeconds }: GainNumber | LossNumber): boolean {
    return timeSeconds - startSeconds < FLOATING_NUMBER_SECONDS;
  }
}

function addFeedbackEffect(effects: ShooterEffects, feedback: ShooterFeedback, timeSeconds: number): void {
  switch (feedback.kind) {
    case 'gateRaised':
      effects.latestGateBumps[feedback.side] = { startSeconds: timeSeconds, y: feedback.y };
      return;
    case 'enemyDied':
      effects.puffs.push({ startSeconds: timeSeconds, x: feedback.x, y: feedback.y, rgbColor: '255 130 90' });
      return;
    case 'bossDied':
      effects.bossExplosions.push({ startSeconds: timeSeconds, x: feedback.x, y: feedback.y });
      return;
    case 'gatePassed':
      addSquadSizeChange(effects, feedback.sizeAfter - feedback.sizeBefore, feedback.x, timeSeconds);
      return;
    case 'soldiersLost':
      addSquadSizeChange(effects, -feedback.count, feedback.x, timeSeconds);
      for (let puffIndex = 0; puffIndex < Math.min(feedback.count, MAX_PUFFS_PER_LOSS); puffIndex += 1) {
        const spreadRadians = puffIndex * 2.4;
        const spreadDistance = 0.28 * Math.sqrt(puffIndex);
        effects.puffs.push({
          startSeconds: timeSeconds,
          x: feedback.x + Math.cos(spreadRadians) * spreadDistance,
          y: feedback.y + Math.sin(spreadRadians) * spreadDistance,
          rgbColor: '120 180 255',
        });
      }
  }
}

function addSquadSizeChange(effects: ShooterEffects, sizeChange: number, x: number, timeSeconds: number): void {
  if (sizeChange === 0) return;
  if (sizeChange > 0) {
    effects.latestGainSeconds = timeSeconds;
    effects.gainNumbers.push({ startSeconds: timeSeconds, x, amount: sizeChange });
    return;
  }
  effects.latestLossSeconds = timeSeconds;
  const { lossNumber } = effects;
  const isSameFight = lossNumber !== null && timeSeconds - lossNumber.startSeconds < LOSS_GROUPING_SECONDS;
  effects.lossNumber = { startSeconds: timeSeconds, amount: sizeChange + (isSameFight ? lossNumber.amount : 0) };
}

/** 1 at the moment a bullet raised the gate, falling to 0. The row keeps moving after it, so it is found by its place. */
export function gateBumpStrength(
  effects: ShooterEffects,
  side: GateSideName,
  rowY: number,
  timeSeconds: number,
): number {
  const gateBump = effects.latestGateBumps[side];
  if (gateBump === null || Math.abs(gateBump.y - rowY) > GATE_BUMP_ROW_DISTANCE) return 0;
  return fadingStrength(gateBump.startSeconds, GATE_BUMP_SECONDS, timeSeconds);
}

export function squadGainStrength(effects: ShooterEffects, timeSeconds: number): number {
  return fadingStrength(effects.latestGainSeconds, SQUAD_PULSE_SECONDS, timeSeconds);
}

export function squadLossStrength(effects: ShooterEffects, timeSeconds: number): number {
  return fadingStrength(effects.latestLossSeconds, SQUAD_PULSE_SECONDS, timeSeconds);
}

function fadingStrength(startSeconds: number, durationSeconds: number, timeSeconds: number): number {
  return Math.max(0, 1 - (timeSeconds - startSeconds) / durationSeconds);
}

export function drawPuffsAndExplosions(
  context: CanvasRenderingContext2D,
  effects: ShooterEffects,
  timeSeconds: number,
): void {
  for (const puff of effects.puffs) drawPuff(context, puff, (timeSeconds - puff.startSeconds) / PUFF_SECONDS);
  for (const bossExplosion of effects.bossExplosions) {
    drawBossExplosion(context, bossExplosion, (timeSeconds - bossExplosion.startSeconds) / BOSS_EXPLOSION_SECONDS);
  }
}

export function drawFloatingNumbers(
  context: CanvasRenderingContext2D,
  effects: ShooterEffects,
  squadX: number,
  timeSeconds: number,
): void {
  for (const { startSeconds, x, amount } of effects.gainNumbers) {
    const numberAge = timeSeconds - startSeconds;
    drawFloatingNumber(context, `+${amount}`, x, GAIN_NUMBER_START_Y, numberAge, '#8dffb0', '#0a5a3a');
  }
  if (effects.lossNumber !== null) {
    const { startSeconds, amount } = effects.lossNumber;
    const lossX = squadX + (squadX < ROAD_WIDTH / 2 ? LOSS_NUMBER_DISTANCE : -LOSS_NUMBER_DISTANCE);
    const numberAge = timeSeconds - startSeconds;
    drawFloatingNumber(context, `\u2212${-amount}`, lossX, LOSS_NUMBER_START_Y, numberAge, '#ff6a5c', '#5c0618');
  }
}

function drawPuff(context: CanvasRenderingContext2D, { x, y, rgbColor }: Puff, progress: number): void {
  const opacity = 1 - progress;
  fillGlow(context, x, y - 0.1, 0.42, 0.42, '255 236 170', opacity * 0.8);
  for (let particleIndex = 0; particleIndex < PUFF_PARTICLE_COUNT; particleIndex += 1) {
    // The place turns each puff differently, so that a row that falls together does not look stamped.
    const angleRadians = (particleIndex * Math.PI * 2) / PUFF_PARTICLE_COUNT + x * 7;
    const distance = 0.12 + 0.36 * Math.sqrt(progress);
    fillEllipse(
      context,
      x + Math.cos(angleRadians) * distance,
      y - 0.1 + Math.sin(angleRadians) * distance,
      0.15 * (1 - progress * 0.5),
      0.15 * (1 - progress * 0.5),
      `rgb(${rgbColor} / ${opacity * 0.85})`,
    );
  }
}

function drawBossExplosion(context: CanvasRenderingContext2D, { x, y }: BossExplosion, progress: number): void {
  const opacity = 1 - progress;
  const blastRadius = 1 + 2.6 * Math.sqrt(progress);
  fillGlow(context, x, y, blastRadius, blastRadius, '255 190 80', opacity);
  fillGlow(context, x, y, blastRadius * 0.55, blastRadius * 0.55, '255 255 230', opacity);
  context.beginPath();
  context.ellipse(x, y, blastRadius, blastRadius, 0, 0, Math.PI * 2);
  context.lineWidth = 0.16 * opacity;
  context.strokeStyle = `rgb(255 244 200 / ${opacity})`;
  context.stroke();
  const debrisColors = ['#ff5a48', '#ffd04a', '#ffffff', '#6b5a80'];
  for (let debrisIndex = 0; debrisIndex < BOSS_DEBRIS_COUNT; debrisIndex += 1) {
    const angleRadians = debrisIndex * 2.4;
    const flightDistance = (1.4 + (debrisIndex % 5) * 0.55) * Math.sqrt(progress);
    context.save();
    context.globalAlpha = Math.min(1, opacity * 1.6);
    context.translate(
      x + Math.cos(angleRadians) * flightDistance,
      // Thrown up and then falling back.
      y + Math.sin(angleRadians) * flightDistance + 1.6 * progress * progress,
    );
    context.rotate(angleRadians + progress * 9);
    const debrisSize = 0.14 + (debrisIndex % 3) * 0.06;
    context.fillStyle = debrisColors[debrisIndex % debrisColors.length] ?? '#ffffff';
    context.fillRect(-debrisSize / 2, -debrisSize / 2, debrisSize, debrisSize);
    context.restore();
  }
}

function drawFloatingNumber(
  context: CanvasRenderingContext2D,
  numberText: string,
  x: number,
  startY: number,
  ageSeconds: number,
  fillColor: string,
  outlineColor: string,
): void {
  const progress = ageSeconds / FLOATING_NUMBER_SECONDS;
  const popScale = 1 + 0.5 * Math.max(0, 1 - progress / 0.15);
  context.save();
  context.globalAlpha = Math.min(1, (1 - progress) * 2.5);
  drawOutlinedNumber(
    context,
    numberText,
    Math.min(ROAD_WIDTH - 1.3, Math.max(1.3, x)),
    startY - 1.1 * progress,
    1.05 * popScale,
    fillColor,
    outlineColor,
  );
  context.restore();
}
