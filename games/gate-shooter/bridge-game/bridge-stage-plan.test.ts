import { describe, expect, test } from 'vitest';
import { DIVIDER_NEAR_Z, LEFT_LANE, SOLDIER_Z } from '../bridge-scene/bridge-layout';
import {
  ARMOURED_ZOMBIE,
  CONTAINER_CAPACITY,
  LEFT_PANEL,
  PLUS_PANEL,
  RED_PANEL,
  RIGHT_PANEL,
  RUNNER_ZOMBIE,
  type BossKind,
} from '../bridge-scene/bridge-world-view';
import { PLAYED_SEEDS } from './bridge-acceptance';
import { BridgeSimulation, BULLET_RANGE } from './bridge-simulation';
import {
  BOSS_APPROACHES,
  BOSS_WALK_SPEED,
  CONTAINER_SPEED,
  createBridgeStagePlan,
  PANEL_SPEED,
  ZOMBIE_COLUMN_COUNT,
  zombieColumnX,
  type BridgeStagePlan,
} from './bridge-stage-plan';
import { STEP_SECONDS } from './game-step';

/** Long enough for the pause between two small waves. */
const STRETCH_SECONDS = 8;
const STAGES = Array.from({ length: 10 }, (_, index) => index + 1);
const SEEDS = [1, 4, 7, 12, 20];

function thirdOfFightLane(x: number): number {
  return Math.floor(((x - LEFT_LANE.minX) / (LEFT_LANE.maxX - LEFT_LANE.minX)) * 3);
}

describe('the zombies of a stage', () => {
  test('have columns over the whole fight lane and no wider', () => {
    expect(zombieColumnX(0) - LEFT_LANE.minX).toBeLessThan(0.7);
    expect(LEFT_LANE.maxX - zombieColumnX(ZOMBIE_COLUMN_COUNT - 1)).toBeLessThan(0.7);
    expect(zombieColumnX(0)).toBeGreaterThan(LEFT_LANE.minX);
    expect(zombieColumnX(ZOMBIE_COLUMN_COUNT - 1)).toBeLessThan(LEFT_LANE.maxX);
  });

  test.each(STAGES)('of stage %i come in every third of the lane in any stretch of a few seconds', (stageNumber) => {
    for (const seed of SEEDS) {
      const { zombies, zombieWalkSpeed } = createBridgeStagePlan(stageNumber, seed);
      const arrivals = zombies.map(({ column, startZ }) => ({
        seconds: (DIVIDER_NEAR_Z - startZ) / zombieWalkSpeed,
        third: thirdOfFightLane(zombieColumnX(column)),
      }));
      const lastSeconds = arrivals[arrivals.length - 1]!.seconds;
      for (let from = arrivals[0]!.seconds; from + STRETCH_SECONDS < lastSeconds; from += 0.5) {
        const thirds = new Set(
          arrivals.filter(({ seconds }) => seconds >= from && seconds < from + STRETCH_SECONDS).map(({ third }) => third),
        );
        expect([...thirds].sort(), `seed ${seed}, from second ${from.toFixed(1)}`).toEqual([0, 1, 2]);
      }
    }
  });

  test.each(STAGES)('of stage %i stand in clumps, so that it matters where to aim', (stageNumber) => {
    const groupSize = 40;
    const evenShareOfThreeColumns = (groupSize * 3) / ZOMBIE_COLUMN_COUNT;
    const thickness: number[] = [];
    for (const seed of SEEDS) {
      const { zombies } = createBridgeStagePlan(stageNumber, seed);
      for (let first = 0; first + groupSize <= zombies.length; first += groupSize) {
        const group = zombies.slice(first, first + groupSize);
        const countsOfThreeColumns = Array.from(
          { length: ZOMBIE_COLUMN_COUNT - 2 },
          (_, left) => group.filter(({ column }) => column >= left && column < left + 3).length,
        );
        thickness.push(Math.max(...countsOfThreeColumns) / evenShareOfThreeColumns);
      }
    }
    // Forty zombies that are scattered evenly give 1.6 here.
    expect(thickness.reduce((sum, value) => sum + value, 0) / thickness.length).toBeGreaterThan(2);
  });
});

describe('the bosses of a stage', () => {
  /** In the order in which they come, stage 1 first. */
  const KINDS_BY_STAGE: readonly (readonly BossKind[])[] = [
    ['brute'],
    ['charger'],
    ['thrower'],
    ['brute', 'charger'],
    ['brute', 'thrower'],
    ['charger', 'thrower'],
    ['thrower', 'charger'],
    ['charger', 'brute'],
    ['thrower', 'brute'],
    ['charger', 'thrower'],
  ];

  test.each(STAGES)('of stage %i are of the kinds planned for it, in this order', (stageNumber) => {
    for (const seed of PLAYED_SEEDS) {
      const { bosses } = createBridgeStagePlan(stageNumber, seed);
      expect(bosses.map(({ kind }) => kind), `seed ${seed}`).toEqual(KINDS_BY_STAGE[stageNumber - 1]);
      const startZs = bosses.map(({ startZ }) => startZ);
      expect(startZs, `seed ${seed}`).toEqual([...startZs].sort((first, second) => second - first));
    }
  });

  test('are of two different kinds from stage 4 on, and of all three kinds in the whole game', () => {
    const kindsOf = (stageNumber: number): Set<BossKind> =>
      new Set(createBridgeStagePlan(stageNumber, 1).bosses.map(({ kind }) => kind));
    for (const stageNumber of STAGES.slice(3)) expect(kindsOf(stageNumber).size, `stage ${stageNumber}`).toBe(2);
    expect(new Set(STAGES.flatMap((stageNumber) => [...kindsOf(stageNumber)])).size).toBe(3);
  });

  test('of stage 2 charge only after gates came: one charge takes all the power he starts with', () => {
    for (const seed of PLAYED_SEEDS) {
      const { bosses, panelRows } = createBridgeStagePlan(2, seed);
      const firstChargeSeconds = (BOSS_APPROACHES.charger.firstAttackZ - bosses[0]!.startZ) / BOSS_WALK_SPEED;
      const gatesBefore = panelRows.filter(({ startZ }) => -startZ / PANEL_SPEED < firstChargeSeconds);
      expect(gatesBefore.length, `seed ${seed}`).toBeGreaterThanOrEqual(2);
    }
  });
});

/** FNV-1a, in 32 bits. */
function hashOf(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193) >>> 0;
  return hash;
}

describe('the first stages', () => {
  /** Of the plans of all the played seeds, as they were when the ten stages were balanced together. */
  test.each([
    [1, 1196322153],
    [2, 3159495282],
    [3, 1020759849],
  ])('keep the layouts of stage %i: its balance has no margin for other ones', (stageNumber, expectedHash) => {
    const plans = PLAYED_SEEDS.map((seed) => createBridgeStagePlan(stageNumber, seed));
    expect(hashOf(JSON.stringify(plans))).toBe(expectedHash);
  });
});

describe('what the player meets for the first time', () => {
  type Novelty = 'armour' | 'freeze' | 'red panel' | 'bomb' | 'runner' | 'barrier' | 'shootable panel';
  const FIRST_STAGES: readonly (readonly [Novelty, number])[] = [
    ['armour', 4],
    ['freeze', 5],
    ['red panel', 6],
    ['bomb', 7],
    ['runner', 8],
    ['barrier', 9],
    ['shootable panel', 10],
  ];
  /** The good player won no stage from 4 on faster than this, in seeds 1-100. */
  const EARLIEST_WIN_SECONDS = 56;

  /** When the first one comes into the range of the bullets, and Infinity when the plan has none. */
  function secondsUntilInReach(plan: BridgeStagePlan, novelty: Novelty): number {
    const secondsFrom = (startZ: number, speed: number): number => Math.max(0, (SOLDIER_Z - BULLET_RANGE - startZ) / speed);
    const firstZombie = (kind: number): number =>
      Math.min(
        ...plan.zombies.filter((zombie) => zombie.kind === kind).map(({ startZ }) => secondsFrom(startZ, plan.zombieWalkSpeed)),
      );
    const firstPanel = (contents: readonly string[]): number =>
      Math.min(
        ...plan.panelRows
          .filter(({ content }) => contents.includes(content))
          .map(({ startZ }) => secondsFrom(startZ, PANEL_SPEED)),
      );
    switch (novelty) {
      case 'armour':
        return firstZombie(ARMOURED_ZOMBIE);
      case 'runner':
        return firstZombie(RUNNER_ZOMBIE);
      case 'red panel':
        return firstPanel(['redLeft', 'redRight']);
      case 'shootable panel':
        return firstPanel(['shootable']);
      default:
        return Math.min(
          ...plan.containers
            .filter(({ cargo }) => cargo === novelty)
            .map(({ startFrontZ }) => secondsFrom(startFrontZ, CONTAINER_SPEED)),
        );
    }
  }

  function stagesWith(novelty: Novelty): number[] {
    return STAGES.filter((stageNumber) =>
      PLAYED_SEEDS.some((seed) => secondsUntilInReach(createBridgeStagePlan(stageNumber, seed), novelty) < Infinity),
    );
  }

  test.each(FIRST_STAGES)('%s: not before stage %i, and there in every layout early enough', (novelty, firstStage) => {
    expect(stagesWith(novelty)[0]).toBe(firstStage);
    for (const seed of PLAYED_SEEDS) {
      const seconds = secondsUntilInReach(createBridgeStagePlan(firstStage, seed), novelty);
      expect(seconds, `seed ${seed}`).toBeLessThan(EARLIEST_WIN_SECONDS);
    }
  });

  test('is one thing in each stage from 4 to 10', () => {
    const firstStages = FIRST_STAGES.map(([novelty]) => stagesWith(novelty)[0]);
    expect(firstStages).toEqual([4, 5, 6, 7, 8, 9, 10]);
  });

  test('comes again in a later stage, but for the last one', () => {
    for (const [novelty] of FIRST_STAGES.slice(0, -1)) {
      expect(stagesWith(novelty).length, novelty).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('the panels of a stage', () => {
  const STAGES_WITH_RED = [6, 8, 10];

  test.each(STAGES_WITH_RED)('of stage %i: beside every red half stands a blue one', (stageNumber) => {
    const simulation = new BridgeSimulation(stageNumber, 1);
    const { panels } = simulation.view;
    simulation.start();
    let redSeen = 0;
    for (let step = 0; step < 60 / STEP_SECONDS; step++) {
      simulation.step(STEP_SECONDS);
      for (let slot = 0; slot < panels.capacity; slot++) {
        if (panels.visible[slot] === 0 || panels.kind[slot] !== RED_PANEL) continue;
        redSeen += 1;
        const otherSide = panels.side[slot] === LEFT_PANEL ? RIGHT_PANEL : LEFT_PANEL;
        const hasBlue = Array.from({ length: panels.capacity }, (_, other) => other).some((other) => {
          const isBlue = panels.visible[other] === 1 && panels.kind[other] === PLUS_PANEL && panels.side[other] === otherSide;
          return isBlue && panels.z[other] === panels.z[slot];
        });
        expect(hasBlue, `second ${(step * STEP_SECONDS).toFixed(1)}`).toBe(true);
      }
    }
    expect(redSeen).toBeGreaterThan(0);
  });

  test('of stage 10 are never shootable in the first burst, where a player who only waits would fill one', () => {
    for (const seed of PLAYED_SEEDS) {
      const { panelRows } = createBridgeStagePlan(10, seed);
      const firstShootable = panelRows.findIndex(({ content }) => content === 'shootable');
      const secondsBetweenRows = panelRows
        .slice(1, firstShootable + 1)
        .map(({ startZ }, index) => (panelRows[index]!.startZ - startZ) / PANEL_SPEED);
      expect(Math.max(...secondsBetweenRows), `seed ${seed}`).toBeGreaterThan(10);
    }
  });
});

describe('the containers of a stage', () => {
  test.each(STAGES)('of stage %i carry different things and leave the zombies a place between them', (stageNumber) => {
    for (const seed of PLAYED_SEEDS) {
      const { containers } = createBridgeStagePlan(stageNumber, seed);
      expect(containers.length).toBeLessThanOrEqual(CONTAINER_CAPACITY);
      expect(new Set(containers.map(({ cargo }) => cargo)).size).toBe(containers.length);
      containers.slice(1).forEach(({ startFrontZ }, index) => {
        const secondsBetween = (containers[index]!.startFrontZ - startFrontZ) / CONTAINER_SPEED;
        expect(secondsBetween, `seed ${seed}`).toBeGreaterThanOrEqual(8);
      });
    }
  });
});
