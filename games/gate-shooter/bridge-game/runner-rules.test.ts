import { describe, expect, test } from 'vitest';
import { CONTAINER_SIZE, DIVIDER_NEAR_Z, LEFT_LANE, LEFTMOST_SOLDIER_X, PANEL_X, RIGHTMOST_SOLDIER_X } from '../bridge-scene/bridge-layout';
import { BARRIER_STRENGTH, NOT_REARED, ORDINARY_ZOMBIE, RUNNER_REAR_SECONDS, RUNNER_SPEED, RUNNER_ZOMBIE, type BridgeWorldView } from '../bridge-scene/bridge-world-view';
import { BULLET_DAMAGE_BY_POWER, type BridgeSimulation } from './bridge-simulation';
import { CONTAINER_X, ZOMBIE_COLUMN_COUNT, ZOMBIE_HALF_WIDTH, zombieColumnX, type PlannedZombie } from './bridge-stage-plan';
import { STEP_SECONDS } from './game-step';
import { breakContainer, ENDLESS_HITS, startPlannedStage, startPowerUpStage, stepUntil } from './power-up-test-stage';
import { RUNNER_REAR_Z } from './runner-rules';
import { RUNNER_HEALTH } from './zombie-rules';

function runner(column: number, startZ: number): PlannedZombie {
  return { kind: RUNNER_ZOMBIE, column, startZ };
}

function runnerIndex({ zombies }: BridgeWorldView): number {
  return zombies.kind.subarray(0, zombies.count).indexOf(RUNNER_ZOMBIE);
}

type RunnerSight = { x: number; z: number; secondsSinceReared: number };

/** Where the only runner was after each step, until it is gone. Fails when it is ever where it may not be. */
function followRunner(simulation: BridgeSimulation): RunnerSight[] {
  const { view } = simulation;
  const sights: RunnerSight[] = [];
  stepUntil(simulation, () => {
    const index = runnerIndex(view);
    if (index < 0) return true;
    const x = view.zombies.x[index]!;
    const z = view.zombies.z[index]!;
    sights.push({ x, z, secondsSinceReared: view.zombies.secondsSinceReared[index]! });
    if (z < DIVIDER_NEAR_Z && (x < LEFT_LANE.minX || x > LEFT_LANE.maxX - ZOMBIE_HALF_WIDTH + 0.01)) {
      throw new Error(`Off the fight lane at x = ${x}, z = ${z}`);
    }
    for (const { isPresent, brokenSeconds, sinkSeconds, x: containerX, frontZ } of view.containers) {
      if (!isPresent || brokenSeconds !== null || sinkSeconds !== null) continue;
      const isAcross = Math.abs(x - containerX) < CONTAINER_SIZE.width / 2 + ZOMBIE_HALF_WIDTH - 0.01;
      if (isAcross && z < frontZ && z > frontZ - CONTAINER_SIZE.length - ZOMBIE_HALF_WIDTH + 0.01) {
        throw new Error(`In a container at x = ${x}, z = ${z}`);
      }
    }
    return false;
  });
  return sights;
}

describe('a runner', () => {
  test('walks with its wave, then stands and rears, and then runs', () => {
    const sights = followRunner(startPlannedStage({ zombies: [runner(10, RUNNER_REAR_Z - 4)] }, PANEL_X, 5));
    const walking = sights.filter(({ secondsSinceReared }) => secondsSinceReared === NOT_REARED);
    const rearing = sights.filter(({ secondsSinceReared }) => secondsSinceReared >= 0 && secondsSinceReared < RUNNER_REAR_SECONDS + 0.001);
    const running = sights.slice(walking.length + rearing.length);
    expect(walking.at(-1)!.z - walking[0]!.z).toBeCloseTo((walking.length - 1) * 2.4 * STEP_SECONDS, 3);
    expect(rearing).toHaveLength(Math.round(RUNNER_REAR_SECONDS / STEP_SECONDS));
    for (const { x, z } of rearing) expect({ x, z }).toEqual({ x: rearing[0]!.x, z: rearing[0]!.z });
    expect(rearing[0]!.z).toBeGreaterThanOrEqual(RUNNER_REAR_Z);
    expect(rearing[0]!.z).toBeLessThan(RUNNER_REAR_Z + 0.1);
    for (const [index, { x, z }] of running.entries()) {
      const before = index === 0 ? rearing.at(-1)! : running[index - 1]!;
      expect(Math.hypot(x - before.x, z - before.z)).toBeCloseTo(RUNNER_SPEED * STEP_SECONDS, 3);
    }
  });

  test('leaves its column free while it rears: whoever is behind it walks on', () => {
    const behind = Array.from({ length: 5 }, (_, index) => ({
      kind: ORDINARY_ZOMBIE, column: 10, startZ: RUNNER_REAR_Z - 2 - index * 0.7,
    }));
    const simulation = startPlannedStage({ zombies: [runner(10, RUNNER_REAR_Z - 0.5), ...behind] }, PANEL_X, 5);
    const { view } = simulation;
    const ordinaryZs = (): number[] =>
      [...view.zombies.z.subarray(0, view.zombies.count)].filter((_, index) => view.zombies.kind[index] === ORDINARY_ZOMBIE);
    stepUntil(simulation, () => view.zombies.secondsSinceReared[runnerIndex(view)]! >= 0);
    const before = ordinaryZs();
    simulation.step(RUNNER_REAR_SECONDS);
    for (const [index, z] of ordinaryZs().entries()) expect(z - before[index]!).toBeCloseTo(2.4 * RUNNER_REAR_SECONDS, 3);
  });

  test.each([LEFTMOST_SOLDIER_X, 0, LEFT_LANE.maxX + 0.1, PANEL_X, RIGHTMOST_SOLDIER_X])(
    'reaches a soldier who stands at x = %f from every column, over the fight lane only, and takes one level',
    (soldierX) => {
      for (const column of [0, 8, ZOMBIE_COLUMN_COUNT - 1]) {
        const simulation = startPlannedStage({ zombies: [runner(column, -30)] }, soldierX, 5);
        disarm(simulation);
        const last = followRunner(simulation).at(-1)!;
        expect(Math.hypot(last.x - soldierX, last.z)).toBeLessThan(1.4);
        expect(simulation.soldierPower).toBe(4);
        expect(simulation.phase).toBe('running');
      }
    },
  );

  test('follows the soldier when he moves aside', () => {
    const simulation = startPlannedStage({ zombies: [runner(4, -30)] }, -5, 5);
    disarm(simulation);
    stepUntil(simulation, () => simulation.view.zombies.z[0]! > -12);
    simulation.moveSoldier(RIGHTMOST_SOLDIER_X);
    followRunner(simulation);
    expect(simulation.soldierPower).toBe(4);
  });

  /** The container starts so that it is before the runner, beside it, or comes up from behind while it rears. */
  test.each([-10, -12, -16, -20, -24, RUNNER_REAR_Z - 0.9, RUNNER_REAR_Z - 1.1])(
    'goes round a whole container whose front starts at z = %f, and never through it',
    (startFrontZ) => {
      for (const column of [1, 4, 6, 7]) {
        for (const soldierX of [LEFTMOST_SOLDIER_X, CONTAINER_X, PANEL_X]) {
          const isBefore = startFrontZ > RUNNER_REAR_Z;
          const backZ = startFrontZ - CONTAINER_SIZE.length;
          const startZ = isBefore ? Math.min(RUNNER_REAR_Z - 1, backZ - 1) : RUNNER_REAR_Z - 0.6;
          const simulation = startPlannedStage(
            { zombies: [runner(column, startZ)], containers: [{ cargo: 'minigun', hits: ENDLESS_HITS, startFrontZ }] },
            soldierX,
            5,
          );
          disarm(simulation);
          followRunner(simulation);
          expect(simulation.soldierPower).toBe(4);
        }
      }
    },
  );

  test('goes round two containers, one after the other', () => {
    const containers = [-12, -24].map((startFrontZ, index) => ({
      cargo: index === 0 ? ('minigun' as const) : ('bomb' as const), hits: ENDLESS_HITS, startFrontZ,
    }));
    const simulation = startPlannedStage({ zombies: [runner(3, -40)], containers }, CONTAINER_X, 5);
    disarm(simulation);
    followRunner(simulation);
    expect(simulation.soldierPower).toBe(4);
  });

  test('steps aside from a boss, without a jump', () => {
    const simulation = startPlannedStage(
      { zombies: [runner(10, -30)], bosses: [{ kind: 'brute', x: 0, startZ: -15, health: ENDLESS_HITS }] },
      0,
      10,
    );
    disarm(simulation);
    const { bosses } = simulation.view;
    let nearest = Infinity;
    let previousX: number | null = null;
    stepUntil(simulation, () => {
      const index = runnerIndex(simulation.view);
      if (index < 0) return true;
      const x = simulation.view.zombies.x[index]!;
      const z = simulation.view.zombies.z[index]!;
      if (previousX !== null) expect(Math.abs(x - previousX)).toBeLessThan(RUNNER_SPEED * STEP_SECONDS + 0.001);
      previousX = x;
      if (Math.abs(z - bosses[0]!.z) < 0.2) nearest = Math.min(nearest, Math.abs(x - bosses[0]!.x));
      return false;
    });
    expect(nearest).toBeGreaterThan(0.9);
    expect(simulation.soldierPower).toBe(9);
  });

  test.each([-38, RUNNER_REAR_Z, -20, -9, -5])('is hit by the bullets where it is at z = %f', (hitZ) => {
    const column = 10;
    const simulation = startPlannedStage({ zombies: [runner(column, -50)] }, PANEL_X, 1);
    const { zombies, fallenZombies } = simulation.view;
    stepUntil(simulation, () => zombies.z[0]! >= hitZ);
    const needed = Math.ceil(RUNNER_HEALTH / BULLET_DAMAGE_BY_POWER[1]!);
    simulation.moveSoldier(zombies.x[0]!);
    let shots = 0;
    stepUntil(simulation, () => {
      if (simulation.view.soldier.secondsSinceShot === 0) shots += 1;
      return zombies.count === 0;
    });
    expect(simulation.soldierPower).toBe(1);
    expect(fallenZombies.kind[0]).toBe(RUNNER_ZOMBIE);
    expect(fallenZombies.z[0]! - hitZ).toBeLessThan(9);
    expect(shots).toBeGreaterThanOrEqual(needed);
  });

  test('is hit in its turn: after the zombie and the boss before it, and before those behind it', () => {
    const x = zombieColumnX(10);
    const simulation = startPlannedStage(
      {
        zombies: [
          { kind: ORDINARY_ZOMBIE, column: 10, startZ: RUNNER_REAR_Z + 3 },
          runner(10, RUNNER_REAR_Z),
          { kind: ORDINARY_ZOMBIE, column: 10, startZ: RUNNER_REAR_Z - 2 },
        ],
      },
      x,
      1,
    );
    const { zombies, fallenZombies } = simulation.view;
    stepUntil(simulation, () => zombies.count === 0);
    expect([...fallenZombies.kind.subarray(0, 3)]).toEqual([ORDINARY_ZOMBIE, RUNNER_ZOMBIE, ORDINARY_ZOMBIE]);

    const behindBoss = startPlannedStage(
      { zombies: [runner(10, RUNNER_REAR_Z)], bosses: [{ kind: 'brute', x, startZ: RUNNER_REAR_Z + 3, health: ENDLESS_HITS }] },
      x,
      10,
    );
    behindBoss.step(RUNNER_REAR_SECONDS + 0.1);
    expect(behindBoss.view.zombies.count).toBe(1);
    expect(behindBoss.view.bosses[0]!.health).toBeLessThan(ENDLESS_HITS);
  });

  test('stands through a freeze, rearing or running, and goes on after it', () => {
    for (const secondsSinceReared of [0.2, 1]) {
      const { simulation, container } = startPowerUpStage('freeze', -15, { zombies: [runner(12, RUNNER_REAR_Z - 2)] });
      const { zombies, freeze } = simulation.view;
      stepUntil(simulation, () => zombies.secondsSinceReared[0]! >= secondsSinceReared);
      breakContainer(simulation, container);
      simulation.moveSoldier(PANEL_X);
      const before = [zombies.x[0], zombies.z[0], zombies.secondsSinceReared[0]];
      simulation.step(1);
      expect([zombies.x[0], zombies.z[0], zombies.secondsSinceReared[0]]).toEqual(before);
      stepUntil(simulation, () => freeze.secondsLeft === 0);
      stepUntil(simulation, () => zombies.count === 0);
      expect(simulation.soldierPower).toBe(9);
    }
  });

  test('is stopped by a barrier instead of him', () => {
    const { simulation, container } = startPowerUpStage('barrier', -12, { zombies: [runner(12, -35)] });
    breakContainer(simulation, container);
    simulation.moveSoldier(PANEL_X);
    followRunner(simulation);
    expect(simulation.soldierPower).toBe(10);
    expect(simulation.view.barrier.strength).toBe(BARRIER_STRENGTH - 1);
  });

  test('runs past after a loss, round a container too, and falls after a win', () => {
    const lost = startPlannedStage(
      {
        zombies: [runner(12, -25), runner(3, -36)],
        containers: [{ cargo: 'minigun', hits: ENDLESS_HITS, startFrontZ: -15 }],
      },
      PANEL_X,
      1,
    );
    stepUntil(lost, () => lost.phase === 'lost');
    expect(lost.lossCause).toBe('horde');
    expect(followRunner(lost).at(-1)!.z).toBeGreaterThan(13);

    const won = startPlannedStage(
      { zombies: [runner(2, -30)], bosses: [{ kind: 'brute', x: 2, startZ: -15, health: 1 }] },
      2,
      10,
    );
    stepUntil(won, () => won.phase === 'won');
    won.step(0.2);
    expect(won.view.zombies.count).toBe(0);
  });
});

/** He never shoots: for what is about the way of the runner alone. */
function disarm(simulation: BridgeSimulation): void {
  Object.defineProperty(simulation.view.soldier, 'secondsSinceShot', { get: () => -1, set: () => {} });
}
