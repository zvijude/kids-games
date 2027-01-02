import { describe, expect, test } from 'vitest';
import { PANEL_X } from '../bridge-scene/bridge-layout';
import {
  HIGHEST_SOLDIER_POWER,
  LEFT_PANEL,
  ORDINARY_ZOMBIE,
  PLUS_PANEL,
  RED_PANEL,
  RIGHT_PANEL,
  SHOOTABLE_PANEL,
  WHOLE_PANEL,
  type BridgeWorldView,
} from '../bridge-scene/bridge-world-view';
import type { BridgeSimulation } from './bridge-simulation';
import { PANEL_SPEED, type PanelRowContent } from './bridge-stage-plan';
import { STEP_SECONDS } from './game-step';
import { HIGHEST_SHOOTABLE_NUMBER, HITS_PER_PANEL_NUMBER, PANEL_TAKE_MIN_X } from './panel-rules';
import { breakContainer, startPlannedStage, startPowerUpStage, stepUntil } from './power-up-test-stage';

const LEFT_HALF_X = PANEL_X - 0.7;
const RIGHT_HALF_X = PANEL_X + 0.7;

function visibleCount({ panels }: BridgeWorldView): number {
  return panels.visible.filter((visible) => visible === 1).length;
}

function startRow(content: PanelRowContent, x: number, power: number, startZ = -5): BridgeSimulation {
  return startPlannedStage({ panelRows: [{ content, startZ }] }, x, power);
}

/** His power after the row was taken or has gone by. */
function powerAfterRow(simulation: BridgeSimulation): number {
  stepUntil(simulation, () => visibleCount(simulation.view) === 0);
  return simulation.soldierPower;
}

describe('a red panel beside a "+1"', () => {
  test('stands with it in one row, each in its half', () => {
    for (const [content, redSide, plusSide] of [
      ['redLeft', LEFT_PANEL, RIGHT_PANEL],
      ['redRight', RIGHT_PANEL, LEFT_PANEL],
    ] as const) {
      const { panels } = startRow(content, 0, 5).view;
      const slots = [0, 1].sort((first, second) => panels.kind[second]! - panels.kind[first]!);
      expect(slots.map((slot) => [panels.kind[slot], panels.side[slot], panels.number[slot]])).toEqual([
        [RED_PANEL, redSide, -1],
        [PLUS_PANEL, plusSide, 1],
      ]);
      expect(panels.z[0]).toBe(panels.z[1]);
    }
  });

  test.each([
    ['redLeft', LEFT_HALF_X, 4],
    ['redLeft', RIGHT_HALF_X, 6],
    ['redRight', LEFT_HALF_X, 6],
    ['redRight', RIGHT_HALF_X, 4],
    // The middle belongs to the right half.
    ['redLeft', PANEL_X, 6],
    ['redRight', PANEL_X, 4],
    ['redRight', PANEL_X - 0.001, 6],
  ] as const)('%s at x = %f leaves power %i of 5, and both halves go at once', (content, x, power) => {
    const simulation = startRow(content, x, 5);
    const { view } = simulation;
    stepUntil(simulation, () => visibleCount(view) < 2);
    expect(visibleCount(view)).toBe(0);
    expect(simulation.soldierPower).toBe(power);
    expect(power > 5 ? view.soldier.secondsSincePowerUp : view.soldier.secondsSincePowerLoss).toBe(0);
    simulation.step(1);
    expect(simulation.soldierPower).toBe(power);
  });

  test('is decided when the row passes his middle, and not by the half that he touches first', () => {
    const simulation = startRow('redLeft', LEFT_HALF_X, 5);
    const { panels } = simulation.view;
    stepUntil(simulation, () => panels.z[0]! > -0.1);
    expect(visibleCount(simulation.view)).toBe(2);
    simulation.moveSoldier(RIGHT_HALF_X);
    expect(powerAfterRow(simulation)).toBe(6);
  });

  test('is taken by whoever comes a moment late, and not by whoever comes after that', () => {
    for (const [comesAtZ, power] of [[0.4, 4], [0.65, 5]] as const) {
      const simulation = startRow('redLeft', PANEL_TAKE_MIN_X - 0.1, 5);
      stepUntil(simulation, () => simulation.view.panels.z[0]! > comesAtZ);
      expect(visibleCount(simulation.view)).toBe(2);
      simulation.moveSoldier(LEFT_HALF_X);
      expect(powerAfterRow(simulation)).toBe(power);
    }
  });

  test('takes a level at power 2, and never the last one', () => {
    for (const power of [2, 1]) {
      const simulation = startRow('redLeft', LEFT_HALF_X, power);
      expect(powerAfterRow(simulation)).toBe(1);
      expect(simulation.phase).toBe('running');
      expect(simulation.view.soldier.secondsSincePowerLoss === 0).toBe(power === 2);
    }
  });

  test('goes past a barrier and does not wear it', () => {
    const { simulation, container } = startPowerUpStage('barrier', -12, { panelRows: [{ content: 'redLeft', startZ: -18 }] });
    breakContainer(simulation, container);
    const { strength } = simulation.view.barrier;
    simulation.view.soldier.power = 5;
    simulation.moveSoldier(LEFT_HALF_X);
    // At the highest power, with which he broke the container, the row was hidden.
    simulation.step(STEP_SECONDS);
    expect(powerAfterRow(simulation)).toBe(4);
    expect(simulation.view.barrier.strength).toBe(strength);
  });
});

describe.each(['plus', 'redLeft', 'redRight', 'shootable'] as const)('a row of %s at the highest power', (content) => {
  test('is never seen, and goes by him without giving or taking anything', () => {
    for (const x of [LEFT_HALF_X, RIGHT_HALF_X]) {
      const simulation = startRow(content, x, HIGHEST_SOLDIER_POWER, -20);
      for (let step = 0; step < 6 / STEP_SECONDS; step++) {
        simulation.step(STEP_SECONDS);
        expect(visibleCount(simulation.view)).toBe(0);
      }
      const { soldier, panels } = simulation.view;
      expect(panels.z[0]).toBeGreaterThan(0);
      expect(soldier.power).toBe(HIGHEST_SOLDIER_POWER);
      expect(soldier.secondsSincePowerUp).toBeGreaterThan(100);
      expect(soldier.secondsSincePowerLoss).toBeGreaterThan(100);
    }
  });

  test('is seen again where it is when he lost power early enough, and is then like any other', () => {
    const simulation = startRow(content, 0, HIGHEST_SOLDIER_POWER, -30);
    const { panels, soldier } = simulation.view;
    simulation.step(2);
    const hiddenZ = panels.z[0]!;
    expect(hiddenZ).toBeCloseTo(-30 + 2 * PANEL_SPEED, 1);
    soldier.power = 5;
    simulation.step(STEP_SECONDS);
    expect(visibleCount(simulation.view)).toBe(content.startsWith('red') ? 2 : 1);
    expect(panels.z[0]! - hiddenZ).toBeCloseTo(PANEL_SPEED * STEP_SECONDS, 4);
    expect(panels.secondsSinceShownAgain[0]).toBe(0);
    simulation.moveSoldier(RIGHT_HALF_X);
    expect(powerAfterRow(simulation)).toBe(content === 'redRight' ? 4 : content === 'shootable' ? 5 + panels.number[0]! : 6);
  });

  test('stays away for good when he lost power too late to choose', () => {
    const simulation = startRow(content, RIGHT_HALF_X, HIGHEST_SOLDIER_POWER, -20);
    const { panels, soldier } = simulation.view;
    stepUntil(simulation, () => panels.z[0]! > -11.9);
    soldier.power = 5;
    for (let step = 0; step < 4 / STEP_SECONDS; step++) {
      simulation.step(STEP_SECONDS);
      expect(visibleCount(simulation.view)).toBe(0);
    }
    expect(simulation.soldierPower).toBe(5);
  });
});

test('the panel that brings him to the highest power hides all the others in the same step', () => {
  const simulation = startPlannedStage(
    { panelRows: [{ content: 'plus', startZ: -5 }, { content: 'redLeft', startZ: -12 }, { content: 'shootable', startZ: -20 }] },
    PANEL_X,
    HIGHEST_SOLDIER_POWER - 1,
  );
  simulation.step(STEP_SECONDS);
  expect(visibleCount(simulation.view)).toBe(4);
  stepUntil(simulation, () => simulation.soldierPower === HIGHEST_SOLDIER_POWER);
  expect(visibleCount(simulation.view)).toBe(0);
});

describe('a shootable panel', () => {
  /** [number, hits on the way to the next one] after each bullet that met it, which is gone in that step. */
  function hitsUntilTaken(simulation: BridgeSimulation): [number, number][] {
    const { panels, tracers } = simulation.view;
    const hits: [number, number][] = [];
    const activeCount = (): number => tracers.active.filter((active) => active === 1).length;
    let activeBefore = activeCount();
    stepUntil(simulation, () => {
      const fired = simulation.view.soldier.secondsSinceShot === 0 ? 1 : 0;
      if (activeCount() < activeBefore + fired) {
        hits.push([panels.number[0]!, Math.round(panels.fillShare[0]! * HITS_PER_PANEL_NUMBER)]);
      }
      activeBefore = activeCount();
      return panels.visible[0] === 0;
    });
    return hits;
  }

  test.each([1, 6])('fills with every bullet at power %i, up to its highest number, and gives that', (power) => {
    const simulation = startRow('shootable', PANEL_X, power, -35);
    const { panels } = simulation.view;
    expect([panels.kind[0], panels.side[0], panels.number[0], panels.fillShare[0]]).toEqual([SHOOTABLE_PANEL, WHOLE_PANEL, 1, 0]);
    const hits = hitsUntilTaken(simulation);
    const hitsToTop = HITS_PER_PANEL_NUMBER * (HIGHEST_SHOOTABLE_NUMBER - 1);
    expect(hits.length).toBeGreaterThan(hitsToTop + 20);
    expect(hits.slice(0, hitsToTop - 1)).toEqual(
      Array.from({ length: hitsToTop - 1 }, (_, index) => [
        1 + Math.floor((index + 1) / HITS_PER_PANEL_NUMBER),
        (index + 1) % HITS_PER_PANEL_NUMBER,
      ]),
    );
    for (const hit of hits.slice(hitsToTop - 1)) expect(hit).toEqual([HIGHEST_SHOOTABLE_NUMBER, HITS_PER_PANEL_NUMBER]);
    expect(simulation.soldierPower).toBe(power + HIGHEST_SHOOTABLE_NUMBER);
  });

  test('starts to jump in the step in which its number rises', () => {
    const simulation = startRow('shootable', PANEL_X, 6, -35);
    const { panels } = simulation.view;
    expect(panels.secondsSinceNumberRose[0]).toBeGreaterThan(100);
    for (let number = 2; number <= HIGHEST_SHOOTABLE_NUMBER; number++) {
      stepUntil(simulation, () => panels.number[0] === number);
      // The bullets of a step fly before its panels move.
      expect(panels.secondsSinceNumberRose[0]).toBeCloseTo(STEP_SECONDS, 6);
    }
    // Bullets that raise it no more do not make it jump again.
    simulation.step(0.5);
    expect(panels.secondsSinceNumberRose[0]).toBeCloseTo(0.5, 1);
  });

  test('gives the number that it has when he goes through, and no more than the highest power', () => {
    for (const [power, powerAfter] of [[3, 5], [HIGHEST_SOLDIER_POWER - 1, HIGHEST_SOLDIER_POWER]] as const) {
      const simulation = startRow('shootable', PANEL_X, power, -35);
      const { panels } = simulation.view;
      stepUntil(simulation, () => panels.number[0] === 2);
      // In the fight lane his bullets do not meet it, and those in the air add less than another number.
      simulation.moveSoldier(0);
      stepUntil(simulation, () => panels.z[0]! > -0.5);
      expect(panels.number[0]).toBe(2);
      simulation.moveSoldier(PANEL_X);
      expect(powerAfterRow(simulation)).toBe(powerAfter);
    }
  });

  test('stops the bullets of the nearest one only, and the other panels stop none', () => {
    const simulation = startPlannedStage(
      { panelRows: [{ content: 'plus', startZ: -20 }, { content: 'shootable', startZ: -24 }, { content: 'shootable', startZ: -28 }] },
      PANEL_X,
      3,
    );
    const { panels } = simulation.view;
    simulation.step(3);
    expect(panels.number[1]).toBeGreaterThan(1);
    expect(panels.fillShare[2]).toBe(0);
    expect(panels.number[2]).toBe(1);
  });

  test('keeps its number and its hits while it is hidden, and no bullet meets it then', () => {
    const simulation = startRow('shootable', PANEL_X, 6, -40);
    const { panels, soldier, tracers } = simulation.view;
    stepUntil(simulation, () => panels.number[0] === 2 && panels.fillShare[0]! > 0.3);
    soldier.power = HIGHEST_SOLDIER_POWER;
    simulation.step(STEP_SECONDS);
    expect(panels.visible[0]).toBe(0);
    const { z, number, fillShare } = { z: panels.z[0]!, number: panels.number[0], fillShare: panels.fillShare[0] };
    simulation.step(1.5);
    expect(panels.number[0]).toBe(number);
    expect(panels.fillShare[0]).toBe(fillShare);
    expect(panels.z[0]! - z).toBeCloseTo(1.5 * PANEL_SPEED, 2);
    expect(tracers.z.some((tracerZ, slot) => tracers.active[slot] === 1 && tracerZ < panels.z[0]! - 2)).toBe(true);
    soldier.power = 5;
    simulation.step(STEP_SECONDS);
    expect(panels.visible[0]).toBe(1);
    expect(panels.number[0]).toBe(number);
    expect(panels.fillShare[0]).toBe(fillShare);
  });

  test('is the only thing that the bullets of the gate lane touch', () => {
    const simulation = startPlannedStage(
      {
        panelRows: [{ content: 'shootable', startZ: -30 }],
        zombies: [12, 14, 16].map((column) => ({ kind: ORDINARY_ZOMBIE, column, startZ: -20 })),
      },
      PANEL_X,
      HIGHEST_SOLDIER_POWER - 1,
    );
    const { zombies, fallenZombies, panels } = simulation.view;
    for (let step = 0; step < 5 / STEP_SECONDS; step++) {
      simulation.step(STEP_SECONDS);
      // From the place where his body is still right of the fight lane and his bullets pass beside the panel.
      if (step === 120) simulation.moveSoldier(PANEL_TAKE_MIN_X);
    }
    expect(zombies.count).toBe(3);
    expect(Math.min(...fallenZombies.ageSeconds)).toBeGreaterThan(100);
    expect(panels.number[0]).toBeGreaterThan(1);
  });
});
