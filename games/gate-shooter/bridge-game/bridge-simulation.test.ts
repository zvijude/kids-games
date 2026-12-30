import { describe, expect, test } from 'vitest';
import { LEFT_LANE, RIGHT_LANE } from '../bridge-scene/bridge-layout';
import { SQUAD_CAPACITY } from '../bridge-scene/bridge-world-view';
import { BridgeSimulation } from './bridge-simulation';
import { createGoodPlayer, type ScriptedPlayer } from './scripted-players';

const STEP_SECONDS = 1 / 60;
/** The top edge of the screen meets the road here. */
const SEEN_FAR_Z = -75;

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

function nearestZombieZ({ view: { zombies } }: BridgeSimulation): number {
  return Math.max(...zombies.z.subarray(0, zombies.count));
}

describe('a stage', () => {
  test('stands still until the first touch, with the horde already in sight', () => {
    const simulation = new BridgeSimulation(1, 1);
    const before = nearestZombieZ(simulation);
    simulation.step(2);
    expect(simulation.phase).toBe('waiting');
    expect(simulation.squadCount).toBe(8);
    expect(nearestZombieZ(simulation)).toBe(before);
    expect(before).toBeGreaterThan(-32);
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

  test.each([1, 3, 10])('%i always has the horde in sight, and panels most of the time', (stageNumber) => {
    for (const seed of [1, 8, 15]) {
      const simulation = startedSimulation(stageNumber, seed);
      let steps = 0;
      let stepsWithPanels = 0;
      let farthestHordeZ = 0;
      playUntil(simulation, createGoodPlayer(seed), () => simulation.phase !== 'running', () => {
        const { panels } = simulation.view;
        steps += 1;
        if (panels.z.some((z, slot) => panels.visible[slot] === 1 && z > SEEN_FAR_Z && z < 0)) stepsWithPanels += 1;
        farthestHordeZ = Math.min(farthestHordeZ, nearestZombieZ(simulation));
      });
      expect(farthestHordeZ).toBeGreaterThan(SEEN_FAR_Z);
      expect(stepsWithPanels / steps).toBeGreaterThan(0.95);
    }
  });
});

describe('the squad', () => {
  test('stands wholly in the lane of its centre at every size and place', () => {
    const simulation = startedSimulation(1, 1);
    const { squad } = simulation.view;
    const expectInOneLane = (x: number): void => {
      simulation.moveSquad(x);
      simulation.step(1);
      const lane = x < 2.7 ? LEFT_LANE : RIGHT_LANE;
      for (const soldierX of squad.x.subarray(0, squad.count)) {
        expect(soldierX).toBeGreaterThan(lane.minX);
        expect(soldierX).toBeLessThan(lane.maxX);
      }
    };
    for (const x of [-9, -3, 2.6, 2.8, 5, 9]) expectInOneLane(x);
    simulation.moveSquad(5);
    simulation.step(5);
    expect(squad.count).toBeGreaterThan(8);
    for (const x of [2.8, 9, 2.6, -9]) expectInOneLane(x);
  });

  test('grows from panels in the right lane only, and up to its cap', () => {
    const fighting = startedSimulation(1, 1);
    const growing = startedSimulation(1, 1);
    fighting.moveSquad(2.6);
    growing.moveSquad(2.8);
    fighting.step(9);
    growing.step(9);
    expect(fighting.squadCount).toBeLessThanOrEqual(8);
    expect(growing.squadCount).toBeGreaterThan(8);

    const good = startedSimulation(1, 1);
    playUntil(good, createGoodPlayer(1), () => good.phase !== 'running', () => {
      expect(good.squadCount).toBeLessThanOrEqual(SQUAD_CAPACITY);
    });
  });

  test('hurts nothing from the right lane, not even what runs at it', () => {
    const simulation = startedSimulation(1, 1);
    simulation.moveSquad(5);
    playUntil(simulation, () => {}, () => simulation.phase === 'lost', () => {
      expect(simulation.view.fallenZombies.ageSeconds.every((age) => age > 1)).toBe(true);
    });
  });
});

describe('a container', () => {
  test('gives its weapon when it breaks: a doubled fire rate, and a helicopter', () => {
    const simulation = startedSimulation(3, 1);
    const [minigun, helicopter] = simulation.view.containers;
    playUntil(simulation, createGoodPlayer(1), () => minigun!.brokenSeconds !== null);
    expect(simulation.view.helicopter.isActive).toBe(false);
    playUntil(simulation, createGoodPlayer(1), () => helicopter!.brokenSeconds !== null);
    expect(simulation.view.helicopter.isActive).toBe(true);
  });

  test('that is not broken holds the zombies behind it, then sinks and lets them go', () => {
    const simulation = startedSimulation(10, 1);
    simulation.moveSquad(1.5);
    const container = simulation.view.containers[0]!;
    const { zombies } = simulation.view;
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
    // Kept alive by hand: only the container matters here, and this squad does not defend itself.
    let hasPassed = false;
    for (let step = 0; step < 40 / STEP_SECONDS && simulation.phase === 'running'; step++) {
      simulation.step(STEP_SECONDS);
      if (container.sinkSeconds === null) expect(countInside()).toBe(0);
      else hasPassed ||= countInside() > 0;
    }
    if (container.sinkSeconds !== null) expect(hasPassed).toBe(true);
    expect(container.brokenSeconds).toBeNull();
  });
});

describe('the end of a stage', () => {
  test('is a win at the moment the last brute dies, and then the horde falls', () => {
    const simulation = startedSimulation(4, 1);
    playUntil(simulation, createGoodPlayer(1), () => simulation.phase !== 'running');
    expect(simulation.phase).toBe('won');
    expect(simulation.lossCause).toBeNull();
    expect(simulation.view.bosses.filter(({ health, maxHealth }) => maxHealth > 1 && health === 0)).toHaveLength(2);
    const { squadCount } = simulation;
    const zombiesAtWin = simulation.view.zombies.count;
    simulation.step(3);
    expect(simulation.squadCount).toBe(squadCount);
    expect(simulation.view.zombies.count).toBeLessThan(zombiesAtWin);
  });

  test('is a loss to the horde when no soldier is left, and the world goes on moving', () => {
    const simulation = startedSimulation(3, 1);
    simulation.moveSquad(5);
    playUntil(simulation, () => {}, () => simulation.phase !== 'running');
    expect(simulation.phase).toBe('lost');
    expect(simulation.lossCause).toBe('horde');
    expect(simulation.squadCount).toBe(0);
    const before = simulation.view.zombies.z.slice();
    simulation.step(4);
    expect(simulation.phase).toBe('lost');
    expect(simulation.view.zombies.z).not.toEqual(before);
  });

  test('is a loss to the boss when a brute arrives, whatever is left of the squad', () => {
    const simulation = startedSimulation(1, 1);
    const boss = simulation.view.bosses[0]!;
    const goodPlayer = createGoodPlayer(1);
    playUntil(
      simulation,
      (current) => {
        // The horde is fought until it is late for the brute, and then the squad stands where it hurts nobody.
        if (boss.z > -6) current.moveSquad(RIGHT_LANE.maxX);
        else goodPlayer(current);
        boss.health = boss.maxHealth;
      },
      () => simulation.phase !== 'running',
    );
    expect(simulation.lossCause).toBe('boss');
    expect(simulation.squadCount).toBe(0);
  });
});
