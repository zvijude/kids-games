import { expect, test } from 'vitest';
import { SEEN_FAR_Z } from '../bridge-scene/bridge-camera';
import { LEFT_LANE } from '../bridge-scene/bridge-layout';
import { HIGHEST_SOLDIER_POWER, ORDINARY_ZOMBIE, type BossKind } from '../bridge-scene/bridge-world-view';
import type { BridgeSimulation } from './bridge-simulation';
import { createBridgeStagePlan } from './bridge-stage-plan';
import { STEP_SECONDS } from './game-step';
import { ENDLESS_HITS, startPlannedStage } from './power-up-test-stage';

const STAGES = Array.from({ length: 10 }, (_, index) => index + 1);
/** Right of the fight lane, where his bullets hurt nobody, and left of the panels. */
const HARMLESS_X = LEFT_LANE.maxX + 0.1;
const LONGEST_SECONDS_OF_ZOMBIE = 15;
const LONGEST_SECONDS_OF_BOSS = 30;

function secondsUntil(simulation: BridgeSimulation, isReached: () => boolean, longestSeconds: number): number {
  for (let step = 1; step <= longestSeconds / STEP_SECONDS; step++) {
    simulation.view.soldier.power = HIGHEST_SOLDIER_POWER;
    simulation.step(STEP_SECONDS);
    if (isReached()) return step * STEP_SECONDS;
  }
  return Infinity;
}

test.each(STAGES)('a zombie of stage %i that nothing holds back soon reaches the soldier', (stageNumber) => {
  const { zombieWalkSpeed } = createBridgeStagePlan(stageNumber, 1);
  const zombies = [{ kind: ORDINARY_ZOMBIE, column: 0, startZ: SEEN_FAR_Z }];
  const simulation = startPlannedStage({ zombieWalkSpeed, zombies }, HARMLESS_X, HIGHEST_SOLDIER_POWER);
  const { soldier } = simulation.view;
  const seconds = secondsUntil(simulation, () => soldier.secondsSincePowerLoss === 0, LONGEST_SECONDS_OF_ZOMBIE);
  expect(seconds).toBeLessThanOrEqual(LONGEST_SECONDS_OF_ZOMBIE);
});

test.each<BossKind>(['brute', 'charger', 'thrower'])('a %s that is alone and unhurt soon reaches the soldier', (kind) => {
  for (const x of [LEFT_LANE.minX + 1.6, 0, LEFT_LANE.maxX - 1.6]) {
    const bosses = [{ kind, x, startZ: SEEN_FAR_Z, health: ENDLESS_HITS }];
    const simulation = startPlannedStage({ bosses }, HARMLESS_X, HIGHEST_SOLDIER_POWER);
    const seconds = secondsUntil(simulation, () => simulation.phase === 'lost', LONGEST_SECONDS_OF_BOSS);
    expect(seconds, `from ${x}`).toBeLessThanOrEqual(LONGEST_SECONDS_OF_BOSS);
    expect(simulation.lossCause).toBe('boss');
  }
});
