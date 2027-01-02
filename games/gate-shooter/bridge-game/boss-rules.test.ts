import { describe, expect, test } from 'vitest';
import { CONTAINER_SIZE, LEFTMOST_SOLDIER_X, PANEL_X, RIGHTMOST_SOLDIER_X } from '../bridge-scene/bridge-layout';
import {
  ORDINARY_ZOMBIE,
  CIRCLE_MARK,
  CIRCLE_MARK_SECONDS,
  DUST_BURST,
  HIGHEST_SOLDIER_POWER,
  NO_MARK,
  STRIPE_MARK,
  STRIPE_MARK_SECONDS,
  type BossKind,
  type BridgeWorldView,
} from '../bridge-scene/bridge-world-view';
import { createSeededRandom } from '../seeded-random';
import { doesMarkTouchSoldier, nearestPlaceOutsideMarks } from './attack-mark-rules';
import { BOSS_HALF_WIDTH, BOSS_SPACING, isBossAlive } from './boss-movement';
import { BridgeSimulation } from './bridge-simulation';
import { BOSS_APPROACHES, BOSS_WALK_SPEED, ZOMBIE_COLUMN_COUNT, type BridgeStagePlan, type PlannedBoss } from './bridge-stage-plan';
import { isContainerWhole } from './container-obstacles';
import {
  createFixedPlacePlayer,
  createSlowChildPlayer,
  createSweepingPlayer,
  type ScriptedPlayer,
} from './scripted-players';

const STEP_SECONDS = 1 / 60;
const LONGEST_FIGHT_SECONDS = 150;
/** Tens of whole fights: on a busy machine they take longer than the five seconds that vitest gives a test. */
const LONGEST_CHECK_MILLISECONDS = 30_000;
const SEEDS = [1, 2, 3, 4, 5];
const ENDLESS_HEALTH = 1_000_000;

const CHARGER: PlannedBoss = { kind: 'charger', x: -1, startZ: -38, health: ENDLESS_HEALTH };
const THROWER: PlannedBoss = { kind: 'thrower', x: 1.5, startZ: -38, health: ENDLESS_HEALTH };
const BOSS_GROUPS: [string, PlannedBoss[]][] = [
  ['a charger', [CHARGER]],
  ['a thrower', [THROWER]],
  ['a charger and a thrower together', [CHARGER, { ...THROWER, x: 2.5, startZ: -41 }]],
];

/** Only bosses come down the road, so nothing else can take power. */
function startedFight(bosses: PlannedBoss[], seed: number, others: Partial<BridgeStagePlan> = {}): BridgeSimulation {
  const plan = { zombieWalkSpeed: 2.4, zombies: [], panelRows: [], containers: [], bosses, ...others };
  const simulation = new BridgeSimulation(1, seed, plan);
  simulation.start();
  return simulation;
}

/** Returns the seconds it took. */
function playToEnd(simulation: BridgeSimulation, player: ScriptedPlayer, afterEachStep: () => void = () => {}): number {
  let steps = 0;
  while (simulation.phase === 'running' && steps < LONGEST_FIGHT_SECONDS / STEP_SECONDS) {
    player(simulation);
    simulation.step(STEP_SECONDS);
    afterEachStep();
    steps += 1;
  }
  expect(simulation.phase).not.toBe('running');
  return steps * STEP_SECONDS;
}

/** Refills his power before every step, so that no attack ends the stage; only a boss that reaches him does. */
function withEndlessPower(player: ScriptedPlayer): ScriptedPlayer {
  return (simulation) => {
    simulation.view.soldier.power = HIGHEST_SOLDIER_POWER;
    player(simulation);
  };
}

function createWanderingPlayer(seed: number): ScriptedPlayer {
  const random = createSeededRandom(seed);
  let steps = 0;
  let go: ScriptedPlayer = () => {};
  return (simulation) => {
    if (steps++ % 50 === 0) {
      go = createFixedPlacePlayer(LEFTMOST_SOLDIER_X + random() * (RIGHTMOST_SOLDIER_X - LEFTMOST_SOLDIER_X));
    }
    go(simulation);
  };
}

type SeenMark = { shape: number; x: number; z: number; halfWidth: number; halfLength: number; stepsSeen: number };

/** Follows every mark from the step in which it appears, and fails when one of them changes. */
function createMarkWatch({ attackMarks }: BridgeWorldView) {
  const live: (SeenMark | null)[] = Array.from({ length: attackMarks.capacity }, () => null);
  const watch = {
    all: [] as SeenMark[],
    /** Those that were on the road until this step. */
    justGone: [] as { mark: SeenMark; slot: number }[],
    justMarked: [] as SeenMark[],
    look(): void {
      watch.justGone = [];
      watch.justMarked = [];
      for (let slot = 0; slot < attackMarks.capacity; slot++) {
        const before = live[slot]!;
        const shape = attackMarks.shape[slot]!;
        const isNew = shape !== NO_MARK && attackMarks.secondsSinceMarked[slot] === 0;
        if (before !== null && (shape === NO_MARK || isNew)) {
          watch.justGone.push({ mark: before, slot });
          live[slot] = null;
        }
        if (shape === NO_MARK) continue;
        const place = {
          shape,
          x: attackMarks.x[slot]!,
          z: attackMarks.z[slot]!,
          halfWidth: attackMarks.halfWidth[slot]!,
          halfLength: attackMarks.halfLength[slot]!,
        };
        if (isNew) {
          const mark = { ...place, stepsSeen: 0 };
          live[slot] = mark;
          watch.all.push(mark);
          watch.justMarked.push(mark);
          continue;
        }
        const mark = live[slot];
        if (mark === null || mark === undefined) throw new Error('A mark appeared that is not new');
        // Compared by hand, here and below: an expectation in every step takes longer than the game itself.
        const hasChanged =
          place.shape !== mark.shape ||
          place.x !== mark.x ||
          place.z !== mark.z ||
          place.halfWidth !== mark.halfWidth ||
          place.halfLength !== mark.halfLength;
        if (hasChanged) throw new Error(`A mark moved or grew: ${JSON.stringify({ mark, place })}`);
        mark.stepsSeen += 1;
      }
    },
  };
  return watch;
}

function liveMarkCount({ attackMarks }: BridgeWorldView): number {
  return attackMarks.shape.filter((shape) => shape !== NO_MARK).length;
}

describe.each(BOSS_GROUPS)('%s', (_, bosses) => {
  test('takes power only where a mark stood for its whole delay without moving', () => {
    let hits = 0;
    for (const seed of SEEDS) {
      const players = [
        createFixedPlacePlayer(0.5),
        createSweepingPlayer(3, RIGHTMOST_SOLDIER_X),
        createSweepingPlayer(7, RIGHTMOST_SOLDIER_X),
        createWanderingPlayer(seed),
      ];
      for (const player of players) {
        const simulation = startedFight(bosses, seed);
        const { soldier } = simulation.view;
        const watch = createMarkWatch(simulation.view);
        playToEnd(simulation, withEndlessPower(player), () => {
          watch.look();
          if (simulation.phase !== 'running' || soldier.power === HIGHEST_SOLDIER_POWER) return;
          hits += 1;
          const hitting = watch.justGone.filter(({ mark }) => Math.abs(mark.x - soldier.x) < mark.halfWidth + 0.6);
          expect(hitting).toHaveLength(1);
          const { shape, stepsSeen } = hitting[0]!.mark;
          const delay = shape === STRIPE_MARK ? STRIPE_MARK_SECONDS : CIRCLE_MARK_SECONDS;
          // The step of the hit, in which the mark is gone, is the last one of the delay.
          expect((stepsSeen + 1) * STEP_SECONDS).toBeGreaterThan(delay - 0.001);
          expect(HIGHEST_SOLDIER_POWER - soldier.power).toBe(shape === STRIPE_MARK ? 3 : 1);
        });
        expect(simulation.lossCause).toBe('boss');
      }
    }
    expect(hits).toBeGreaterThan(20);
  }, LONGEST_CHECK_MILLISECONDS);

  test('never hits a slow child who steps out of the marks', () => {
    for (const seed of SEEDS) {
      for (const startX of [LEFTMOST_SOLDIER_X, -4, -1, 2, 4.4, RIGHTMOST_SOLDIER_X]) {
        const simulation = startedFight(bosses, seed);
        const { soldier } = simulation.view;
        const watch = createMarkWatch(simulation.view);
        playToEnd(simulation, createSlowChildPlayer(startX), () => {
          watch.look();
          if (simulation.phase === 'running' && soldier.secondsSincePowerLoss === 0) {
            throw new Error(`Hit at seed ${seed}, from ${startX}`);
          }
        });
        // Nothing but the boss that walked up to him ended the stage.
        expect(simulation.lossCause).toBe('boss');
        expect(watch.all.length).toBeGreaterThanOrEqual(3);
      }
    }
  }, LONGEST_CHECK_MILLISECONDS);

  test('ends the stage by itself, whatever the player does', () => {
    for (const seed of SEEDS) {
      const seconds = playToEnd(startedFight(bosses, seed), withEndlessPower(createWanderingPlayer(seed)));
      expect(seconds).toBeLessThan(100);
    }
  });

  test('never marks while another boss attacks', () => {
    for (const seed of SEEDS) {
      const simulation = startedFight(bosses, seed);
      const { attackMarks } = simulation.view;
      playToEnd(simulation, withEndlessPower(createWanderingPlayer(seed)), () => {
        const attackers = new Set(attackMarks.bossIndex.filter((_bossIndex, slot) => attackMarks.shape[slot] !== NO_MARK));
        if (attackers.size > 1) throw new Error('Two bosses attack at once');
      });
    }
  });
});

test.each<BossKind>(['brute', 'charger', 'thrower'])('comes to the soldier when the stage plan says so: a %s', (kind) => {
  const { firstAttackZ, secondsToSoldier } = BOSS_APPROACHES[kind];
  const secondsBefore = 4;
  const startZ = firstAttackZ - secondsBefore * BOSS_WALK_SPEED;
  for (const seed of SEEDS) {
    const simulation = startedFight([{ kind, x: -1, startZ, health: ENDLESS_HEALTH }], seed);
    const seconds = playToEnd(simulation, withEndlessPower(createWanderingPlayer(seed)));
    // The plan counts to the line of the soldier, and a boss reaches him a step before it.
    expect(Math.abs(seconds - secondsBefore - secondsToSoldier), `seed ${seed}`).toBeLessThan(2);
  }
});

describe('who stays where he is', () => {
  test.each([-6.5, -2, 1, 4])('is hit by all three charges at %d, three levels each', (soldierX) => {
    for (const seed of SEEDS) {
      const simulation = startedFight([CHARGER], seed);
      simulation.moveSoldier(soldierX);
      const losses: number[] = [];
      playToEnd(simulation, withEndlessPower(() => {}), () => {
        const { power } = simulation.view.soldier;
        if (simulation.phase === 'running' && power < HIGHEST_SOLDIER_POWER) losses.push(HIGHEST_SOLDIER_POWER - power);
      });
      expect(losses).toEqual([3, 3, 3]);
    }
  });

  test.each([LEFTMOST_SOLDIER_X, -2, 1, PANEL_X, RIGHTMOST_SOLDIER_X])(
    'is hit by every volley at %d, one level each',
    (soldierX) => {
      for (const seed of SEEDS) {
        const simulation = startedFight([THROWER], seed);
        simulation.moveSoldier(soldierX);
        const watch = createMarkWatch(simulation.view);
        const losses: number[] = [];
        let volleys = 0;
        playToEnd(simulation, withEndlessPower(() => {}), () => {
          watch.look();
          if (watch.justMarked.length > 0) volleys += 1;
          const { power } = simulation.view.soldier;
          if (simulation.phase === 'running' && power < HIGHEST_SOLDIER_POWER) losses.push(HIGHEST_SOLDIER_POWER - power);
        });
        expect(volleys).toBeGreaterThanOrEqual(6);
        expect(losses).toEqual(Array.from({ length: volleys }, () => 1));
      }
    },
  );

  test('loses the stage at the first charge with the power he starts with, and nothing hits after that', () => {
    const simulation = startedFight([CHARGER, { ...THROWER, x: 2.5, startZ: -41 }], 1);
    simulation.moveSoldier(-1);
    playToEnd(simulation, () => {});
    expect(simulation.lossCause).toBe('charge');
    for (let step = 0; step < 4 / STEP_SECONDS; step++) {
      expect(liveMarkCount(simulation.view)).toBe(0);
      simulation.step(STEP_SECONDS);
      expect(simulation.soldierPower).toBe(0);
    }
  });

  test('loses the stage to the rock that takes his last power', () => {
    const simulation = startedFight([THROWER], 1);
    simulation.moveSoldier(-1);
    playToEnd(simulation, () => {});
    expect(simulation.lossCause).toBe('rock');
    expect(liveMarkCount(simulation.view)).toBe(0);
  });
});

describe('the charger', () => {
  test('is out of reach in the gate lane', () => {
    const simulation = startedFight([CHARGER], 1);
    simulation.moveSoldier(PANEL_X);
    playToEnd(simulation, () => {});
    expect(simulation.lossCause).toBe('boss');
  });

  test('knocks down the zombies in its stripe', () => {
    // A row over the whole lane every three units.
    const zombies = Array.from({ length: ZOMBIE_COLUMN_COUNT * 20 }, (_, index) => ({
      kind: ORDINARY_ZOMBIE,
      column: index % ZOMBIE_COLUMN_COUNT,
      startZ: -12 - Math.floor(index / ZOMBIE_COLUMN_COUNT) * 3,
    }));
    for (const seed of SEEDS) {
      const simulation = startedFight([CHARGER], seed, { zombies });
      const { bosses, fallenZombies, zombies: crowd } = simulation.view;
      const charger = bosses[0]!;
      // His bullets do nothing there, so whatever falls fell to the charge.
      simulation.moveSoldier(PANEL_X);
      let knockedDown = 0;
      playToEnd(simulation, withEndlessPower(() => {}), () => {
        knockedDown += fallenZombies.ageSeconds.filter((age) => age === 0).length;
        // In the step in which the act begins it still stands where it aimed.
        if (charger.act !== 'charging' || charger.actSeconds === 0) return;
        for (let index = 0; index < crowd.count; index++) {
          const isUnderIt =
            Math.abs(crowd.x[index]! - charger.x) < BOSS_HALF_WIDTH && Math.abs(crowd.z[index]! - charger.z) < 1;
          if (isUnderIt) throw new Error('A zombie stands where the charger runs');
        }
      });
      expect(knockedDown).toBeGreaterThan(20);
    }
  });

  test('skips a charge that has no free stripe, and still comes to the soldier in the end', () => {
    for (const seed of SEEDS) {
      // The container closes the left of the lane, and the brute stands in the middle of what is left of it.
      const simulation = startedFight(
        [
          { kind: 'brute', x: 0.5, startZ: -18, health: 400 },
          { ...CHARGER, x: -1.8, startZ: -24 },
        ],
        seed,
        { containers: [{ cargo: 'minigun', hits: ENDLESS_HEALTH, startFrontZ: -45 }] },
      );
      simulation.moveSoldier(0.5);
      const watch = createMarkWatch(simulation.view);
      let wasChargeSkipped = false;
      let previousAct = simulation.view.bosses[1]!.act;
      playToEnd(simulation, withEndlessPower(() => {}), () => {
        watch.look();
        const { act } = simulation.view.bosses[1]!;
        if (previousAct === 'sidestepping' && act === 'walking') wasChargeSkipped = true;
        previousAct = act;
      });
      expect(wasChargeSkipped).toBe(true);
      expect(watch.all.length).toBeLessThan(3);
      expect(simulation.view.bosses[0]!.health).toBe(0);
      expect(simulation.lossCause).toBe('boss');
    }
  });

  test('marks no stripe through a whole container', () => {
    const simulation = startedFight([CHARGER], 1, {
      containers: [{ cargo: 'minigun', hits: ENDLESS_HEALTH, startFrontZ: -30 }],
    });
    simulation.moveSoldier(-5);
    const container = simulation.view.containers[0]!;
    const watch = createMarkWatch(simulation.view);
    playToEnd(simulation, () => {}, () => {
      watch.look();
      for (const { x, halfWidth } of watch.justMarked) {
        if (isContainerWhole(container)) expect(x - halfWidth).toBeGreaterThan(container.x + CONTAINER_SIZE.width / 2);
      }
    });
    expect(watch.all).toHaveLength(3);
  });
});

describe('the thrower', () => {
  test('marks two circles and later three, on the deck, with a free place near the soldier', () => {
    const counts = new Set<number>();
    for (const seed of SEEDS) {
      const simulation = startedFight([THROWER], seed);
      const { attackMarks, soldier } = simulation.view;
      const watch = createMarkWatch(simulation.view);
      let volleys = 0;
      playToEnd(simulation, withEndlessPower(createWanderingPlayer(seed)), () => {
        watch.look();
        if (watch.justMarked.length === 0) return;
        volleys += 1;
        counts.add(watch.justMarked.length);
        if (volleys <= 3) expect(watch.justMarked.length).toBeLessThanOrEqual(2);
        for (const { shape, x, halfWidth } of watch.justMarked) {
          expect(shape).toBe(CIRCLE_MARK);
          expect(x - halfWidth).toBeGreaterThan(-7.81);
          expect(x + halfWidth).toBeLessThan(7.81);
        }
        const freeX = nearestPlaceOutsideMarks(attackMarks, soldier.x)!;
        expect(Math.abs(freeX - soldier.x)).toBeLessThanOrEqual(5);
        expect(attackMarks.shape.some((shape, slot) => shape !== NO_MARK && doesMarkTouchSoldier(attackMarks, slot, freeX))).toBe(
          false,
        );
      });
    }
    expect(counts).toContain(2);
    expect(counts).toContain(3);
  });
});

test('a rock that lands and a charger that stops raise dust, and neither is fire', () => {
  for (const boss of [CHARGER, THROWER]) {
    const simulation = startedFight([boss], 1);
    const { attackMarks, explosions } = simulation.view;
    const player = withEndlessPower(createFixedPlacePlayer(PANEL_X));
    let marksBefore = 0;
    let attacks = 0;
    playToEnd(simulation, player, () => {
      const marks = attackMarks.shape.filter((shape) => shape !== NO_MARK).length;
      if (marks < marksBefore && simulation.phase === 'running') {
        const newBursts = [...explosions.ageSeconds.keys()].filter((slot) => explosions.ageSeconds[slot] === 0);
        expect(newBursts.filter((slot) => explosions.look[slot] === DUST_BURST)).toHaveLength(marksBefore - marks);
        attacks += 1;
      }
      marksBefore = marks;
    });
    expect(attacks).toBeGreaterThan(0);
  }
});

describe('a boss that dies', () => {
  test.each<BossKind>(['charger', 'thrower'])('leaves no mark: a %s', (kind) => {
    for (const seed of SEEDS) {
      const simulation = startedFight([{ kind, x: 0, startZ: -38, health: ENDLESS_HEALTH }], seed);
      const boss = simulation.view.bosses[0]!;
      let hadMark = false;
      playToEnd(simulation, withEndlessPower((current) => current.moveSoldier(boss.x)), () => {
        if (liveMarkCount(simulation.view) > 0 && !hadMark) {
          hadMark = true;
          boss.health = 1;
        }
      });
      expect(hadMark).toBe(true);
      expect(simulation.phase).toBe('won');
      const { soldierPower } = simulation;
      for (let step = 0; step < 4 / STEP_SECONDS; step++) {
        expect(liveMarkCount(simulation.view)).toBe(0);
        simulation.step(STEP_SECONDS);
      }
      expect(simulation.soldierPower).toBe(soldierPower);
    }
  });
});

describe('bosses on one road', () => {
  const crowds: [string, PlannedBoss[]][] = [
    ['in one line', [CHARGER, { ...THROWER, x: -1, startZ: -44 }, { kind: 'brute', x: -1, startZ: -50, health: ENDLESS_HEALTH }]],
    ['a brute ahead', [{ kind: 'brute', x: 0, startZ: -30, health: 2000 }, { ...CHARGER, x: 1 }, { ...THROWER, x: -4, startZ: -42 }]],
    ['two chargers', [CHARGER, { ...CHARGER, x: 2.5, startZ: -40 }, { ...THROWER, startZ: -46 }]],
  ];
  test.each(crowds)('never go through each other: %s', (_, bosses) => {
    for (const seed of SEEDS) {
      const simulation = startedFight(bosses, seed);
      playToEnd(simulation, withEndlessPower(createWanderingPlayer(seed)), () => {
        const alive = simulation.view.bosses.filter(isBossAlive);
        for (const [index, boss] of alive.entries()) {
          for (const other of alive.slice(index + 1)) {
            const gap = Math.max(Math.abs(boss.x - other.x), Math.abs(boss.z - other.z));
            if (gap < BOSS_SPACING - 0.001) throw new Error(`A ${boss.kind} and a ${other.kind} are ${gap} apart`);
          }
        }
      });
    }
  });

  test.each<BossKind>(['charger', 'thrower'])('let the containers pass: a %s', (kind) => {
    for (const x of [-6, -3, 0]) {
      const simulation = startedFight([{ kind, x, startZ: -36, health: ENDLESS_HEALTH }], 1, {
        containers: [{ cargo: 'minigun', hits: ENDLESS_HEALTH, startFrontZ: -45 }],
      });
      const boss = simulation.view.bosses[0]!;
      const container = simulation.view.containers[0]!;
      playToEnd(simulation, withEndlessPower(createSweepingPlayer(5, RIGHTMOST_SOLDIER_X)), () => {
        if (!isContainerWhole(container)) return;
        const isBeside = Math.abs(boss.x - container.x) >= CONTAINER_SIZE.width / 2 + BOSS_HALF_WIDTH - 0.001;
        const isBefore = boss.z >= container.frontZ + BOSS_HALF_WIDTH;
        const isBehind = boss.z <= container.frontZ - CONTAINER_SIZE.length - BOSS_HALF_WIDTH + 0.001;
        if (!isBeside && !isBefore && !isBehind) throw new Error(`The container goes through it at ${boss.x}, ${boss.z}`);
      });
    }
  });
});
