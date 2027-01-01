import { CONTAINER_SIZE } from '../bridge-scene/bridge-layout';
import type { ContainerView } from '../bridge-scene/bridge-world-view';

/** It stands on the road and nothing goes through it: not broken and not sinking. */
export function isContainerWhole(container: ContainerView): boolean {
  return container.isPresent && container.brokenSeconds === null && container.sinkSeconds === null;
}

/** How far something of this half width may come at x: no farther than the back of a whole container before it. */
export function farthestZBehindContainers(
  containers: readonly ContainerView[],
  x: number,
  z: number,
  halfWidth: number,
): number {
  let allowedZ = Infinity;
  for (const container of containers) {
    if (!isContainerWhole(container)) continue;
    const isBehind = z < container.frontZ && Math.abs(x - container.x) < CONTAINER_SIZE.width / 2 + halfWidth;
    if (isBehind) allowedZ = Math.min(allowedZ, zBehindContainer(container, halfWidth));
  }
  return allowedZ;
}

/** Where something of this half width touches the back of the container. */
export function zBehindContainer(container: ContainerView, halfWidth: number): number {
  return container.frontZ - CONTAINER_SIZE.length - halfWidth;
}
