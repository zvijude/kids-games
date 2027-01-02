import { describe, expect, test } from 'vitest';
import { HIDDEN_FAR_Z, PANEL_X } from '../bridge-scene/bridge-layout';
import { ORDINARY_ZOMBIE, CIRCLE_MARK, FREEZE_SECONDS, HIGHEST_SOLDIER_POWER, NO_MARK, type BossView, type BridgeWorldView } from '../bridge-scene/bridge-world-view';
import type { BridgeSimulation } from './bridge-simulation';
import {
  BOSS_WALK_SPEED,
  CONTAINER_SPEED,
  PANEL_SPEED,
  zombieColumnX,
  type PlannedBoss,
  type PlannedZombie,
} from './bridge-stage-plan';
import { STEP_SECONDS } from './game-step';
import { breakContainer, ENDLESS_HITS, startPowerUpStage, stepUntil } from './power-up-test-stage';

const FREEZE_STEPS = Math.round(FREEZE_SECONDS / STEP_SECONDS);

/** All that a freeze stops. The zombies go by their own number, since those that fall leave the others in other slots. */
function frozenThings(view: BridgeWorldView): { zombies: Map<number, string>; others: string } {
  const { zombies, bosses, attackMarks, containers } = view;
  const zombiePlaces = new Map<number, string>();
  for (let index = 0; index < zombies.count; index++) {
    zombiePlaces.set(zombies.variety[index]!, `${zombies.x[index]} ${zombies.z[index]} ${zombies.stride[index]}`);
  }
  const others = JSON.stringify({
    bosses: bosses.map(({ isPresent, act, actSeconds, walkSeconds, x, z }) => ({ isPresent, act, actSeconds, walkSeconds, x, z })),
    marks: [...attackMarks.shape.keys()].map((slot) => [
      attackMarks.shape[slot],
      attackMarks.shape[slot] === NO_MARK ? 0 : attackMarks.secondsSinceMarked[slot],
    ]),
    containers: containers.map(({ frontZ }) => frontZ),
  });
  return { zombies: zombiePlaces, others };
}

/** Steps through the whole freeze, and fails as soon as one of the enemies moves. */
function expectAllStandsThroughFreeze(simulation: BridgeSimulation, afterEachStep: () => void = () => {}): void {
  const { view } = simulation;
  const before = frozenThings(view);
  expect(view.freeze.secondsLeft).toBe(FREEZE_SECONDS);
  for (let step = 0; step < FREEZE_STEPS; step++) {
    expect(view.freeze.secondsLeft).toBeGreaterThan(0);
    simulation.step(STEP_SECONDS);
    const now = frozenThings(view);
    if (now.others !== before.others) throw new Error(`Step ${step} of the freeze: ${before.others} became ${now.others}`);
    for (const [variety, place] of now.zombies) {
      if (before.zombies.get(variety) !== place) throw new Error(`Step ${step} of the freeze: a zombie moved or entered`);
    }
    afterEachStep();
  }
  expect(view.freeze.secondsLeft).toBe(0);
}

function rows(count: number, firstZ: number, spacing: number, columns: readonly number[]): PlannedZombie[] {
  return Array.from({ length: count }, (_, row) => columns.map((column) => ({ kind: ORDINARY_ZOMBIE, column, startZ: firstZ - row * spacing }))).flat();
}

describe('a freeze', () => {
  test('stops the whole horde, lets the gates and the bullets go on, and ends by itself', () => {
    const { simulation, container } = startPowerUpStage('freeze', -20, {
      zombies: rows(20, -12, 3, [7, 9, 11, 13, 15]),
      panelRows: [{ content: 'plus', startZ: -20 }, { content: 'plus', startZ: -40 }],
      containers: [{ cargo: 'minigun', hits: ENDLESS_HITS, startFrontZ: -45 }],
    });
    const { panels, zombies, soldier, tracers } = simulation.view;
    // Some of them run at him already.
    stepUntil(simulation, () => zombies.z.subarray(0, zombies.count).some((z) => z > -5));
    breakContainer(simulation, container);
    const countBefore = zombies.count;
    const panelZ = panels.z[1]!;
    let shots = 0;
    // He stands in the middle of the horde, and his bullets go through it.
    simulation.moveSoldier(1.5);
    expectAllStandsThroughFreeze(simulation, () => {
      if (soldier.secondsSinceShot === 0) shots += 1;
    });
    expect(soldier.power).toBe(HIGHEST_SOLDIER_POWER);
    expect(shots).toBe(FREEZE_SECONDS * 15);
    expect(tracers.active).toContain(1);
    expect(zombies.count).toBeLessThan(countBefore);
    expect(panels.z[1]! - panelZ).toBeCloseTo(FREEZE_SECONDS * PANEL_SPEED, 2);

    const before = frozenThings(simulation.view);
    simulation.step(STEP_SECONDS);
    const after = frozenThings(simulation.view);
    expect(after.others).not.toBe(before.others);
    for (const [variety, place] of after.zombies) expect(before.zombies.get(variety)).not.toBe(place);
  });

  test('gives him the gates that come meanwhile', () => {
    const { simulation, container } = startPowerUpStage('freeze', -15, { panelRows: [{ content: 'plus', startZ: -18 }] });
    breakContainer(simulation, container);
    simulation.view.soldier.power = 4;
    simulation.moveSoldier(PANEL_X);
    expectAllStandsThroughFreeze(simulation);
    expect(simulation.soldierPower).toBe(5);
  });

  const BOSS_MOMENTS: [string, PlannedBoss, (view: BridgeWorldView, boss: BossView) => boolean][] = [
    ['a brute on its way', boss('brute', -30), (_, { z }) => z > -26],
    ['a brute that turns at him', boss('brute', -12), (_, { z }) => z > -6],
    ['a charger that aims', boss('charger', -34), (_, { act, actSeconds }) => act === 'aiming' && actSeconds > 0.5],
    ['a charger in the middle of a charge', boss('charger', -34), (_, { act, z }) => act === 'charging' && z > -22],
    ['a stunned charger', boss('charger', -34), (_, { act }) => act === 'stunned'],
    ['a thrower with rocks in the air', boss('thrower', -37), ({ attackMarks }) =>
      attackMarks.shape.some((shape, slot) => shape === CIRCLE_MARK && attackMarks.secondsSinceMarked[slot]! > 0.7)],
  ];

  function boss(kind: PlannedBoss['kind'], startZ: number): PlannedBoss {
    return { kind, x: 1, startZ, health: ENDLESS_HITS };
  }

  test.each(BOSS_MOMENTS)('stops %s, and then lets it go on', (_, planned, isMoment) => {
    const { simulation, container } = startPowerUpStage('freeze', -24, { bosses: [planned] });
    const { view } = simulation;
    const frozen = view.bosses[0]!;
    stepUntil(simulation, () => isMoment(view, frozen));
    breakContainer(simulation, container);
    expect(isMoment(view, frozen)).toBe(true);
    const { act, actSeconds } = frozen;
    // Right before it, where a charge, a rock or the boss itself would hit him.
    simulation.moveSoldier(frozen.x);
    expectAllStandsThroughFreeze(simulation);
    expect(simulation.phase).toBe('running');
    expect(simulation.soldierPower).toBe(HIGHEST_SOLDIER_POWER);
    expect(frozen.secondsSinceHit).toBeLessThan(0.1);
    simulation.step(STEP_SECONDS);
    expect(frozen.act).toBe(act);
    expect(frozen.actSeconds).toBeCloseTo(actSeconds + STEP_SECONDS, 6);
  });

  test('lets a charge that it stopped hit when it is over', () => {
    const { simulation, container } = startPowerUpStage('freeze', -24, { bosses: [boss('charger', -34)] });
    const charger = simulation.view.bosses[0]!;
    stepUntil(simulation, () => charger.act === 'charging' && charger.z > -22);
    breakContainer(simulation, container);
    simulation.moveSoldier(charger.x);
    expectAllStandsThroughFreeze(simulation);
    stepUntil(simulation, () => charger.act === 'stunned');
    expect(simulation.soldierPower).toBe(HIGHEST_SOLDIER_POWER - 3);
  });

  test('lets a boss that dies in it fall', () => {
    const { simulation, container } = startPowerUpStage('freeze', -24, {
      bosses: [boss('brute', -20), { ...boss('brute', -40), x: -2 }],
    });
    const dying = simulation.view.bosses[0]!;
    breakContainer(simulation, container);
    dying.health = 1;
    simulation.moveSoldier(dying.x);
    stepUntil(simulation, () => dying.fallSeconds !== null);
    stepUntil(simulation, () => !dying.isPresent);
    expect(simulation.view.freeze.secondsLeft).toBeGreaterThan(1);
  });

  test('keeps a container from going into the zombies before it, so that none is thrown back', () => {
    const { simulation, container } = startPowerUpStage('freeze', -30, {
      // They fill the road between the two containers.
      zombies: rows(9, -39.3, 0.62, [0, 1, 2, 3, 4, 5, 6]),
      containers: [{ cargo: 'minigun', hits: ENDLESS_HITS, startFrontZ: -45 }],
    });
    const { zombies } = simulation.view;
    breakContainer(simulation, container);
    simulation.moveSoldier(PANEL_X);
    const nearestPlaces = new Map<number, number>();
    for (let step = 0; step < FREEZE_STEPS + 60; step++) {
      for (let index = 0; index < zombies.count; index++) {
        const variety = zombies.variety[index]!;
        const z = zombies.z[index]!;
        if (z < (nearestPlaces.get(variety) ?? -Infinity)) throw new Error(`Step ${step}: a zombie was thrown back to ${z}`);
        nearestPlaces.set(variety, z);
      }
      simulation.step(STEP_SECONDS);
    }
    expect(nearestPlaces.size).toBe(63);
  });

  test('puts off whoever was due during it, each by the same time', () => {
    const zombies = Array.from({ length: 24 }, (_, index) => ({ kind: ORDINARY_ZOMBIE, column: 9 + (index % 8), startZ: HIDDEN_FAR_Z - 0.5 - index * 0.5 }));
    const { simulation, container } = startPowerUpStage('freeze', -15, {
      zombies,
      bosses: [boss('brute', HIDDEN_FAR_Z - 3)],
      containers: [{ cargo: 'minigun', hits: ENDLESS_HITS, startFrontZ: HIDDEN_FAR_Z - 2 }],
    });
    const { view } = simulation;
    breakContainer(simulation, container);
    simulation.moveSoldier(PANEL_X);
    expectAllStandsThroughFreeze(simulation);
    let mostInOneStep = 0;
    let countBefore = view.zombies.count;
    // Without the freeze about twenty of them would be on the road by now.
    expect(countBefore).toBeLessThan(5);
    stepUntil(simulation, () => {
      mostInOneStep = Math.max(mostInOneStep, view.zombies.count - countBefore);
      countBefore = view.zombies.count;
      return countBefore === zombies.length;
    });
    expect(mostInOneStep).toBe(1);
    const places = [...view.zombies.z.subarray(0, zombies.length)].sort((first, second) => second - first);
    for (const [index, z] of places.entries()) {
      if (index > 0) expect(places[index - 1]! - z, `zombie ${index}`).toBeCloseTo(0.5, 1);
    }
    // The boss and the container are as far behind the first zombie as the plan put them, each by its own speed.
    const walkedSeconds = (places[0]! - zombies[0]!.startZ) / 2.4;
    expect(Math.abs(view.bosses[0]!.z - (HIDDEN_FAR_Z - 3 + walkedSeconds * BOSS_WALK_SPEED))).toBeLessThan(0.1);
    expect(Math.abs(view.containers[1]!.frontZ - (HIDDEN_FAR_Z - 2 + walkedSeconds * CONTAINER_SPEED))).toBeLessThan(0.1);
  });

  test('goes on after the last boss, and is over when the stage is won in it', () => {
    const { simulation, container } = startPowerUpStage('freeze', -24, {
      // Beside the boss, so that the bullets for it do not meet them.
      zombies: rows(5, -28, 1, [16]),
      bosses: [boss('brute', -20)],
    });
    const { zombies, freeze, bosses } = simulation.view;
    breakContainer(simulation, container);
    bosses[0]!.health = 1;
    simulation.moveSoldier(bosses[0]!.x);
    stepUntil(simulation, () => simulation.isClearingRoad);
    const placesBefore = [...zombies.z.subarray(0, zombies.count)];
    simulation.step(0.5);
    expect([...zombies.z.subarray(0, zombies.count)]).toEqual(placesBefore);
    expect(simulation.phase).toBe('running');
    expect(freeze.secondsLeft).toBeGreaterThan(1);
    simulation.moveSoldier(zombieColumnX(16));
    stepUntil(simulation, () => simulation.phase !== 'running');
    expect(simulation.phase).toBe('won');
    expect(freeze.secondsLeft).toBe(0);
  });
});
