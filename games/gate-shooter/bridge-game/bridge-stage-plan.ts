import {
  CONTAINER_SIZE,
  DIVIDER_NEAR_Z,
  LEFT_LANE,
} from '../bridge-scene/bridge-layout';
import type { ContainerCargo } from '../bridge-scene/bridge-world-view';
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
  panelStartZs: number[];
  containers: PlannedContainer[];
  /** From the nearest to the farthest. */
  brutes: PlannedBrute[];
};
export type PlannedZombie = { column: number; startZ: number };
export type PlannedContainer = { cargo: ContainerCargo; hits: number; startFrontZ: number };
export type PlannedBrute = { x: number; startZ: number; health: number };

const ZOMBIE_COLUMN_SPACING = 0.68;
const FIRST_ZOMBIE_COLUMN_X = LEFT_LANE.minX + 0.55;
export const ZOMBIE_COLUMN_COUNT = 17;

export const PANEL_SPEED = 3.2;
export const CONTAINER_SPEED = 1.3;
export const BRUTE_SPEED = 1.5;
export const CONTAINER_X = LEFT_LANE.minX + 0.2 + CONTAINER_SIZE.width / 2;
/** Where an unbroken container goes under: just before the end of the divider, so it never reaches the open road. */
export const CONTAINER_SINK_FRONT_Z = DIVIDER_NEAR_Z - 1.5;

type StageStrength = {
  walkSpeed: number;
  /** Zombies in a typical wave that arrives after 10 s and in one that arrives after 55 s or later. */
  firstWave: number;
  lastWave: number;
  /** When the last brute reaches the soldier, give or take a few seconds. */
  lastBruteSeconds: number;
  /**
   * In the order of their arrival. The health of the last one is what beats a player who sweeps the bridge without
   * looking: his bullets meet the horde well enough, but only a sustained aim brings down a brute in time.
   */
  bruteHealths: readonly number[];
  /** Zero when the stage has no such container. */
  minigunHits: number;
  helicopterHits: number;
};
/** Stage 1 first. Every stage after the last one here is as hard as the last one. */
const STAGE_STRENGTHS: readonly StageStrength[] = [
  { walkSpeed: 2.4, firstWave: 6, lastWave: 16, lastBruteSeconds: 62, bruteHealths: [480], minigunHits: 0, helicopterHits: 0 },
  { walkSpeed: 2.6, firstWave: 8, lastWave: 22, lastBruteSeconds: 63, bruteHealths: [1200], minigunHits: 140, helicopterHits: 0 },
  { walkSpeed: 2.7, firstWave: 9, lastWave: 38, lastBruteSeconds: 66, bruteHealths: [3250], minigunHits: 180, helicopterHits: 360 },
  { walkSpeed: 2.75, firstWave: 9, lastWave: 39, lastBruteSeconds: 69, bruteHealths: [950, 3150], minigunHits: 185, helicopterHits: 370 },
  { walkSpeed: 2.8, firstWave: 10, lastWave: 41, lastBruteSeconds: 72, bruteHealths: [950, 3050], minigunHits: 190, helicopterHits: 380 },
  { walkSpeed: 2.88, firstWave: 10, lastWave: 42, lastBruteSeconds: 74, bruteHealths: [950, 3000], minigunHits: 195, helicopterHits: 390 },
  { walkSpeed: 2.95, firstWave: 10, lastWave: 43, lastBruteSeconds: 75, bruteHealths: [950, 3000], minigunHits: 200, helicopterHits: 400 },
  { walkSpeed: 3, firstWave: 11, lastWave: 44, lastBruteSeconds: 76, bruteHealths: [950, 3000], minigunHits: 205, helicopterHits: 410 },
  { walkSpeed: 3.05, firstWave: 11, lastWave: 45, lastBruteSeconds: 77, bruteHealths: [1000, 3000], minigunHits: 210, helicopterHits: 420 },
  { walkSpeed: 3.06, firstWave: 11, lastWave: 46, lastBruteSeconds: 78, bruteHealths: [1000, 3000], minigunHits: 215, helicopterHits: 430 },
];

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
/** So that the last brute is fought in the middle of the horde, and neither lane is ever empty behind it. */
const SECONDS_OF_ROAD_BEHIND_LAST_BRUTE = 12;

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
  const brutes = planBrutes(strength, between);
  const untilSeconds = -brutes[brutes.length - 1]!.startZ / BRUTE_SPEED + SECONDS_OF_ROAD_BEHIND_LAST_BRUTE;
  return {
    zombieWalkSpeed: strength.walkSpeed,
    zombies: planZombies(strength, untilSeconds, between),
    panelStartZs: planPanels(untilSeconds, between),
    containers: planContainers(strength, between),
    brutes,
  };
}

type RandomBetween = (low: number, high: number) => number;

function planBrutes({ lastBruteSeconds, bruteHealths }: StageStrength, between: RandomBetween): PlannedBrute[] {
  const lastArrivalSeconds = lastBruteSeconds + between(-4, 4);
  const planBrute = (arrivalSeconds: number, health: number): PlannedBrute => ({
    x: between(LEFT_LANE.minX + 1.6, LEFT_LANE.maxX - 1.6),
    startZ: -arrivalSeconds * BRUTE_SPEED,
    health: Math.round(health * between(0.92, 1.08)),
  });
  const lastBrute = planBrute(lastArrivalSeconds, bruteHealths[bruteHealths.length - 1]!);
  if (bruteHealths.length === 1) return [lastBrute];
  return [planBrute(lastArrivalSeconds - between(18, 24), bruteHealths[0]!), lastBrute];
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
      zombies.push({ column: columnInThird(index % 3, between), startZ: waveStartZ - between(0, depth) });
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

function planPanels(untilSeconds: number, between: RandomBetween): number[] {
  const startZs: number[] = [];
  let nextZ = -between(3, 6) * PANEL_SPEED;
  while (-nextZ / PANEL_SPEED < untilSeconds) {
    const burstCount = Math.round(between(1, 3));
    for (let index = 0; index < burstCount; index++) {
      startZs.push(nextZ);
      nextZ -= PANEL_SPACING;
    }
    nextZ -= between(PANEL_PAUSE_SECONDS.low, PANEL_PAUSE_SECONDS.high) * PANEL_SPEED;
  }
  return startZs;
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
