import { HIGHEST_SOLDIER_POWER, type ContainerCargo, type ContainerView } from '../bridge-scene/bridge-world-view';
import { BridgeSimulation } from './bridge-simulation';
import { CONTAINER_X, type BridgeStagePlan } from './bridge-stage-plan';
import { STEP_SECONDS } from './game-step';

export const ENDLESS_HITS = 1_000_000;

/**
 * For the tests of the power-ups: a stage of its own plan, in which the soldier shoots at a container that breaks only
 * when the test says so. `others.containers` come after that container.
 */
export function startPowerUpStage(
  cargo: ContainerCargo,
  startFrontZ: number,
  others: Partial<BridgeStagePlan> = {},
): { simulation: BridgeSimulation; container: ContainerView } {
  const plan: BridgeStagePlan = {
    zombieWalkSpeed: 2.4,
    zombies: [],
    panelStartZs: [],
    bosses: [],
    ...others,
    containers: [{ cargo, hits: ENDLESS_HITS, startFrontZ }, ...(others.containers ?? [])],
  };
  const simulation = new BridgeSimulation(1, 1, plan);
  simulation.view.soldier.power = HIGHEST_SOLDIER_POWER;
  simulation.moveSoldier(CONTAINER_X);
  simulation.start();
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
