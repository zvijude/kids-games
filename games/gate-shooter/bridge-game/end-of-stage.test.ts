import { describe, expect, test } from 'vitest';
import { SEEN_FAR_Z } from '../bridge-scene/bridge-camera';
import { HIDDEN_FAR_Z, LEFT_LANE, PANEL_X } from '../bridge-scene/bridge-layout';
import { HIGHEST_SOLDIER_POWER, ORDINARY_ZOMBIE } from '../bridge-scene/bridge-world-view';
import { BridgeSimulation } from './bridge-simulation';
import {
  BOSS_APPROACHES,
  BOSS_WALK_SPEED,
  createBridgeStagePlan,
  PANEL_SPEED,
  zombieColumnX,
  type BridgeStagePlan,
  type PlannedBoss,
  type PlannedZombie,
} from './bridge-stage-plan';
import { STEP_SECONDS } from './game-step';
import { ENDLESS_HITS, startPlannedStage, stepUntil } from './power-up-test-stage';
import { createGoodPlayer } from './scripted-players';

const STAGES = Array.from({ length: 10 }, (_, index) => index + 1);
/** In line with this column, which is far from the soldier's place at the left of the lane. */
const ZOMBIE_COLUMN = 14;
const BOSS_X = LEFT_LANE.minX + 2;
const ALMOST_DEAD_BOSS: PlannedBoss = { kind: 'brute', x: BOSS_X, startZ: -15, health: 1 };

function zombieAt(startZ: number, column = ZOMBIE_COLUMN): PlannedZombie {
  return { kind: ORDINARY_ZOMBIE, column, startZ };
}

/** Right after the step in which its last boss died. */
function startClearing(planned: Partial<BridgeStagePlan>, power: number): BridgeSimulation {
  const simulation = startPlannedStage({ bosses: [ALMOST_DEAD_BOSS], ...planned }, BOSS_X, power);
  stepUntil(simulation, () => simulation.isClearingRoad);
  return simulation;
}

function fallenCount({ view: { fallenZombies } }: BridgeSimulation): number {
  return fallenZombies.ageSeconds.filter((age) => age < 100).length;
}

describe('after the last boss', () => {
  test('nobody and no container enters any more, and the panels still come', () => {
    const simulation = startClearing(
      {
        zombies: [zombieAt(-45), ...Array.from({ length: 10 }, (_, index) => zombieAt(HIDDEN_FAR_Z - 3 - index))],
        containers: [{ cargo: 'minigun', hits: ENDLESS_HITS, startFrontZ: HIDDEN_FAR_Z - 3 }],
        panelRows: [{ content: 'plus', startZ: HIDDEN_FAR_Z - 10 }],
      },
      5,
    );
    const { zombies, containers, panels } = simulation.view;
    for (let step = 0; step < 10 / STEP_SECONDS; step++) {
      simulation.step(STEP_SECONDS);
      expect(zombies.count).toBe(1);
      expect(containers[0]!.isPresent).toBe(false);
    }
    expect(simulation.phase).toBe('running');
    expect(panels.visible).toContain(1);
  });

  test('whoever is not in sight yet is gone without a fall, and whoever is in sight stays', () => {
    const simulation = startClearing({ zombies: [zombieAt(SEEN_FAR_Z + 1), zombieAt(SEEN_FAR_Z - 3)] }, 5);
    expect(simulation.view.zombies.count).toBe(1);
    expect(simulation.view.zombies.z[0]).toBeGreaterThan(SEEN_FAR_Z);
    expect(fallenCount(simulation)).toBe(0);
  });

  test('the horde walks on and falls only to what hits it, and the stage is won with the last one', () => {
    const simulation = startClearing({ zombies: [zombieAt(-30), zombieAt(-34)] }, 5);
    const { zombies } = simulation.view;
    const beforeZ = zombies.z[0]!;
    simulation.step(3);
    expect(simulation.phase).toBe('running');
    expect(zombies.count).toBe(2);
    expect(zombies.z[0]! - beforeZ).toBeGreaterThan(5);
    expect(fallenCount(simulation)).toBe(0);
    simulation.moveSoldier(zombieColumnX(ZOMBIE_COLUMN));
    stepUntil(simulation, () => zombies.count === 1);
    expect(simulation.phase).toBe('running');
    stepUntil(simulation, () => zombies.count === 0);
    expect(simulation.phase).toBe('won');
    expect(simulation.lossCause).toBeNull();
    expect(simulation.soldierPower).toBe(5);
    expect(fallenCount(simulation)).toBe(2);
  });

  test('the last one that reaches him takes a level, and the stage is won with what is left', () => {
    const simulation = startClearing({ zombies: [zombieAt(-20)] }, 2);
    simulation.moveSoldier(PANEL_X);
    stepUntil(simulation, () => simulation.phase !== 'running');
    expect(simulation.phase).toBe('won');
    expect(simulation.soldierPower).toBe(1);
  });

  test('the last one that takes his last level loses him the stage in the step that would have won it', () => {
    const simulation = startClearing({ zombies: [zombieAt(-20)] }, 1);
    simulation.moveSoldier(PANEL_X);
    stepUntil(simulation, () => simulation.phase !== 'running');
    expect(simulation.view.zombies.count).toBe(0);
    expect(simulation.phase).toBe('lost');
    expect(simulation.lossCause).toBe('horde');
    simulation.step(3);
    expect(simulation.phase).toBe('lost');
  });

  test('the stage is won at once when nobody is in sight', () => {
    const simulation = startClearing({ zombies: [zombieAt(HIDDEN_FAR_Z - 3)] }, 5);
    expect(simulation.phase).toBe('won');
  });
});

test('a boss that is still to come keeps the stage going', () => {
  const simulation = startPlannedStage(
    { bosses: [ALMOST_DEAD_BOSS, { kind: 'brute', x: BOSS_X, startZ: HIDDEN_FAR_Z - 20, health: 1 }] },
    BOSS_X,
    5,
  );
  const { bosses } = simulation.view;
  stepUntil(simulation, () => bosses[0]!.fallSeconds !== null);
  simulation.step(2);
  expect(simulation.isClearingRoad).toBe(false);
  expect(simulation.phase).toBe('running');
  stepUntil(simulation, () => simulation.phase !== 'running');
  expect(simulation.phase).toBe('won');
  expect(bosses[1]!.health).toBe(0);
});

test('a plan with no bosses never ends, whoever falls in it', () => {
  const simulation = startPlannedStage({ zombies: [zombieAt(-20)] }, zombieColumnX(ZOMBIE_COLUMN), 5);
  stepUntil(simulation, () => fallenCount(simulation) === 1);
  simulation.step(60);
  expect(simulation.view.zombies.count).toBe(0);
  expect(simulation.phase).toBe('running');
});

describe('a whole stage', () => {
  test.each([[1, 1], [4, 1], [10, 9]])('%i is won when its bosses and everyone in sight are dead', (stageNumber, seed) => {
    const simulation = new BridgeSimulation(stageNumber, seed);
    const { soldier, zombies, bosses } = simulation.view;
    const player = createGoodPlayer(seed);
    let countWhileClearing = Infinity;
    simulation.start();
    stepUntil(simulation, () => {
      if (simulation.isClearingRoad) {
        expect(zombies.count).toBeLessThanOrEqual(countWhileClearing);
        countWhileClearing = zombies.count;
      }
      if (simulation.phase !== 'running') return true;
      // So that he never loses, however the stages are balanced.
      soldier.power = HIGHEST_SOLDIER_POWER;
      player(simulation);
      return false;
    });
    expect(simulation.phase).toBe('won');
    expect(countWhileClearing).toBe(0);
    expect(bosses.every(({ health, isPresent }) => !isPresent || health === 0)).toBe(true);
  });

  test.each(STAGES)('%i has panels for the time after its last boss', (stageNumber) => {
    for (let seed = 1; seed <= 20; seed++) {
      const { bosses, panelRows } = createBridgeStagePlan(stageNumber, seed);
      const { kind, startZ } = bosses[bosses.length - 1]!;
      const { firstAttackZ, secondsToSoldier } = BOSS_APPROACHES[kind];
      const bossSeconds = (firstAttackZ - startZ) / BOSS_WALK_SPEED + secondsToSoldier;
      const lastPanelSeconds = -panelRows[panelRows.length - 1]!.startZ / PANEL_SPEED;
      // The good player needed at most 13 seconds for what was left of the horde, in seeds 1-100.
      expect(lastPanelSeconds - bossSeconds, `seed ${seed}`).toBeGreaterThan(15);
    }
  });
});
