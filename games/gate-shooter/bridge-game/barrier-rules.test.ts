import { describe, expect, test } from 'vitest';
import { PANEL_X } from '../bridge-scene/bridge-layout';
import { BARRIER_STRENGTH, ORDINARY_ZOMBIE, HIGHEST_SOLDIER_POWER } from '../bridge-scene/bridge-world-view';
import type { BridgeSimulation } from './bridge-simulation';
import type { BridgeStagePlan, PlannedBoss } from './bridge-stage-plan';
import { STEP_SECONDS } from './game-step';
import { breakContainer, ENDLESS_HITS, startPowerUpStage, stepUntil } from './power-up-test-stage';

function startBehindBarrier(others: Partial<BridgeStagePlan>): BridgeSimulation {
  const { simulation, container } = startPowerUpStage('barrier', -12, others);
  expect(simulation.view.barrier.strength).toBe(0);
  breakContainer(simulation, container);
  expect(simulation.view.barrier.strength).toBe(BARRIER_STRENGTH);
  return simulation;
}

/** [strength of the barrier, power of the soldier] after each hit, until the stage ends or nothing came for long. */
function hitsOf(simulation: BridgeSimulation, seconds: number): [number, number][] {
  const { barrier, soldier } = simulation.view;
  const hits: [number, number][] = [];
  for (let step = 0; step < seconds / STEP_SECONDS && simulation.phase === 'running'; step++) {
    const before = { strength: barrier.strength, power: soldier.power };
    simulation.step(STEP_SECONDS);
    if (barrier.strength === before.strength && soldier.power === before.power) continue;
    expect(barrier.secondsSinceHit === 0).toBe(barrier.strength < before.strength);
    expect(soldier.secondsSincePowerLoss === 0).toBe(soldier.power < before.power);
    hits.push([barrier.strength, soldier.power]);
  }
  return hits;
}

function boss(kind: PlannedBoss['kind'], startZ: number): PlannedBoss {
  return { kind, x: 0, startZ, health: ENDLESS_HITS };
}

describe('a barrier', () => {
  test('loses one level of strength to each zombie, and then the soldier loses power again', () => {
    const simulation = startBehindBarrier({
      zombies: Array.from({ length: 7 }, (_, index) => ({ kind: ORDINARY_ZOMBIE, column: 14, startZ: -14 - index * 2 })),
    });
    // His bullets do nothing from there.
    simulation.moveSoldier(PANEL_X);
    expect(hitsOf(simulation, 15)).toEqual([[4, 10], [3, 10], [2, 10], [1, 10], [0, 10], [0, 9], [0, 8]]);
  });

  test('loses one to a rock', () => {
    const simulation = startBehindBarrier({ bosses: [boss('thrower', -37)] });
    simulation.moveSoldier(0);
    // He throws no more than five times before he comes down the road himself.
    expect(hitsOf(simulation, 16)).toEqual([[4, 10], [3, 10], [2, 10], [1, 10], [0, 10]]);
  });

  test('loses three to a charge, and what it has no strength for goes on to his power', () => {
    const simulation = startBehindBarrier({ bosses: [boss('charger', -34)] });
    simulation.moveSoldier(0);
    expect(hitsOf(simulation, 20)).toEqual([[2, 10], [0, 9], [0, 6]]);
  });

  test('tells how many levels the last hit took from it, for the plates that fly off', () => {
    const simulation = startBehindBarrier({ bosses: [boss('charger', -34)] });
    const { barrier } = simulation.view;
    simulation.moveSoldier(0);
    for (const levels of [3, 2]) {
      const { strength } = barrier;
      stepUntil(simulation, () => barrier.strength < strength);
      expect(barrier.levelsInLastHit).toBe(levels);
    }
  });

  test('does not stop a boss that comes to him', () => {
    const simulation = startBehindBarrier({ bosses: [boss('brute', -20)] });
    simulation.moveSoldier(0);
    hitsOf(simulation, 30);
    expect(simulation.phase).toBe('lost');
    expect(simulation.lossCause).toBe('boss');
    expect(simulation.soldierPower).toBe(0);
  });

  test('does not stop the gates', () => {
    const simulation = startBehindBarrier({ panelRows: [{ content: 'plus', startZ: -18 }] });
    simulation.view.soldier.power = HIGHEST_SOLDIER_POWER - 1;
    simulation.moveSoldier(PANEL_X);
    simulation.step(5);
    expect(simulation.soldierPower).toBe(HIGHEST_SOLDIER_POWER);
    expect(simulation.view.barrier.strength).toBe(BARRIER_STRENGTH);
  });

  test('is filled up by a second one, and not added to it', () => {
    const { simulation, container } = startPowerUpStage('barrier', -12, {
      containers: [{ cargo: 'barrier', hits: ENDLESS_HITS, startFrontZ: -30 }],
    });
    const { barrier, containers } = simulation.view;
    breakContainer(simulation, container);
    barrier.strength = 2;
    breakContainer(simulation, containers[1]!);
    expect(barrier.strength).toBe(BARRIER_STRENGTH);
  });
});
