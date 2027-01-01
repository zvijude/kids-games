import { CONTAINER_SIZE, DIVIDER_NEAR_Z, LEFT_LANE, SOLDIER_Z } from '../bridge-scene/bridge-layout';
import type { BossAct, BossView, BridgeWorldView } from '../bridge-scene/bridge-world-view';
import { BOSS_WALK_SPEED, CONTAINER_X } from './bridge-stage-plan';
import type { LossCause } from './bridge-simulation';
import { farthestZBehindContainers, isContainerWhole, zBehindContainer } from './container-obstacles';
import { nearestFreeX } from './free-place';
import { STEP_SECONDS } from './game-step';

/** What the rules of the bosses read and change outside the bosses themselves. */
export type BossSurroundings = {
  readonly view: BridgeWorldView;
  readonly random: () => number;
  /** False before the first touch and after the end: then a boss only walks straight on, and nothing hits. */
  isRunning(): boolean;
  /** Where the soldier will be in this time if he goes on as in the last half second, inside where he can stand. */
  expectedSoldierX(afterSeconds: number): number;
  losePower(levels: number, cause: LossCause): void;
  /** Shows a burst of dust, and hurts nobody. */
  raiseDust(x: number, z: number): void;
  /** Every zombie that touches the road from `farZ` to `nearZ` no farther aside of x than `halfWidth`. */
  knockDownZombies(x: number, halfWidth: number, farZ: number, nearZ: number): void;
};

/** From the middle of its body to its side, and to its front and back. */
export const BOSS_HALF_WIDTH = 1.35;
export const LEFTMOST_BOSS_X = LEFT_LANE.minX + BOSS_HALF_WIDTH;
export const RIGHTMOST_BOSS_X = LEFT_LANE.maxX - BOSS_HALF_WIDTH;
/** Right of this the containers go past a boss without touching it. */
export const LEFTMOST_BOSS_X_BESIDE_CONTAINERS = CONTAINER_X + CONTAINER_SIZE.width / 2 + BOSS_HALF_WIDTH + 0.15;
/** Two living bosses that are nearer than this in both directions touch each other. */
export const BOSS_SPACING = BOSS_HALF_WIDTH * 2;
/** So that a boss that stopped where it touches another one counts as beside it, whatever its numbers were rounded to. */
const ROUNDING = 1e-6;

const BOSS_REACH_Z = SOLDIER_Z - 1.6;
/** Enough to come before the soldier from any side of the bridge between the end of the divider and his line. */
const BOSS_TURN_SPEED = 4.5;

export function isBossAlive(boss: BossView): boolean {
  return boss.isPresent && boss.fallSeconds === null;
}

export function startAct(boss: BossView, act: BossAct): void {
  boss.act = act;
  boss.actSeconds = 0;
}

/** A boss of every kind ends its way like this: straight down the road, then at the soldier, and the stage is lost. */
export function walkToSoldier(surroundings: BossSurroundings, boss: BossView): void {
  const { view } = surroundings;
  walkAhead(view, boss);
  if (boss.z < DIVIDER_NEAR_Z || !surroundings.isRunning()) return;
  moveAside(view.bosses, boss, view.soldier.x, BOSS_TURN_SPEED * STEP_SECONDS);
  if (boss.z >= BOSS_REACH_Z) surroundings.losePower(view.soldier.power, 'boss');
}

/** One step straight down the road, behind the containers and round another boss that is in the way. */
export function walkAhead(view: BridgeWorldView, boss: BossView): void {
  const { bosses, containers } = view;
  keepClearOfContainers(view, boss);
  const wantedZ = Math.min(
    boss.z + BOSS_WALK_SPEED * STEP_SECONDS,
    farthestZBehindContainers(containers, boss.x, boss.z, BOSS_HALF_WIDTH),
  );
  const bossAhead = nearestBossAhead(bosses, boss);
  if (bossAhead === undefined) {
    boss.z = wantedZ;
    return;
  }
  const limitZ = Math.max(boss.z, bossAhead.z - BOSS_SPACING);
  boss.z = Math.min(wantedZ, limitZ);
  if (wantedZ <= limitZ || boss.z >= DIVIDER_NEAR_Z) return;
  const leftmostX = hasContainerBesideOrBehind(view, boss) ? LEFTMOST_BOSS_X_BESIDE_CONTAINERS : LEFTMOST_BOSS_X;
  const freeX = nearestFreeX(boss.x, leftmostX, RIGHTMOST_BOSS_X, [
    { x: bossAhead.x, halfWidth: BOSS_SPACING },
  ]);
  if (freeX !== null) moveAside(bosses, boss, freeX, BOSS_TURN_SPEED * STEP_SECONDS);
}

/**
 * The containers go through whatever stands in their columns, so a boss that stops on the road leaves those columns
 * while a container is beside or behind it. A brute never stops and is faster than they are.
 */
export function keepClearOfContainers(view: BridgeWorldView, boss: BossView): void {
  if (!hasContainerBesideOrBehind(view, boss) || boss.x >= LEFTMOST_BOSS_X_BESIDE_CONTAINERS) return;
  moveAside(view.bosses, boss, LEFTMOST_BOSS_X_BESIDE_CONTAINERS, BOSS_TURN_SPEED * STEP_SECONDS);
}

/** Of a boss that has to care: no container comes as far as the end of the divider. */
function hasContainerBesideOrBehind({ containers }: BridgeWorldView, boss: BossView): boolean {
  if (boss.kind === 'brute' || boss.z >= DIVIDER_NEAR_Z) return false;
  return containers.some((container) => {
    return isContainerWhole(container) && zBehindContainer(container, BOSS_HALF_WIDTH) < boss.z;
  });
}

/** Toward `targetX` by no more than `farthest`, and only until it touches a living boss beside it. */
export function moveAside(bosses: readonly BossView[], boss: BossView, targetX: number, farthest: number): void {
  const distanceX = targetX - boss.x;
  let x = boss.x + Math.sign(distanceX) * Math.min(Math.abs(distanceX), farthest);
  for (const other of bosses) {
    if (other === boss || !isBossAlive(other) || Math.abs(other.z - boss.z) >= BOSS_SPACING - ROUNDING) continue;
    if (other.x > boss.x) x = Math.min(x, Math.max(boss.x, other.x - BOSS_SPACING));
    else x = Math.max(x, Math.min(boss.x, other.x + BOSS_SPACING));
  }
  boss.x = x;
}

/** The living boss that stops this one on its way to the soldier, if there is one. */
export function nearestBossAhead(bosses: readonly BossView[], boss: BossView): BossView | undefined {
  let nearest: BossView | undefined;
  for (const other of bosses) {
    if (!isInTheWay(boss, other) || other.z <= boss.z) continue;
    if (nearest === undefined || other.z < nearest.z) nearest = other;
  }
  return nearest;
}

/** The living boss that stops this one on its way back, if there is one. */
export function nearestBossBehind(bosses: readonly BossView[], boss: BossView): BossView | undefined {
  let nearest: BossView | undefined;
  for (const other of bosses) {
    if (!isInTheWay(boss, other) || other.z > boss.z) continue;
    if (nearest === undefined || other.z > nearest.z) nearest = other;
  }
  return nearest;
}

function isInTheWay(boss: BossView, other: BossView): boolean {
  return other !== boss && isBossAlive(other) && Math.abs(other.x - boss.x) < BOSS_SPACING - ROUNDING;
}
