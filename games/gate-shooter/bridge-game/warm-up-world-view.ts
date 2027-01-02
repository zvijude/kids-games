import { CONTAINER_SIZE, LEFT_LANE, SOLDIER_Z } from '../bridge-scene/bridge-layout';
import {
  ARMOURED_ZOMBIE,
  CIRCLE_MARK,
  CIRCLE_MARK_SECONDS,
  DUST_BURST,
  FIRE_BURST,
  LEFT_PANEL,
  ORDINARY_ZOMBIE,
  PLUS_PANEL,
  RED_PANEL,
  RIGHT_PANEL,
  RUNNER_REAR_SECONDS,
  RUNNER_ZOMBIE,
  SHOOTABLE_PANEL,
  SPARK_BURST,
  STRIPE_MARK,
  WHOLE_PANEL,
  type BossAct,
  type BossKind,
  type BridgeWorldView,
  type ContainerCargo,
  type PanelKind,
  type PanelSide,
} from '../bridge-scene/bridge-world-view';
import { createEmptyBridgeWorldView } from './empty-bridge-world-view';

/** Which container carries each cargo here. A cargo that is missing would freeze the game when it first appears. */
const CONTAINER_BY_CARGO: Record<ContainerCargo, number> = {
  minigun: 0,
  helicopter: 1,
  freeze: 2,
  bomb: 3,
  barrier: 4,
};
/** Which boss is of each kind here, for the same reason. */
const BOSS_BY_KIND: Record<BossKind, number> = { brute: 0, charger: 1, thrower: 2 };

/** Every face that a panel can show. */
const PANELS: readonly { kind: PanelKind; side: PanelSide; number: number }[] = [
  { kind: PLUS_PANEL, side: WHOLE_PANEL, number: 1 },
  { kind: PLUS_PANEL, side: LEFT_PANEL, number: 1 },
  { kind: RED_PANEL, side: RIGHT_PANEL, number: -1 },
  ...[1, 2, 3, 4].map((number) => ({ kind: SHOOTABLE_PANEL, side: WHOLE_PANEL, number })),
];

/** What each does here: the acts in which it shows all its parts, the stars of the charger and the rock of the thrower. */
const ACT_BY_KIND: Record<BossKind, BossAct> = { brute: 'walking', charger: 'stunned', thrower: 'standing' };

/**
 * A world that holds at once all that can ever appear in a stage. Drawing it builds the programs, the shadow programs
 * and the textures of each thing, which otherwise freeze the frame in which the thing is first seen. Everything stands
 * in the middle of the screen, since what is outside the picture or the light is not drawn and not built. The helicopter
 * only stands on its container: the one that flies is the same.
 */
export function createWarmUpWorldView(): BridgeWorldView {
  const view = createEmptyBridgeWorldView();
  const { soldier, zombies, fallenZombies, fallenArmour, bosses, attackMarks, containers, panels, tracers, explosions } = view;
  const middleX = (LEFT_LANE.minX + LEFT_LANE.maxX) / 2;

  soldier.x = middleX;
  soldier.power = 1;
  soldier.secondsSinceShot = 0;
  soldier.secondsSincePowerUp = 0.1;

  zombies.count = 3;
  for (const [index, kind] of [ORDINARY_ZOMBIE, ARMOURED_ZOMBIE, RUNNER_ZOMBIE].entries()) {
    zombies.x[index] = middleX;
    zombies.z[index] = SOLDIER_Z - 10 - index;
    zombies.kind[index] = kind;
    zombies.armourLeft[index] = kind === ARMOURED_ZOMBIE ? 1 : 0;
  }
  // Out of its rearing, with the dust behind it.
  zombies.secondsSinceReared[2] = RUNNER_REAR_SECONDS + 0.3;
  for (const [slot, kind] of [ORDINARY_ZOMBIE, RUNNER_ZOMBIE].entries()) {
    fallenZombies.x[slot] = middleX;
    fallenZombies.z[slot] = SOLDIER_Z - 10;
    fallenZombies.ageSeconds[slot] = 0.2;
    fallenZombies.kind[slot] = kind;
  }
  fallenArmour.x[0] = middleX;
  fallenArmour.z[0] = SOLDIER_Z - 10;
  fallenArmour.ageSeconds[0] = 0.2;

  for (const [kind, index] of Object.entries(BOSS_BY_KIND) as [BossKind, number][]) {
    const boss = bosses[index]!;
    boss.isPresent = true;
    boss.kind = kind;
    boss.x = middleX;
    boss.z = SOLDIER_Z - 14 - index * 4;
    boss.health = 100;
    boss.maxHealth = boss.health;
    boss.act = ACT_BY_KIND[kind];
  }
  for (const [slot, shape] of [STRIPE_MARK, CIRCLE_MARK].entries()) {
    attackMarks.shape[slot] = shape;
    attackMarks.x[slot] = middleX;
    attackMarks.z[slot] = SOLDIER_Z - 10;
    attackMarks.halfWidth[slot] = 1;
    attackMarks.halfLength[slot] = 1;
    // Half of the flight of a rock: high over the road, with nothing before it.
    attackMarks.secondsSinceMarked[slot] = CIRCLE_MARK_SECONDS / 2;
    attackMarks.rockFromX[slot] = middleX;
    attackMarks.rockFromZ[slot] = SOLDIER_Z - 20;
  }
  for (const [cargo, index] of Object.entries(CONTAINER_BY_CARGO) as [ContainerCargo, number][]) {
    const container = containers[index]!;
    container.isPresent = true;
    container.x = middleX;
    // One into the other: end to end five of them are longer than the road that is seen.
    container.frontZ = SOLDIER_Z - 12 - index * (CONTAINER_SIZE.length - 3);
    container.remainingHits = 100;
    container.cargo = cargo;
  }

  for (const [slot, { kind, side, number }] of PANELS.entries()) {
    panels.visible[slot] = 1;
    panels.z[slot] = SOLDIER_Z - 10 - slot;
    panels.kind[slot] = kind;
    panels.side[slot] = side;
    panels.number[slot] = number;
    panels.fillShare[slot] = kind === SHOOTABLE_PANEL ? 0.5 : 0;
  }
  tracers.active[0] = 1;
  tracers.x[0] = middleX;
  tracers.z[0] = SOLDIER_Z - 10;
  tracers.power[0] = 1;
  for (const [slot, look] of [FIRE_BURST, DUST_BURST, SPARK_BURST].entries()) {
    explosions.x[slot] = middleX;
    explosions.y[slot] = 1;
    explosions.z[slot] = SOLDIER_Z - 10;
    explosions.radius[slot] = 1;
    explosions.ageSeconds[slot] = 0.2;
    explosions.look[slot] = look;
  }
  // The whole road is ice, and everyone on it is frozen.
  view.freeze.secondsLeft = 1;
  view.bombWave.isActive = true;
  view.bombWave.x = middleX;
  view.bombWave.frontZ = SOLDIER_Z - 10;
  view.bombWave.secondsSinceBlast = 0.1;
  // Two plates stand, and two that the last hit took fly off.
  view.barrier.strength = 2;
  view.barrier.levelsInLastHit = 2;
  view.barrier.secondsSinceHit = 0.1;
  return view;
}
