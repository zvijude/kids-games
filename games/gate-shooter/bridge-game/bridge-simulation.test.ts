import { describe, expect, test } from 'vitest';
import { SEEN_FAR_Z } from '../bridge-scene/bridge-camera';
import {
  LEFT_LANE,
  LEFTMOST_SOLDIER_X,
  PANEL_X,
  RIGHT_LANE,
  RIGHTMOST_SOLDIER_X,
  SOLDIER_Z,
} from '../bridge-scene/bridge-layout';
import {
  HIGHEST_SOLDIER_POWER,
  ORDINARY_ZOMBIE,
  type BossView,
  type ContainerView,
} from '../bridge-scene/bridge-world-view';
import { BridgeSimulation, BULLET_DAMAGE_BY_POWER, START_SOLDIER_POWER } from './bridge-simulation';
import { PANEL_TAKE_MIN_X } from './panel-rules';
import { startPlannedStage } from './power-up-test-stage';
import { createGoodPlayer, type ScriptedPlayer } from './scripted-players';

const STEP_SECONDS = 1 / 60;

function startedSimulation(stageNumber: number, seed: number): BridgeSimulation {
  const simulation = new BridgeSimulation(stageNumber, seed);
  simulation.start();
  return simulation;
}

function playUntil(
  simulation: BridgeSimulation,
  player: ScriptedPlayer,
  isReached: () => boolean,
  afterEachStep: () => void = () => {},
): void {
  for (let step = 0; step < 120 / STEP_SECONDS && !isReached(); step++) {
    player(simulation);
    simulation.step(STEP_SECONDS);
    afterEachStep();
  }
  expect(isReached()).toBe(true);
}

/** The good player with the highest power in every step, so that he never loses however the stages are balanced. */
function createStrongestPlayer(seed: number): ScriptedPlayer {
  const goodPlayer = createGoodPlayer(seed);
  return (simulation) => {
    simulation.view.soldier.power = HIGHEST_SOLDIER_POWER;
    goodPlayer(simulation);
  };
}

function nearestZombieZ({ view: { zombies } }: BridgeSimulation): number {
  return Math.max(...zombies.z.subarray(0, zombies.count));
}

function fallenCount({ view: { fallenZombies } }: BridgeSimulation): number {
  return fallenZombies.ageSeconds.filter((age) => age < 100).length;
}

/** Puts a whole container in the way of the soldier, much nearer than the horde. */
function placeContainer(simulation: BridgeSimulation, remainingHits: number): ContainerView {
  const container = simulation.view.containers[1]!;
  Object.assign(container, {
    isPresent: true, x: simulation.view.soldier.x, frontZ: -15, remainingHits, cargo: 'minigun',
  } satisfies Partial<ContainerView>);
  return container;
}

/** Puts a standing boss in the way of the soldier. */
function placeBoss(simulation: BridgeSimulation, z: number, health: number): BossView {
  const boss = simulation.view.bosses[2]!;
  Object.assign(boss, {
    isPresent: true, x: simulation.view.soldier.x, z, health, maxHealth: health,
  } satisfies Partial<BossView>);
  return boss;
}

describe('a stage', () => {
  test('stands still until the first touch, with the horde already in sight', () => {
    const simulation = new BridgeSimulation(1, 1);
    const before = nearestZombieZ(simulation);
    simulation.step(2);
    expect(simulation.phase).toBe('waiting');
    expect(simulation.soldierPower).toBe(START_SOLDIER_POWER);
    expect(nearestZombieZ(simulation)).toBe(before);
    expect(before).toBeGreaterThan(SEEN_FAR_Z + 10);
    simulation.start();
    simulation.step(1.5);
    expect(nearestZombieZ(simulation)).toBeGreaterThan(before + 2);
  });

  test('is the same for the same seed however the time is cut, and another for another seed', () => {
    const inOneCall = startedSimulation(3, 4);
    const inSmallCalls = startedSimulation(3, 4);
    inOneCall.step(12);
    for (let call = 0; call < 12 * 144; call++) inSmallCalls.step(1 / 144);
    expect(inSmallCalls.view).toEqual(inOneCall.view);
    const otherSeed = startedSimulation(3, 5);
    otherSeed.step(12);
    expect(otherSeed.view).not.toEqual(inOneCall.view);
  });

  /** The second number: in stage 10 the gates come slowly, so that he is not at the highest power for most of it. */
  test.each([
    [1, 10],
    [3, 10],
    [10, 18],
  ])('%i has the horde in sight up to its last boss, and panels while he can grow', (stageNumber, longestWithoutPanels) => {
    for (const seed of [1, 8, 15]) {
      const simulation = startedSimulation(stageNumber, seed);
      let stepsWithoutHorde = 0;
      let stepsWithoutPanels = 0;
      let mostWithoutHorde = 0;
      let mostWithoutPanels = 0;
      playUntil(simulation, createGoodPlayer(seed), () => simulation.phase !== 'running', () => {
        const { panels, soldier } = simulation.view;
        const isHordeSeen = simulation.isClearingRoad || nearestZombieZ(simulation) > SEEN_FAR_Z;
        stepsWithoutHorde = isHordeSeen ? 0 : stepsWithoutHorde + 1;
        mostWithoutHorde = Math.max(mostWithoutHorde, stepsWithoutHorde);
        const arePanelsSeen =
          soldier.power === HIGHEST_SOLDIER_POWER ||
          panels.z.some((z, slot) => panels.visible[slot] === 1 && z > SEEN_FAR_Z && z < 0);
        stepsWithoutPanels = arePanelsSeen ? 0 : stepsWithoutPanels + 1;
        mostWithoutPanels = Math.max(mostWithoutPanels, stepsWithoutPanels);
      });
      expect(mostWithoutHorde * STEP_SECONDS).toBeLessThan(3);
      // The pause between two bursts is longer than the time that a panel takes down the road.
      expect(mostWithoutPanels * STEP_SECONDS).toBeLessThan(longestWithoutPanels);
    }
  });
});

describe('the movement of the soldier', () => {
  test('follows an even sweep over the whole deck by the same amount in every step, over the divider too', () => {
    const simulation = startedSimulation(1, 1);
    const { soldier } = simulation.view;
    simulation.moveSoldier(-100);
    simulation.step(STEP_SECONDS);
    expect(soldier.x).toBeCloseTo(LEFTMOST_SOLDIER_X);
    const steps = 72;
    const stepLength = (RIGHTMOST_SOLDIER_X - LEFTMOST_SOLDIER_X) / steps;
    for (const direction of [1, -1]) {
      const startX = soldier.x;
      for (let step = 1; step <= steps; step++) {
        const previousX = soldier.x;
        simulation.moveSoldier(startX + direction * step * stepLength);
        simulation.step(STEP_SECONDS);
        expect(soldier.x - previousX).toBeCloseTo(direction * stepLength, 6);
        expect(soldier.speedX).toBeCloseTo((direction * stepLength) / STEP_SECONDS, 4);
      }
    }
    expect(soldier.x).toBeCloseTo(LEFTMOST_SOLDIER_X);
  });

  test('has the same edges at every power, inside the rails', () => {
    const simulation = startedSimulation(1, 1);
    const { soldier } = simulation.view;
    for (let power = 1; power <= HIGHEST_SOLDIER_POWER; power++) {
      soldier.power = power;
      simulation.moveSoldier(-100);
      simulation.step(STEP_SECONDS);
      expect(soldier.x).toBe(LEFTMOST_SOLDIER_X);
      simulation.moveSoldier(100);
      simulation.step(STEP_SECONDS);
      expect(soldier.x).toBe(RIGHTMOST_SOLDIER_X);
    }
    expect(LEFTMOST_SOLDIER_X).toBeGreaterThan(LEFT_LANE.minX);
    expect(RIGHTMOST_SOLDIER_X).toBeLessThan(RIGHT_LANE.maxX);
  });

  test('stops when the stage is lost', () => {
    const simulation = startedSimulation(3, 1);
    simulation.moveSoldier(PANEL_X);
    playUntil(simulation, () => {}, () => simulation.phase === 'lost');
    const { x } = simulation.view.soldier;
    simulation.moveSoldier(-5);
    simulation.step(1);
    expect(simulation.view.soldier.x).toBe(x);
  });
});

describe('the power of the soldier', () => {
  test.each([1, 5, 10])('stays from 0 to its cap in stage %i, and goes up or down by whole levels', (stageNumber) => {
    for (const seed of [2, 9, 16]) {
      const simulation = startedSimulation(stageNumber, seed);
      const { soldier } = simulation.view;
      let previousPower = soldier.power;
      playUntil(simulation, createGoodPlayer(seed), () => simulation.phase !== 'running', () => {
        expect(soldier.power).toBeLessThanOrEqual(HIGHEST_SOLDIER_POWER);
        expect(soldier.power).toBeGreaterThanOrEqual(0);
        if (soldier.power > previousPower) expect(soldier.secondsSincePowerUp).toBe(0);
        previousPower = soldier.power;
      });
    }
  });

  test('grows by one from each panel that his body touches, never past the cap, and not from beside the panels', () => {
    const beside = startedSimulation(1, 1);
    const touching = startedSimulation(1, 1);
    beside.moveSoldier(PANEL_TAKE_MIN_X - 0.05);
    touching.moveSoldier(PANEL_TAKE_MIN_X + 0.05);
    const takenPanels = { beside: 0, touching: 0 };
    for (const [name, simulation] of [['beside', beside], ['touching', touching]] as const) {
      const { soldier, panels } = simulation.view;
      for (let step = 0; step < 9 / STEP_SECONDS; step++) {
        const visibleBefore = panels.visible.slice();
        const powerBefore = soldier.power;
        simulation.step(STEP_SECONDS);
        const taken = visibleBefore.filter((visible, slot) => {
          return visible === 1 && panels.visible[slot] === 0 && panels.z[slot]! < SOLDIER_Z + 1;
        }).length;
        takenPanels[name] += taken;
        if (soldier.secondsSincePowerLoss > 0) expect(soldier.power).toBe(powerBefore + taken);
      }
    }
    expect(takenPanels.beside).toBe(0);
    expect(takenPanels.touching).toBeGreaterThan(0);

    const strongest = startedSimulation(1, 1);
    strongest.view.soldier.power = HIGHEST_SOLDIER_POWER;
    strongest.moveSoldier(PANEL_X);
    strongest.step(9);
    expect(strongest.view.soldier.power).toBeLessThanOrEqual(HIGHEST_SOLDIER_POWER);
    expect(strongest.view.soldier.secondsSincePowerUp).toBeGreaterThan(9);
  });

  test('goes down by one for each zombie that reaches him, and at 0 the stage is lost to the horde', () => {
    // Apart from one another, so that no two of them reach him in one step.
    const zombies = Array.from({ length: 6 }, (_, index) => ({ kind: ORDINARY_ZOMBIE, column: 14, startZ: -10 - index * 2 }));
    // Between the panels and the fight lane: he takes nothing and hurts nobody.
    const simulation = startPlannedStage({ zombies }, LEFT_LANE.maxX + 0.1, START_SOLDIER_POWER);
    const { soldier } = simulation.view;
    const powers = [soldier.power];
    playUntil(simulation, () => {}, () => simulation.phase !== 'running', () => {
      if (soldier.power === powers[powers.length - 1]) return;
      powers.push(soldier.power);
      expect(soldier.secondsSincePowerLoss).toBe(0);
    });
    expect(powers).toEqual([3, 2, 1, 0]);
    expect(simulation.phase).toBe('lost');
    expect(simulation.lossCause).toBe('horde');
    // The others run on over him.
    const before = nearestZombieZ(simulation);
    simulation.step(0.5);
    expect(simulation.phase).toBe('lost');
    expect(soldier.power).toBe(0);
    expect(nearestZombieZ(simulation)).toBeGreaterThan(before + 1);
  });

  test('is not taken by a zombie that passes his line far aside of him', () => {
    const zombies = [{ kind: ORDINARY_ZOMBIE, column: 14, startZ: -15 }];
    const simulation = startPlannedStage({ zombies }, LEFT_LANE.maxX + 0.1, START_SOLDIER_POWER);
    const { soldier } = simulation.view;
    playUntil(simulation, () => {}, () => nearestZombieZ(simulation) > SOLDIER_Z - 1.5);
    simulation.moveSoldier(RIGHTMOST_SOLDIER_X);
    simulation.step(0.3);
    expect(nearestZombieZ(simulation)).toBeGreaterThan(SOLDIER_Z - 0.9);
    expect(soldier.power).toBe(START_SOLDIER_POWER);
    // It turns after him and reaches him there.
    playUntil(simulation, () => {}, () => soldier.secondsSincePowerLoss === 0);
  });
});

describe('a bullet', () => {
  test('comes from the place of the soldier, one at a time, and carries his power', () => {
    const simulation = startedSimulation(1, 1);
    const { soldier, tracers } = simulation.view;
    simulation.moveSoldier(-4);
    soldier.power = 7;
    simulation.step(STEP_SECONDS);
    const active = Array.from(tracers.active.keys()).filter((slot) => tracers.active[slot] === 1);
    expect(active).toHaveLength(1);
    expect(tracers.x[active[0]!]).toBeCloseTo(soldier.x);
    expect(tracers.power[active[0]!]).toBe(7);
    // Fifteen a second, at every power.
    const slotsFired = new Set<number>();
    for (let step = 0; step < 30; step++) {
      soldier.power = 1 + (step % HIGHEST_SOLDIER_POWER);
      simulation.step(STEP_SECONDS);
      tracers.active.forEach((isActive, slot) => isActive === 1 && slotsFired.add(slot));
    }
    expect(slotsFired.size).toBe(8);
  });

  test('that kills flies on with what is left of its damage, and stops at what it did not kill', () => {
    const damage = BULLET_DAMAGE_BY_POWER[HIGHEST_SOLDIER_POWER]!;
    const simulation = startedSimulation(1, 1);
    const { soldier } = simulation.view;
    soldier.power = HIGHEST_SOLDIER_POWER;
    const nearBoss = placeBoss(simulation, -8, damage - 5);
    const container = placeContainer(simulation, 1000);
    simulation.step(STEP_SECONDS);
    soldier.power = 0;
    simulation.step(1);
    expect(nearBoss.health).toBe(0);
    expect(container.remainingHits).toBe(1000 - 5);
  });

  test('of a high power goes through several zombies of one column, and one of the lowest power through none', () => {
    const killsOfOneBullet = (power: number): number => {
      let mostKills = 0;
      for (const seed of [1, 2, 3, 4, 5]) {
        const simulation = startedSimulation(10, seed);
        const { soldier } = simulation.view;
        // Nobody shoots until the horde is thick before him.
        soldier.power = 0;
        simulation.step(5);
        const fallenBefore = fallenCount(simulation);
        soldier.power = power;
        soldier.secondsSinceShot = 1;
        simulation.step(STEP_SECONDS);
        soldier.power = 0;
        simulation.step(0.7);
        mostKills = Math.max(mostKills, fallenCount(simulation) - fallenBefore);
      }
      return mostKills;
    };
    expect(killsOfOneBullet(1)).toBe(1);
    expect(killsOfOneBullet(HIGHEST_SOLDIER_POWER)).toBeGreaterThanOrEqual(2);
  });

  test('from the right lane hurts nothing, not even what runs at him', () => {
    const simulation = startedSimulation(1, 1);
    simulation.moveSoldier(LEFT_LANE.maxX + 0.1);
    playUntil(simulation, () => {}, () => simulation.phase === 'lost', () => {
      expect(simulation.view.fallenZombies.ageSeconds.every((age) => age > 1)).toBe(true);
    });
  });
});

describe('a container', () => {
  test('gives its weapon when it breaks: a doubled fire rate, and a helicopter', () => {
    const simulation = startedSimulation(3, 1);
    const [minigun, helicopter] = simulation.view.containers;
    const player = createStrongestPlayer(1);
    const shotsInOneSecond = (): number => {
      let shots = 0;
      for (let step = 0; step < 60; step++) {
        player(simulation);
        simulation.step(STEP_SECONDS);
        if (simulation.view.soldier.secondsSinceShot === 0) shots += 1;
      }
      return shots;
    };
    expect(shotsInOneSecond()).toBe(15);
    playUntil(simulation, player, () => minigun!.brokenSeconds !== null);
    expect(simulation.view.helicopter.isActive).toBe(false);
    expect(shotsInOneSecond()).toBe(30);
    playUntil(simulation, player, () => helicopter!.brokenSeconds !== null);
    expect(simulation.view.helicopter.isActive).toBe(true);
  });

  test.each([1, 2, 4, 5, 6, 8, 9, 10])('breaks at power %i whatever is left of its number, which never goes below 0', (power) => {
    const damage = BULLET_DAMAGE_BY_POWER[power]!;
    const simulation = startedSimulation(1, 1);
    simulation.view.soldier.power = power;
    const container = placeContainer(simulation, damage * 2 + 1);
    const seenNumbers = new Set<number>();
    playUntil(simulation, () => {}, () => container.brokenSeconds !== null, () => seenNumbers.add(container.remainingHits));
    expect([...seenNumbers]).toEqual([damage * 2 + 1, damage + 1, 1, 0]);
  });

  test('that is not broken holds the zombies behind it, then sinks and lets them go', () => {
    const simulation = startedSimulation(10, 1);
    simulation.moveSoldier(1.5);
    const container = simulation.view.containers[0]!;
    const { zombies, soldier } = simulation.view;
    const countInside = (): number => {
      let count = 0;
      for (let index = 0; index < zombies.count; index++) {
        const isInside =
          Math.abs(zombies.x[index]! - container.x) < 2 &&
          zombies.z[index]! < container.frontZ - 1 &&
          zombies.z[index]! > container.frontZ - 8.7;
        if (isInside) count += 1;
      }
      return count;
    };
    let hasPassed = false;
    for (let step = 0; step < 40 / STEP_SECONDS && simulation.phase === 'running'; step++) {
      // Kept alive by hand: only the container matters here, and this soldier does not defend himself.
      soldier.power = 5;
      simulation.step(STEP_SECONDS);
      const hasEntered = container.isPresent || container.sinkSeconds !== null;
      if (!hasEntered) continue;
      if (container.sinkSeconds === null) expect(countInside()).toBe(0);
      else hasPassed ||= countInside() > 0;
    }
    expect(container.sinkSeconds).not.toBeNull();
    expect(hasPassed).toBe(true);
    expect(container.brokenSeconds).toBeNull();
  });
});

describe('a boss', () => {
  test.each([LEFTMOST_SOLDIER_X, RIGHTMOST_SOLDIER_X])(
    'that reaches the soldier at %d ends the stage with a loss, whatever his power',
    (soldierX) => {
      const simulation = startedSimulation(1, 1);
      const { soldier } = simulation.view;
      const boss = placeBoss(simulation, -8, 100_000);
      boss.x = -soldierX;
      simulation.moveSoldier(soldierX);
      let powerBefore = 0;
      playUntil(simulation, () => {}, () => simulation.phase !== 'running', () => {
        if (simulation.phase !== 'running') return;
        soldier.power = HIGHEST_SOLDIER_POWER;
        powerBefore = soldier.power;
      });
      expect(simulation.lossCause).toBe('boss');
      expect(powerBefore).toBe(HIGHEST_SOLDIER_POWER);
      expect(simulation.soldierPower).toBe(0);
      // He came to him, and not only to his line.
      expect(Math.abs(boss.x - soldier.x)).toBeLessThan(0.1);
    },
  );
});
