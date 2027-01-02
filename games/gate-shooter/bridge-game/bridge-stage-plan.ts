import {
  CONTAINER_SIZE,
  DIVIDER_NEAR_Z,
  LEFT_LANE,
} from '../bridge-scene/bridge-layout';
import {
  ARMOURED_ZOMBIE,
  ORDINARY_ZOMBIE,
  RUNNER_ZOMBIE,
  type BossKind,
  type ContainerCargo,
  type ZombieKind,
} from '../bridge-scene/bridge-world-view';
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
  /** These and the bosses from the nearest to the farthest too: the simulation lets them in by this order. */
  containers: PlannedContainer[];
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

export const PANEL_SPEED = 4.8;
export const CONTAINER_SPEED = 2;
/** Of a boss of every kind, whenever it walks. Above CONTAINER_SPEED: a brute would be caught by a container behind it. */
export const BOSS_WALK_SPEED = 2.5;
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
  /** The part of the zombies that wear armour, and the part that run. */
  armouredShare: number;
  runnerShare: number;
  /** The part of the rows of panels that are red in one half. */
  redShare: number;
  /** One burst of panels in so many has a panel that is shot to raise its number, from the second on; 0: none has. */
  burstsPerShootablePanel: number;
  /**
   * With 1 and short pauses a gate is nearly always in sight and he still grows slowly; with 3 as many gates come
   * together, and the lane stands empty between them.
   */
  mostRowsInBurst: number;
  /** Times PANEL_PAUSE_SECONDS: below 1 the bursts of panels of the stage come faster one after the other. */
  panelPauseFactor: number;
  /**
   * `sinkSeconds` is when it goes under if nobody breaks it, give or take `sinkSpread`. Two of them need about 8 s
   * between them, or the zombies have no place behind the nearer one.
   */
  containers: readonly { cargo: ContainerCargo; hits: number; sinkSeconds: number }[];
  sinkSpread: number;
};
/** What a stage has unless it says otherwise. */
const PLAIN_STAGE = {
  armouredShare: 0, runnerShare: 0, redShare: 0, burstsPerShootablePanel: 0, mostRowsInBurst: 3, panelPauseFactor: 1,
  sinkSpread: 2.5,
} as const;
/** Stage 1 first. Every stage after the last one here is as hard as the last one. */
const STAGE_STRENGTHS: readonly StageStrength[] = [
  {
    ...PLAIN_STAGE,
    walkSpeed: 3.4, firstWave: 6, lastWave: 20, lastBossSeconds: 52,
    bosses: [{ kind: 'brute', health: 480 }], secondsBetweenBosses: 0,
    panelPauseFactor: 0.7,
    containers: [],
  },
  {
    ...PLAIN_STAGE,
    walkSpeed: 3.7, firstWave: 6, lastWave: 18, lastBossSeconds: 54,
    bosses: [{ kind: 'charger', health: 2400 }], secondsBetweenBosses: 0,
    panelPauseFactor: 0.85,
    containers: [
      { cargo: 'minigun', hits: 210, sinkSeconds: 28.5 },
    ],
  },
  {
    ...PLAIN_STAGE,
    walkSpeed: 3.8, firstWave: 8, lastWave: 47, lastBossSeconds: 66,
    bosses: [{ kind: 'thrower', health: 4200 }], secondsBetweenBosses: 0,
    panelPauseFactor: 0.7,
    containers: [
      { cargo: 'minigun', hits: 270, sinkSeconds: 28.5 },
      { cargo: 'helicopter', hits: 720, sinkSeconds: 45.5 },
    ],
  },
  {
    ...PLAIN_STAGE,
    walkSpeed: 3.8, firstWave: 6, lastWave: 34, lastBossSeconds: 74,
    bosses: [{ kind: 'brute', health: 750 }, { kind: 'charger', health: 4400 }], secondsBetweenBosses: 18,
    armouredShare: 0.1,
    panelPauseFactor: 0.7,
    containers: [
      { cargo: 'minigun', hits: 300, sinkSeconds: 28.5 },
      { cargo: 'helicopter', hits: 400, sinkSeconds: 45.5 },
    ],
  },
  {
    ...PLAIN_STAGE,
    walkSpeed: 3.95, firstWave: 7, lastWave: 44, lastBossSeconds: 77,
    bosses: [{ kind: 'brute', health: 1300 }, { kind: 'thrower', health: 4000 }], secondsBetweenBosses: 21,
    armouredShare: 0.1,
    sinkSpread: 1,
    panelPauseFactor: 0.85,
    containers: [
      { cargo: 'minigun', hits: 190, sinkSeconds: 27 },
      { cargo: 'helicopter', hits: 600, sinkSeconds: 37 },
      { cargo: 'freeze', hits: 350, sinkSeconds: 47 },
    ],
  },
  {
    ...PLAIN_STAGE,
    walkSpeed: 4.1, firstWave: 7, lastWave: 55, lastBossSeconds: 76,
    bosses: [{ kind: 'charger', health: 3200 }, { kind: 'thrower', health: 3300 }], secondsBetweenBosses: 21,
    redShare: 0.6,
    sinkSpread: 1,
    panelPauseFactor: 0.8, mostRowsInBurst: 2,
    containers: [
      { cargo: 'minigun', hits: 195, sinkSeconds: 27 },
      { cargo: 'helicopter', hits: 390, sinkSeconds: 37 },
      { cargo: 'freeze', hits: 360, sinkSeconds: 47 },
    ],
  },
  {
    ...PLAIN_STAGE,
    walkSpeed: 4.15, firstWave: 6, lastWave: 32, lastBossSeconds: 79,
    bosses: [{ kind: 'thrower', health: 2700 }, { kind: 'charger', health: 4000 }], secondsBetweenBosses: 21,
    armouredShare: 0.15,
    sinkSpread: 1,
    panelPauseFactor: 0.8,
    containers: [
      { cargo: 'minigun', hits: 300, sinkSeconds: 27 },
      { cargo: 'helicopter', hits: 500, sinkSeconds: 37 },
      { cargo: 'bomb', hits: 900, sinkSeconds: 47 },
    ],
  },
  {
    ...PLAIN_STAGE,
    walkSpeed: 4.25, firstWave: 7, lastWave: 50, lastBossSeconds: 76,
    bosses: [{ kind: 'charger', health: 3200 }, { kind: 'brute', health: 2600 }], secondsBetweenBosses: 14,
    runnerShare: 0.08, redShare: 0.5,
    sinkSpread: 1,
    panelPauseFactor: 0.85,
    containers: [
      { cargo: 'minigun', hits: 410, sinkSeconds: 27 },
      { cargo: 'helicopter', hits: 600, sinkSeconds: 37 },
      { cargo: 'bomb', hits: 470, sinkSeconds: 47 },
    ],
  },
  {
    ...PLAIN_STAGE,
    walkSpeed: 4.3, firstWave: 7, lastWave: 50, lastBossSeconds: 81,
    bosses: [{ kind: 'thrower', health: 2600 }, { kind: 'brute', health: 3300 }], secondsBetweenBosses: 15,
    runnerShare: 0.06, armouredShare: 0.08,
    sinkSpread: 1,
    panelPauseFactor: 0.8,
    containers: [
      { cargo: 'minigun', hits: 300, sinkSeconds: 27 },
      { cargo: 'barrier', hits: 150, sinkSeconds: 37 },
      { cargo: 'helicopter', hits: 420, sinkSeconds: 47 },
    ],
  },
  {
    ...PLAIN_STAGE,
    walkSpeed: 4.5, firstWave: 7, lastWave: 38, lastBossSeconds: 80,
    bosses: [{ kind: 'charger', health: 2300 }, { kind: 'thrower', health: 3900 }], secondsBetweenBosses: 21,
    runnerShare: 0.07, redShare: 0.6, burstsPerShootablePanel: 3,
    sinkSpread: 1,
    panelPauseFactor: 0.73, mostRowsInBurst: 1,
    containers: [
      { cargo: 'minigun', hits: 400, sinkSeconds: 27 },
      { cargo: 'barrier', hits: 150, sinkSeconds: 37 },
      { cargo: 'helicopter', hits: 430, sinkSeconds: 47 },
    ],
  },
];

/**
 * Where a boss of each kind attacks for the first time, and how long it takes from there to the soldier if nobody hurts
 * it. A brute has no attack but its arrival, so it counts from where the bullets begin to reach it. The times follow
 * from the numbers in charger-rules.ts and thrower-rules.ts, and a test holds them to those.
 */
export const BOSS_APPROACHES: Readonly<Record<BossKind, { firstAttackZ: number; secondsToSoldier: number }>> = {
  brute: { firstAttackZ: -35, secondsToSoldier: 35 / BOSS_WALK_SPEED },
  charger: { firstAttackZ: -23, secondsToSoldier: 18.5 },
  thrower: { firstAttackZ: -26, secondsToSoldier: 20 },
};

/** In sight before the first touch, and seven to nine seconds away: he has passed a first gate by then. */
const FIRST_WAVE_START_Z = -36;
/** A wave is this much deeper for each zombie in it. With the walking speed it says how fast a wave has to be shot. */
const WAVE_DEPTH_PER_ZOMBIE = 0.22;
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
const CLUMP_REACH = { columns: 2, depth: 2.7 };
const PANEL_SPACING = 6.3;
/** Each stage shortens or stretches it by its panelPauseFactor: the faster the gates come, the sooner he is at the highest power. */
const PANEL_PAUSE_SECONDS = { low: 12, high: 16 };
/**
 * So that the last boss is fought in the middle of the horde. Whoever is not in sight when it dies never comes, and the
 * others have to be killed before the stage is won.
 */
const SECONDS_OF_HORDE_BEHIND_LAST_BOSS = 12;
/**
 * Longer than that of the horde, for the time after the last boss too, when what is left of the horde still comes: a
 * boss that a freeze held back, a horde behind a slow container, and one pause between two bursts of panels.
 */
const SECONDS_OF_PANELS_BEHIND_LAST_BOSS = 40;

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
  const zombies = planZombies(strength, lastBossSeconds + SECONDS_OF_HORDE_BEHIND_LAST_BOSS, between);
  const panelBursts = planPanelBursts(strength, lastBossSeconds + SECONDS_OF_PANELS_BEHIND_LAST_BOSS, between);
  const containers = planContainers(strength, between);
  // What only some stages have is drawn last: a draw before this would change the layouts of the first stages.
  giveKindsToZombies(zombies, strength, between);
  giveContentToPanels(panelBursts, strength, between);
  return { zombieWalkSpeed: strength.walkSpeed, zombies, panelRows: panelBursts.flat(), containers, bosses };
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

function giveKindsToZombies(
  zombies: PlannedZombie[],
  { armouredShare, runnerShare }: StageStrength,
  between: RandomBetween,
): void {
  if (armouredShare + runnerShare === 0) return;
  for (const zombie of zombies) {
    const draw = between(0, 1);
    if (draw < armouredShare) zombie.kind = ARMOURED_ZOMBIE;
    else if (draw < armouredShare + runnerShare) zombie.kind = RUNNER_ZOMBIE;
  }
}

/** A few rows close together, and then a pause. All of them are "+1" here. */
function planPanelBursts(
  { panelPauseFactor, mostRowsInBurst }: StageStrength,
  untilSeconds: number,
  between: RandomBetween,
): PlannedPanelRow[][] {
  const bursts: PlannedPanelRow[][] = [];
  let nextZ = -between(3, 6) * PANEL_SPEED;
  while (-nextZ / PANEL_SPEED < untilSeconds) {
    const burst: PlannedPanelRow[] = [];
    const burstCount = Math.round(between(1, mostRowsInBurst));
    for (let index = 0; index < burstCount; index++) {
      burst.push({ content: 'plus', startZ: nextZ });
      nextZ -= PANEL_SPACING;
    }
    bursts.push(burst);
    nextZ -= between(PANEL_PAUSE_SECONDS.low, PANEL_PAUSE_SECONDS.high) * panelPauseFactor * PANEL_SPEED;
  }
  return bursts;
}

function giveContentToPanels(
  bursts: readonly PlannedPanelRow[][],
  { redShare, burstsPerShootablePanel }: StageStrength,
  between: RandomBetween,
): void {
  if (redShare > 0) {
    // The first row always, so that nobody plays such a stage without meeting a red one early.
    for (const [index, row] of bursts.flat().entries()) {
      const isRed = between(0, 1) < redShare || index === 0;
      if (isRed) row.content = between(0, 1) < 0.5 ? 'redLeft' : 'redRight';
    }
  }
  if (burstsPerShootablePanel === 0) return;
  // None in the first burst: whoever only waits there for the first panels would fill it without deciding anything.
  for (let index = 1; index < bursts.length; index += burstsPerShootablePanel) {
    const burst = bursts[index]!;
    burst[Math.floor(between(0, burst.length))]!.content = 'shootable';
  }
}

function planContainers({ containers, sinkSpread }: StageStrength, between: RandomBetween): PlannedContainer[] {
  return containers.map(({ cargo, hits, sinkSeconds }) => ({
    cargo,
    hits,
    startFrontZ: CONTAINER_SINK_FRONT_Z - between(sinkSeconds - sinkSpread, sinkSeconds + sinkSpread) * CONTAINER_SPEED,
  }));
}
