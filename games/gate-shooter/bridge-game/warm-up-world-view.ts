import { CONTAINER_SIZE, LEFT_LANE, SOLDIER_Z } from '../bridge-scene/bridge-layout';
import type { BridgeWorldView, ContainerCargo } from '../bridge-scene/bridge-world-view';
import { createEmptyBridgeWorldView } from './empty-bridge-world-view';

/** Which container carries each cargo here. A cargo that is missing would freeze the game when it first appears. */
const CONTAINER_BY_CARGO: Record<ContainerCargo, number> = { minigun: 0, helicopter: 1 };

/**
 * A world that holds at once all that can ever appear in a stage. Drawing it builds the programs, the shadow programs
 * and the textures of each thing, which otherwise freeze the frame in which the thing is first seen. Everything stands
 * in the middle of the screen, since what is outside the picture or the light is not drawn and not built. The helicopter
 * only stands on its container: the one that flies is the same.
 */
export function createWarmUpWorldView(): BridgeWorldView {
  const view = createEmptyBridgeWorldView();
  const { soldier, zombies, fallenZombies, bosses, containers, panels, tracers, explosions } = view;
  const middleX = (LEFT_LANE.minX + LEFT_LANE.maxX) / 2;

  soldier.x = middleX;
  soldier.power = 1;
  soldier.secondsSinceShot = 0;
  soldier.secondsSincePowerUp = 0.1;

  zombies.count = 1;
  zombies.x[0] = middleX;
  zombies.z[0] = SOLDIER_Z - 10;
  fallenZombies.x[0] = middleX;
  fallenZombies.z[0] = SOLDIER_Z - 10;
  fallenZombies.ageSeconds[0] = 0.2;

  for (const [index, boss] of bosses.entries()) {
    boss.isPresent = true;
    boss.x = middleX;
    boss.z = SOLDIER_Z - 14 - index * 4;
    boss.health = 100;
    boss.maxHealth = boss.health;
  }
  for (const [cargo, index] of Object.entries(CONTAINER_BY_CARGO) as [ContainerCargo, number][]) {
    const container = containers[index]!;
    container.isPresent = true;
    container.x = middleX;
    container.frontZ = SOLDIER_Z - 12 - index * (CONTAINER_SIZE.length + 1);
    container.remainingHits = 100;
    container.cargo = cargo;
  }

  panels.visible[0] = 1;
  panels.z[0] = SOLDIER_Z - 10;
  tracers.active[0] = 1;
  tracers.x[0] = middleX;
  tracers.z[0] = SOLDIER_Z - 10;
  tracers.power[0] = 1;
  explosions.x[0] = middleX;
  explosions.y[0] = 1;
  explosions.z[0] = SOLDIER_Z - 10;
  explosions.radius[0] = 1;
  explosions.ageSeconds[0] = 0.2;
  return view;
}
