import { CONTAINER_SIZE, DIVIDER_NEAR_Z, LEFT_LANE, SOLDIER_Z } from '../bridge-scene/bridge-layout';
import type { BossView, ContainerView } from '../bridge-scene/bridge-world-view';
import { CONTAINER_SPEED, ZOMBIE_HALF_WIDTH } from './bridge-stage-plan';
import { isContainerWhole, zBehindContainer } from './container-obstacles';
import { STEP_SECONDS } from './game-step';
import { asideFromBosses } from './zombie-rules';

/** Here it leaves its column, rears for RUNNER_REAR_SECONDS as a warning and then runs at the soldier. */
export const RUNNER_REAR_Z = SOLDIER_Z - 27;
export const RUNNER_SPEED = 9.5;

const RUN_DISTANCE = RUNNER_SPEED * STEP_SECONDS;
/** The places are kept as 32 bit numbers: one that stands just beside a container may be rounded to just inside it. */
const ROUNDING = 1e-3;

export type RunnerObstacles = { bosses: readonly BossView[]; containers: readonly ContainerView[] };
export type RunnerPlace = { x: number; z: number };

/** It stands, and only makes way: for a boss, and for a container that comes from behind it. */
export function placeWhileRearing(obstacles: RunnerObstacles, { x, z }: RunnerPlace): RunnerPlace {
  const isPushed = obstacles.containers.some(
    (container) =>
      isContainerWhole(container) &&
      x < xBesideContainer(container) - ROUNDING &&
      z > container.frontZ - ZOMBIE_HALF_WIDTH &&
      z < container.frontZ + ZOMBIE_HALF_WIDTH,
  );
  // Faster than the container, or one that was rounded to just inside its front would stay there.
  const nextZ = isPushed ? z + 2 * CONTAINER_SPEED * STEP_SECONDS : z;
  return { x: stepAsideFromBosses(obstacles, x, x, nextZ), z: nextZ };
}

/** One step toward `aim`: round the right side of a whole container, and over the fight lane as long as there is water. */
export function placeAfterRunning(obstacles: RunnerObstacles, { x, z }: RunnerPlace, aim: RunnerPlace): RunnerPlace {
  const container = nextContainer(obstacles.containers, x, z);
  let aimX = aim.x;
  let aimZ = aim.z;
  if (container !== undefined) {
    const besideX = xBesideContainer(container);
    aimX = Math.max(aimX, besideX);
    if (x < besideX - ROUNDING) aimZ = Math.max(z, zBehindContainer(container, ZOMBIE_HALF_WIDTH));
  }
  if (z <= DIVIDER_NEAR_Z) aimX = Math.min(aimX, LEFT_LANE.maxX - ZOMBIE_HALF_WIDTH);
  const distanceX = aimX - x;
  const distanceZ = aimZ - z;
  const distance = Math.hypot(distanceX, distanceZ);
  const share = distance <= RUN_DISTANCE ? 1 : RUN_DISTANCE / distance;
  const nextZ = z + distanceZ * share;
  return { x: stepAsideFromBosses(obstacles, x, x + distanceX * share, nextZ), z: nextZ };
}

/** The containers stand at the left rail, so the way round one is always on its right. */
function xBesideContainer(container: ContainerView): number {
  return container.x + CONTAINER_SIZE.width / 2 + ZOMBIE_HALF_WIDTH;
}

/** The nearest whole container that it has not passed yet, whether it is still behind it or already beside it. */
function nextContainer(containers: readonly ContainerView[], x: number, z: number): ContainerView | undefined {
  let nearest: ContainerView | undefined;
  for (const container of containers) {
    if (!isContainerWhole(container)) continue;
    const isBeside = x >= xBesideContainer(container) - ROUNDING;
    if (z >= container.frontZ + (isBeside ? ZOMBIE_HALF_WIDTH : 0)) continue;
    if (nearest === undefined || container.frontZ < nearest.frontZ) nearest = container;
  }
  return nearest;
}

/** No farther in one step than it runs, or it would jump to the side of a boss that it runs into from behind. */
function stepAsideFromBosses({ bosses, containers }: RunnerObstacles, x: number, wantedX: number, z: number): number {
  const freeX = asideFromBosses(bosses, wantedX, z);
  if (freeX === wantedX) return wantedX;
  const container = nextContainer(containers, x, z);
  const isBesideContainer =
    container !== undefined && x >= xBesideContainer(container) - ROUNDING && z > zBehindContainer(container, ZOMBIE_HALF_WIDTH);
  const lowestX = isBesideContainer ? xBesideContainer(container) : LEFT_LANE.minX + ZOMBIE_HALF_WIDTH;
  const highestX = Math.max(x, LEFT_LANE.maxX - ZOMBIE_HALF_WIDTH);
  return Math.min(highestX, Math.max(lowestX, x + Math.min(RUN_DISTANCE, Math.max(-RUN_DISTANCE, freeX - x))));
}
