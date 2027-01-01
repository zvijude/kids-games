import {
  CONTAINER_SIZE,
  DIVIDER_NEAR_Z,
  LEFT_LANE,
} from '../bridge-scene/bridge-layout';
import { ORDINARY_ZOMBIE, type BossKind, type ContainerCargo, type ZombieKind } from '../bridge-scene/bridge-world-view';
import { createSeededRandom } from '../seeded-random';

/**
 * Everything that comes down the bridge in one stage. Whatever comes starts the stage at a place of its own on the road,
 * often beyond the far end, and walks from there at a fixed speed; so a start place is also an arrival time.
 */
export type BridgeStagePlan = {
  zombieWalkSpeed: number;
  /** From the nearest to the farthest. */
  zombies: PlannedZombie[];
  /** From the nearest to the farthest. */
  panelRows: PlannedPanelRow[];
  containers: PlannedContainer[];
  /** From the nearest to the farthest: the simulation lets them in by this order. */
  bosses: PlannedBoss[];
};
export type PlannedZombie = { kind: ZombieKind; column: number; startZ: number };
/**
 * What stands across the gate lane: one "+1" over its whole width, one that is shot to raise its number, or a red "-1"
 * in the left or in the right half with a "+1" in the other one.
 */
export type PanelRowContent = 'plus' | 'shootable' | 'redLeft' | 'redRight';
export type PlannedPanelRow = { content: PanelRowContent; startZ: number };
export type PlannedContainer = { cargo: ContainerCargo; hits: number; startFrontZ: number };
export type PlannedBoss = { kind: BossKind; x: number; startZ: number; health: number };

const ZOMBIE_COLUMN_SPACING = 0.68;
const FIRST_ZOMBIE_COLUMN_X = LEFT_LANE.minX + 0.55;
export const ZOMBIE_COLUMN_COUNT = 17;
export const ZOMBIE_HALF_WIDTH = 0.4;

export const PANEL_SPEED = 3.2;
export const CONTAINER_SPEED = 1.3;
/** Of a boss of every kind, whenever it walks. */
export const BOSS_WALK_SPEED = 1.5;
export const CONTAINER_X = LEFT_LANE.minX + 0.2 + CONTAINER_SIZE.width / 2;
/** Where an unbroken container goes under: just before the end of the divider, so it never reaches the open road. */
export const CONTAINER_SINK_FRONT_Z = DIVIDER_NEAR_Z - 1.5;

type StageStrength = {
  walkSpeed: number;
  /** Zombies in a typical wave that arrives after 10 s and in one that arrives after 55 s or later. */
  firstWave: number;
  lastWave: number;
  /** When the last boss reaches the soldier if nobody hurts it, give or take a few seconds. */
  lastBossSeconds: number;
  /**
   * In the order in which they come. The health of the last one is what beats a player who sweeps the bridge without
   * looking: his bullets meet the horde well enough, but only a sustained aim brings down a boss in time.
   */
  bosses: readonly { kind: BossKind; health: number }[];
  /** From the first attack of the first boss to that of the second, give or take a few seconds. */
  secondsBetweenBosses: number;
  /** Zero when the stage has no such container. */
  minigunHits: number;
  helicopterHits: number;
};
/** Stage 1 first. Every stage after the last one here is as hard as the last one. */
const STAGE_STRENGTHS: readonly StageStrength[] = [
  { walkSpeed: 2.4, firstWave: 6, lastWave: 16, lastBossSeconds: 62, bosses: [{ kind: 'brute', health: 480 }], secondsBetweenBosses: 0, minigunHits: 0, helicopterHits: 0 },
  { walkSpeed: 2.6, firstWave: 8, lastWave: 22, lastBossSeconds: 60, bosses: [{ kind: 'charger', health: 1200 }], secondsBetweenBosses: 0, minigunHits: 140, helicopterHits: 0 },
  { walkSpeed: 2.7, firstWave: 9, lastWave: 37, lastBossSeconds: 66, bosses: [{ kind: 'thrower', health: 3000 }], secondsBetweenBosses: 0, minigunHits: 180, helicopterHits: 360 },
  { walkSpeed: 2.75, firstWave: 9, lastWave: 39, lastBossSeconds: 70, bosses: [{ kind: 'brute', health: 900 }, { kind: 'charger', health: 2800 }], secondsBetweenBosses: 21, minigunHits: 185, helicopterHits: 370 },
  { walkSpeed: 2.8, firstWave: 10, lastWave: 41, lastBossSeconds: 78, bosses: [{ kind: 'brute', health: 900 }, { kind: 'thrower', health: 3100 }], secondsBetweenBosses: 21, minigunHits: 190, helicopterHits: 380 },
  { walkSpeed: 2.88, firstWave: 10, lastWave: 42, lastBossSeconds: 74, bosses: [{ kind: 'charger', health: 500 }, { kind: 'thrower', health: 2600 }], secondsBetweenBosses: 21, minigunHits: 195, helicopterHits: 390 },
  { walkSpeed: 2.95, firstWave: 10, lastWave: 43, lastBossSeconds: 75, bosses: [{ kind: 'thrower', health: 900 }, { kind: 'charger', health: 2400 }], secondsBetweenBosses: 21, minigunHits: 200, helicopterHits: 400 },
  { walkSpeed: 3, firstWave: 11, lastWave: 44, lastBossSeconds: 78, bosses: [{ kind: 'charger', health: 2000 }, { kind: 'brute', health: 1600 }], secondsBetweenBosses: 14, minigunHits: 205, helicopterHits: 410 },
  { walkSpeed: 3.05, firstWave: 11, lastWave: 45, lastBossSeconds: 80, bosses: [{ kind: 'thrower', health: 2100 }, { kind: 'brute', health: 1600 }], secondsBetweenBosses: 15, minigunHits: 210, helicopterHits: 420 },
  { walkSpeed: 3.06, firstWave: 11, lastWave: 46, lastBossSeconds: 83, bosses: [{ kind: 'charger', health: 700 }, { kind: 'thrower', health: 2300 }], secondsBetweenBosses: 21, minigunHits: 215, helicopterHits: 430 },
];

/**
 * Where a boss of each kind attacks for the first time, and how long it takes from there to the soldier if nobody hurts
 * it. A brute has no attack but its arrival, so it counts from where the bullets begin to reach it. The times follow
 * from the numbers in charger-rules.ts and thrower-rules.ts, and a test holds them to those.
 */
export const BOSS_APPROACHES: Readonly<Record<BossKind, { firstAttackZ: number; secondsToSoldier: number }>> = {
  brute: { firstAttackZ: -35, secondsToSoldier: 35 / BOSS_WALK_SPEED },
  charger: { firstAttackZ: -32, secondsToSoldier: 24.2 },
  thrower: { firstAttackZ: -35, secondsToSoldier: 37.7 },
};

const FIRST_WAVE_START_Z = -29;
/** A wave is this much deeper for each zombie in it. */
const WAVE_DEPTH_PER_ZOMBIE = 0.15;
/**
 * Very uneven waves with long pauses: a great wave may break through and cost a few levels, and the pause after it is
 * the time to win them back at the gates. An even horde either never breaks through or never stops once it does.
 */
const WAVE_SIZE_FACTOR = { low: 0.3, high: 2 };
const WAVE_PAUSE_SECONDS = { low: 3, high: 6 };
/** The part of a wave that is spread evenly over the lane; the others stand in clumps, so it matters where to aim. */
const SCATTERED_SHARE = 0.5;
/** One in each third of the lane, so that the smallest wave too comes over its whole width. */
const FEWEST_SCATTERED = 3;
/** A wave gets a second clump only when each of them has this many: smaller ones do not look like clumps. */
const FEWEST_IN_CLUMP = 8;
/** From the middle of a clump to its farthest zombie, in columns and in units of depth. */
const CLUMP_REACH = { columns: 2, depth: 1.8 };
const PANEL_SPACING = 4.2;
/** Long enough that the soldier still grows in the last third of the stage: at the highest power a gate means nothing. */
const PANEL_PAUSE_SECONDS = { low: 12, high: 16 };
/** So that the last boss is fought in the middle of the horde, and neither lane is ever empty behind it. */
const SECONDS_OF_ROAD_BEHIND_LAST_BOSS = 12;

export function zombieColumnX(column: number): number {
  return FIRST_ZOMBIE_COLUMN_X + column * ZOMBIE_COLUMN_SPACING;
}

/** The column that a bullet at this x flies along. */
export function zombieColumnAt(x: number): number {
  const column = Math.round((x - FIRST_ZOMBIE_COLUMN_X) / ZOMBIE_COLUMN_SPACING);
  return Math.min(ZOMBIE_COLUMN_COUNT - 1, Math.max(0, column));
}

/** The same stage number and seed always give the same plan. */
export function createBridgeStagePlan(stageNumber: number, seed: number): BridgeStagePlan {
  // The stages after the last strength repeat its layouts too, because only those were proven to be fair.
  const layoutNumber = Math.min(stageNumber, STAGE_STRENGTHS.length);
  const random = createSeededRandom(layoutNumber * 7919 + seed * 104729);
  const between: RandomBetween = (low, high) => low + random() * (high - low);
  const strength = STAGE_STRENGTHS[layoutNumber - 1]!;
  const lastBossSeconds = strength.lastBossSeconds + between(-4, 4);
  const bosses = planBosses(strength, lastBossSeconds, between);
  const untilSeconds = lastBossSeconds + SECONDS_OF_ROAD_BEHIND_LAST_BOSS;
  return {
    zombieWalkSpeed: strength.walkSpeed,
    zombies: planZombies(strength, untilSeconds, between),
    panelRows: planPanels(untilSeconds, between),
    containers: planContainers(strength, between),
    bosses,
  };
}

type RandomBetween = (low: number, high: number) => number;

function planBosses(strength: StageStrength, lastBossSeconds: number, between: RandomBetween): PlannedBoss[] {
  const bosses: PlannedBoss[] = [];
  let firstAttackSeconds = Infinity;
  // From the last one back: its arrival is what the stage is built around.
  for (const { kind, health } of [...strength.bosses].reverse()) {
    const { firstAttackZ, secondsToSoldier } = BOSS_APPROACHES[kind];
    firstAttackSeconds =
      bosses.length === 0
        ? lastBossSeconds - secondsToSoldier
        : firstAttackSeconds - strength.secondsBetweenBosses - between(-3, 3);
    bosses.push({
      kind,
      x: between(LEFT_LANE.minX + 1.6, LEFT_LANE.maxX - 1.6),
      startZ: firstAttackZ - firstAttackSeconds * BOSS_WALK_SPEED,
      health: Math.round(health * between(0.92, 1.08)),
    });
  }
  return bosses.sort((first, second) => second.startZ - first.startZ);
}

/** Waves of irregular size at irregular distances, each over the whole width of the lane and thicker at some places. */
function planZombies(
  { walkSpeed, firstWave, lastWave }: StageStrength,
  untilSeconds: number,
  between: RandomBetween,
): PlannedZombie[] {
  const zombies: PlannedZombie[] = [];
  let waveStartZ = FIRST_WAVE_START_Z;
  while (-waveStartZ / walkSpeed < untilSeconds) {
    const arrivalSeconds = -waveStartZ / walkSpeed;
    const stageShare = Math.min(1, Math.max(0, (arrivalSeconds - 10) / 45));
    const typicalSize = firstWave + (lastWave - firstWave) * stageShare;
    const size = Math.round(typicalSize * between(WAVE_SIZE_FACTOR.low, WAVE_SIZE_FACTOR.high));
    const depth = size * WAVE_DEPTH_PER_ZOMBIE * between(0.8, 1.4);
    const scatteredCount = Math.max(FEWEST_SCATTERED, Math.round(size * SCATTERED_SHARE));
    for (let index = 0; index < scatteredCount; index++) {
      const column = columnInThird(index % 3, between);
      zombies.push({ kind: ORDINARY_ZOMBIE, column, startZ: waveStartZ - between(0, depth) });
    }
    const mostClumps = Math.max(1, Math.floor((size - scatteredCount) / FEWEST_IN_CLUMP));
    const clumps = Array.from({ length: Math.min(mostClumps, Math.round(between(1, 2.5))) }, () => ({
      column: between(0, ZOMBIE_COLUMN_COUNT - 1),
      z: waveStartZ - between(0, depth),
    }));
    for (let index = scatteredCount; index < size; index++) {
      const clump = clumps[index % clumps.length]!;
      const column = Math.round(clump.column + between(-1, 1) * CLUMP_REACH.columns);
      zombies.push({
        kind: ORDINARY_ZOMBIE,
        column: Math.min(ZOMBIE_COLUMN_COUNT - 1, Math.max(0, column)),
        startZ: Math.min(waveStartZ, clump.z + between(-1, 1) * CLUMP_REACH.depth),
      });
    }
    waveStartZ -= depth + between(WAVE_PAUSE_SECONDS.low, WAVE_PAUSE_SECONDS.high) * walkSpeed;
  }
  return zombies.sort((first, second) => second.startZ - first.startZ);
}

/** Some column of the left, the middle or the right third of the lane, for 0, 1 and 2. */
function columnInThird(third: number, between: RandomBetween): number {
  const firstColumn = Math.round((third * ZOMBIE_COLUMN_COUNT) / 3);
  const columnAfterLast = Math.round(((third + 1) * ZOMBIE_COLUMN_COUNT) / 3);
  return Math.floor(between(firstColumn, columnAfterLast));
}

function planPanels(untilSeconds: number, between: RandomBetween): PlannedPanelRow[] {
  const rows: PlannedPanelRow[] = [];
  let nextZ = -between(3, 6) * PANEL_SPEED;
  while (-nextZ / PANEL_SPEED < untilSeconds) {
    const burstCount = Math.round(between(1, 3));
    for (let index = 0; index < burstCount; index++) {
      rows.push({ content: 'plus', startZ: nextZ });
      nextZ -= PANEL_SPACING;
    }
    nextZ -= between(PANEL_PAUSE_SECONDS.low, PANEL_PAUSE_SECONDS.high) * PANEL_SPEED;
  }
  return rows;
}

function planContainers(strength: StageStrength, between: RandomBetween): PlannedContainer[] {
  const planContainer = (cargo: ContainerCargo, hits: number, sinkSeconds: number): PlannedContainer => ({
    cargo,
    hits,
    startFrontZ: CONTAINER_SINK_FRONT_Z - sinkSeconds * CONTAINER_SPEED,
  });
  const containers: PlannedContainer[] = [];
  if (strength.minigunHits > 0) containers.push(planContainer('minigun', strength.minigunHits, between(26, 31)));
  if (strength.helicopterHits > 0) {
    containers.push(planContainer('helicopter', strength.helicopterHits, between(43, 48)));
  }
  return containers;
}
