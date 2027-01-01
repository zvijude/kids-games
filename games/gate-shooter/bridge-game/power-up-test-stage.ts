import { HIGHEST_SOLDIER_POWER, type ContainerCargo, type ContainerView } from '../bridge-scene/bridge-world-view';
import { BridgeSimulation } from './bridge-simulation';
import { CONTAINER_X, type BridgeStagePlan } from './bridge-stage-plan';
import { STEP_SECONDS } from './game-step';

export const ENDLESS_HITS = 1_000_000;

/** For the tests of one rule: a stage that holds only what the test plans, with the soldier standing at x. */
export function startPlannedStage(planned: Partial<BridgeStagePlan>, x: number, power: number): BridgeSimulation {
  const plan: BridgeStagePlan = { zombieWalkSpeed: 2.4, zombies: [], panelRows: [], bosses: [], containers: [], ...planned };
  const simulation = new BridgeSimulation(1, 1, plan);
  simulation.view.soldier.power = power;
  simulation.moveSoldier(x);
  simulation.start();
  return simulation;
}

/**
 * A planned stage in which the soldier shoots at a container that breaks only when the test says so. `others.containers`
 * come after that container.
 */
export function startPowerUpStage(
  cargo: ContainerCargo,
  startFrontZ: number,
  others: Partial<BridgeStagePlan> = {},
): { simulation: BridgeSimulation; container: ContainerView } {
  const containers = [{ cargo, hits: ENDLESS_HITS, startFrontZ }, ...(others.containers ?? [])];
  const simulation = startPlannedStage({ ...others, containers }, CONTAINER_X, HIGHEST_SOLDIER_POWER);
  return { simulation, container: simulation.view.containers[0]! };
}

/** Steps until the condition holds, and fails when it does not within the longest stage. */
export function stepUntil(simulation: BridgeSimulation, isReached: () => boolean): void {
  for (let step = 0; !isReached(); step++) {
    if (step > 120 / STEP_SECONDS) throw new Error('Never reached');
    simulation.step(STEP_SECONDS);
  }
}

/** The next bullet that meets the container breaks it. Returns right after the step in which it broke. */
export function breakContainer(simulation: BridgeSimulation, container: ContainerView): void {
  container.remainingHits = 1;
  stepUntil(simulation, () => container.brokenSeconds !== null);
}
