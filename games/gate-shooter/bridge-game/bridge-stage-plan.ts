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
  /** Zombies in a wave that arrives after 10 s and in one that arrives after 55 s. */
  firstWave: number;
  lastWave: number;
  /** In the order of their arrival. */
  bruteHealths: readonly number[];
  /** Zero when the stage has no such container. */
  minigunHits: number;
  helicopterHits: number;
};
/** Stage 1 first. Every stage after the last one here is as hard as the last one. */
const STAGE_STRENGTHS: readonly StageStrength[] = [
  { walkSpeed: 2.4, firstWave: 8, lastWave: 40, bruteHealths: [700], minigunHits: 0, helicopterHits: 0 },
  { walkSpeed: 2.5, firstWave: 9, lastWave: 65, bruteHealths: [1200], minigunHits: 140, helicopterHits: 0 },
  { walkSpeed: 2.6, firstWave: 11, lastWave: 110, bruteHealths: [2200], minigunHits: 180, helicopterHits: 360 },
  { walkSpeed: 2.65, firstWave: 11, lastWave: 120, bruteHealths: [700, 2300], minigunHits: 185, helicopterHits: 370 },
  { walkSpeed: 2.7, firstWave: 12, lastWave: 130, bruteHealths: [750, 2400], minigunHits: 190, helicopterHits: 380 },
  { walkSpeed: 2.75, firstWave: 12, lastWave: 138, bruteHealths: [800, 2500], minigunHits: 195, helicopterHits: 390 },
  { walkSpeed: 2.8, firstWave: 12, lastWave: 146, bruteHealths: [850, 2600], minigunHits: 200, helicopterHits: 400 },
  { walkSpeed: 2.85, firstWave: 13, lastWave: 152, bruteHealths: [900, 2700], minigunHits: 205, helicopterHits: 410 },
  { walkSpeed: 2.88, firstWave: 13, lastWave: 158, bruteHealths: [950, 2800], minigunHits: 210, helicopterHits: 420 },
  { walkSpeed: 2.9, firstWave: 13, lastWave: 164, bruteHealths: [1000, 2900], minigunHits: 215, helicopterHits: 430 },
];

const FIRST_WAVE_START_Z = -29;
/** A wave is this much deeper for each zombie in it. */
const WAVE_DEPTH_PER_ZOMBIE = 0.13;
/** The part of a wave that is spread evenly over the lane; the others stand in clumps, so it matters where to aim. */
const SCATTERED_SHARE = 0.45;
/** From the middle of a clump to its farthest zombie, in columns and in units of depth. */
const CLUMP_REACH = { columns: 2, depth: 1.8 };
const PANEL_SPACING = 4.2;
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

function planBrutes({ bruteHealths }: StageStrength, between: RandomBetween): PlannedBrute[] {
  const lastArrivalSeconds = between(56, 64);
  const planBrute = (arrivalSeconds: number, health: number): PlannedBrute => ({
    x: between(LEFT_LANE.minX + 1.6, LEFT_LANE.maxX - 1.6),
    startZ: -arrivalSeconds * BRUTE_SPEED,
    health: Math.round(health * between(0.92, 1.08)),
  });
  const lastBrute = planBrute(lastArrivalSeconds, bruteHealths[bruteHealths.length - 1]!);
  if (bruteHealths.length === 1) return [lastBrute];
  return [planBrute(lastArrivalSeconds - between(12, 18), bruteHealths[0]!), lastBrute];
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
    const stageShare = Math.max(0, (arrivalSeconds - 10) / 45);
    const typicalSize = firstWave + (lastWave - firstWave) * stageShare ** 1.3;
    const size = Math.round(typicalSize * between(0.7, 1.3));
    const depth = size * WAVE_DEPTH_PER_ZOMBIE * between(0.8, 1.4);
    const scatteredCount = Math.round(size * SCATTERED_SHARE);
    for (let index = 0; index < scatteredCount; index++) {
      zombies.push({ column: columnInThird(index % 3, between), startZ: waveStartZ - between(0, depth) });
    }
    const clumps = Array.from({ length: Math.round(between(1, 2.5)) }, () => ({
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
    waveStartZ -= depth + between(2, 4.5) * walkSpeed;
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
    nextZ -= between(2.5, 6) * PANEL_SPEED;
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
