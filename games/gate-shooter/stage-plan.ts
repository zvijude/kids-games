/** The road, in road units. x grows to the right, y grows down (y = 0 is the far end where things appear). */
export const ROAD_WIDTH = 9;
export const ROAD_HEIGHT = 16;
/** Where the squad stands. Gates apply and enemies arrive here. */
export const SQUAD_LINE_Y = 13.4;
/** Width of the stream of fire, the same for every squad size, so that aiming matters as much late as early. */
export const SQUAD_FIRE_WIDTH = 2.2;
/** The squad's centre stays between these two, so that its whole stream of fire stays on the road. */
export const SQUAD_LEFTMOST_X = SQUAD_FIRE_WIDTH / 2;
export const SQUAD_RIGHTMOST_X = ROAD_WIDTH - SQUAD_FIRE_WIDTH / 2;
export const BOSS_RADIUS = 1.5;
/** An enemy at this y stops marching straight down and charges at the squad. */
export const ENEMY_CHARGE_START_Y = SQUAD_LINE_Y - 3.2;
/** Distance between neighbours in a wave, both beside and behind each other. */
export const WAVE_SOLDIER_SPACING = 0.6;
/** Health taken from the enemies each second by one soldier whose bullets all hit. */
export const DAMAGE_PER_SOLDIER_PER_SECOND = 0.6;

export type GateEffect =
  | { operation: 'add'; /** Signed: a negative amount takes soldiers. */ amount: number }
  | { operation: 'multiply' | 'divide'; amount: number };

export type GateSide = {
  effect: GateEffect;
  /** Bullet damage that raises an `add` gate by 1. 0 for multiply and divide, which bullets pass through. */
  damagePerStep: number;
  /** An `add` gate stops rising at this amount. For multiply and divide it is the fixed amount. */
  maxAmount: number;
};

export type GateSideName = 'left' | 'right';

export function otherSide(side: GateSideName): GateSideName {
  return side === 'left' ? 'right' : 'left';
}

export type GatesEvent = { kind: 'gates'; atSecond: number; left: GateSide; right: GateSide };
export type WaveEvent = {
  kind: 'wave';
  atSecond: number;
  centerX: number;
  width: number;
  enemyCount: number;
  healthPerEnemy: number;
};
export type BossEvent = { kind: 'boss'; atSecond: number; health: number };

/**
 * `atSecond` is the time the thing is at y = 0 moving down. A negative value means it is already part of the way
 * down when the stage starts.
 */
export type StageEvent = GatesEvent | WaveEvent | BossEvent;

export type StagePlan = {
  stageNumber: number;
  startSquadSize: number;
  /** Road units per second of the gates. */
  scrollSpeed: number;
  /** Road units per second of the soldiers and the boss. */
  enemySpeed: number;
  /** In the order of `atSecond`. The boss is last. */
  events: StageEvent[];
};

export function soldiersPerWaveRow(waveWidth: number): number {
  return Math.max(1, Math.floor(waveWidth / WAVE_SOLDIER_SPACING));
}

/** The squad size after a gate: a whole number, never below 0. */
export function applyGateEffect(squadSize: number, gateEffect: GateEffect): number {
  switch (gateEffect.operation) {
    case 'add':
      return Math.max(0, squadSize + gateEffect.amount);
    case 'multiply':
      return squadSize * gateEffect.amount;
    case 'divide':
      return Math.floor(squadSize / gateEffect.amount);
  }
}

/** The text on the gate panel. The minus is the typographic sign U+2212, as wide as the plus. */
export function gateEffectText(gateEffect: GateEffect): string {
  switch (gateEffect.operation) {
    case 'add':
      if (gateEffect.amount === 0) return '0';
      return gateEffect.amount > 0 ? `+${gateEffect.amount}` : `\u2212${-gateEffect.amount}`;
    case 'multiply':
      return `×${gateEffect.amount}`;
    case 'divide':
      return `÷${gateEffect.amount}`;
  }
}
