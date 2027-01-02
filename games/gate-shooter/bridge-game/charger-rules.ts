import { SOLDIER_HALF_WIDTH, SOLDIER_Z } from '../bridge-scene/bridge-layout';
import { CHARGE_SPEED, STRIPE_MARK_SECONDS, type BossView, type BridgeWorldView } from '../bridge-scene/bridge-world-view';
import { addStripeMark, isAnotherBossAttacking, removeMarksOf } from './attack-mark-rules';
import {
  BOSS_HALF_WIDTH,
  BOSS_SPACING,
  isBossAlive,
  keepClearOfContainers,
  LEFTMOST_BOSS_X,
  LEFTMOST_BOSS_X_BESIDE_CONTAINERS,
  moveAside,
  nearestBossAhead,
  nearestBossBehind,
  RIGHTMOST_BOSS_X,
  startAct,
  walkAhead,
  walkToSoldier,
  type BossSurroundings,
} from './boss-movement';
import type { BossProgress } from './boss-rules';
import { isContainerWhole } from './container-obstacles';
import { isBlocked, nearestFreeX, type BlockedPlace } from './free-place';
import { STEP_SECONDS } from './game-step';

/**
 * Where it stands before each of its charges; after the last one it only walks to the soldier. The first is as far as
 * the whole of it and its health bar are seen under the bar of the screen, and far enough before the stand of a thrower
 * that the thrower is not in its stripe.
 */
const CHARGE_STAND_ZS: readonly number[] = [SOLDIER_Z - 23, SOLDIER_Z - 19, SOLDIER_Z - 15];
/** How far it backs off after the last charge. */
const WALK_IN_Z = SOLDIER_Z - 12;
/** In this time it crosses the whole fight lane, so it always reaches the place it chose. */
const LONGEST_SIDESTEP_SECONDS = 0.8;
const SIDESTEP_SPEED = 12;
const CHARGE_END_Z = SOLDIER_Z - 2.4;
/** It stands still right before the soldier: the time to shoot it. */
const STUNNED_SECONDS = 1.2;
const BACK_OFF_SPEED = 12;
const POWER_LOST_TO_CHARGE = 3;

export function advanceCharger(surroundings: BossSurroundings, bossIndex: number, progress: BossProgress): void {
  const { view } = surroundings;
  const boss = view.bosses[bossIndex]!;
  switch (boss.act) {
    case 'walking': {
      const standZ = CHARGE_STAND_ZS[progress.attacksDone];
      if (standZ === undefined) {
        walkToSoldier(surroundings, boss);
        return;
      }
      walkAhead(view, boss);
      if (boss.z >= standZ) startAct(boss, 'standing');
      return;
    }
    case 'standing':
      keepClearOfContainers(view, boss);
      if (!isAnotherBossAttacking(view, bossIndex)) startAct(boss, 'sidestepping');
      return;
    case 'sidestepping':
      chooseStripe(surroundings, bossIndex, progress);
      return;
    case 'aiming':
      if (boss.actSeconds >= STRIPE_MARK_SECONDS - STEP_SECONDS / 2) startAct(boss, 'charging');
      return;
    case 'charging':
      charge(surroundings, bossIndex);
      return;
    case 'stunned':
      if (boss.actSeconds >= STUNNED_SECONDS - STEP_SECONDS / 2) endCharge(boss, progress);
      return;
    case 'backingOff':
      backOff(view, boss, progress);
      return;
    case 'throwing':
      throw new Error('A charger throws nothing');
  }
}

/** Goes after the place where the soldier will be, and marks the stripe there. */
function chooseStripe(surroundings: BossSurroundings, bossIndex: number, progress: BossProgress): void {
  const { view } = surroundings;
  const boss = view.bosses[bossIndex]!;
  const secondsToHit = STRIPE_MARK_SECONDS + Math.max(0, CHARGE_END_Z - boss.z) / CHARGE_SPEED;
  const leftmostX = leftmostStripeX(view);
  const blockedPlaces = placesBlockedByBosses(view, boss);
  const stripeX = nearestFreeX(
    surroundings.expectedSoldierX(secondsToHit),
    leftmostX,
    RIGHTMOST_BOSS_X,
    blockedPlaces,
  );
  // With nowhere to charge the charge is skipped, and counts as done: a boss that waited here might wait forever.
  if (stripeX === null) {
    endCharge(boss, progress);
    return;
  }
  moveAside(view.bosses, boss, stripeX, SIDESTEP_SPEED * STEP_SECONDS);
  if (boss.x !== stripeX && boss.actSeconds < LONGEST_SIDESTEP_SECONDS - STEP_SECONDS / 2) return;
  if (boss.x < leftmostX || isBlocked(boss.x, blockedPlaces)) {
    endCharge(boss, progress);
    return;
  }
  addStripeMark(view.attackMarks, bossIndex, boss.x, boss.z, BOSS_HALF_WIDTH);
  startAct(boss, 'aiming');
}

/** A whole container is either in the stripe or comes from behind to where the charger stands. */
function leftmostStripeX({ containers }: BridgeWorldView): number {
  return containers.some(isContainerWhole) ? LEFTMOST_BOSS_X_BESIDE_CONTAINERS : LEFTMOST_BOSS_X;
}

/** Of the bosses beside it and before it: one that is wholly behind it is not in its stripe. */
function placesBlockedByBosses({ bosses }: BridgeWorldView, boss: BossView): BlockedPlace[] {
  return bosses
    .filter((other) => other !== boss && isBossAlive(other) && other.z > boss.z - BOSS_SPACING)
    .map(({ x }) => ({ x, halfWidth: BOSS_SPACING }));
}

function charge(surroundings: BossSurroundings, bossIndex: number): void {
  const { view } = surroundings;
  const boss = view.bosses[bossIndex]!;
  const farZ = boss.z - BOSS_HALF_WIDTH;
  const bossAhead = nearestBossAhead(view.bosses, boss);
  // Another boss may have turned into the stripe since it was marked. The charge ends at it and hits nobody.
  const limitZ = bossAhead === undefined ? Infinity : Math.max(boss.z, bossAhead.z - BOSS_SPACING);
  const wantedZ = Math.min(CHARGE_END_Z, boss.z + CHARGE_SPEED * STEP_SECONDS);
  boss.z = Math.max(boss.z, Math.min(wantedZ, limitZ));
  surroundings.knockDownZombies(boss.x, BOSS_HALF_WIDTH, farZ, boss.z + BOSS_HALF_WIDTH);
  const isStopped = limitZ < wantedZ;
  if (!isStopped && boss.z < CHARGE_END_Z) return;
  removeMarksOf(view.attackMarks, bossIndex);
  startAct(boss, 'stunned');
  surroundings.raiseDust(boss.x, boss.z + BOSS_HALF_WIDTH);
  const isHit = Math.abs(view.soldier.x - boss.x) < BOSS_HALF_WIDTH + SOLDIER_HALF_WIDTH;
  if (isHit && !isStopped) surroundings.losePower(POWER_LOST_TO_CHARGE, 'charge');
}

function endCharge(boss: BossView, progress: BossProgress): void {
  progress.attacksDone += 1;
  startAct(boss, nextStandZ(progress) < boss.z ? 'backingOff' : 'walking');
}

function nextStandZ({ attacksDone }: BossProgress): number {
  return CHARGE_STAND_ZS[attacksDone] ?? WALK_IN_Z;
}

function backOff(view: BridgeWorldView, boss: BossView, progress: BossProgress): void {
  keepClearOfContainers(view, boss);
  const standZ = nextStandZ(progress);
  const bossBehind = nearestBossBehind(view.bosses, boss);
  const limitZ = bossBehind === undefined ? -Infinity : Math.min(boss.z, bossBehind.z + BOSS_SPACING);
  const wantedZ = Math.max(standZ, boss.z - BACK_OFF_SPEED * STEP_SECONDS);
  boss.z = Math.max(wantedZ, limitZ);
  // Before another boss it stands nearer than planned rather than wait for it to go away.
  const isStopped = limitZ > wantedZ;
  if (!isStopped && boss.z > standZ) return;
  startAct(boss, CHARGE_STAND_ZS[progress.attacksDone] === undefined ? 'walking' : 'standing');
}
