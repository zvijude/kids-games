import { LEFT_LANE, RIGHT_LANE, SOLDIER_HALF_WIDTH, SOLDIER_Z } from '../bridge-scene/bridge-layout';
import { CIRCLE_MARK, CIRCLE_MARK_SECONDS, NO_MARK } from '../bridge-scene/bridge-world-view';
import { addCircleMark, doesMarkTouchSoldier, isAnotherBossAttacking, nearestPlaceOutside } from './attack-mark-rules';
import { keepClearOfContainers, startAct, walkAhead, walkToSoldier, type BossSurroundings } from './boss-movement';
import type { BossProgress } from './boss-rules';
import { STEP_SECONDS } from './game-step';

/** Behind the farthest stand of the charger. It is the tallest boss: farther off the bar of the screen hides its head. */
const THROW_STAND_Z = SOLDIER_Z - 26;
/** It throws no more once it is nearer than this. */
const LAST_THROW_Z = SOLDIER_Z - 12;
const SECONDS_BETWEEN_VOLLEYS = 2.4;
/** After these it walks to the soldier, and goes on throwing on its way. */
const VOLLEYS_BEFORE_WALKING_IN = 5;
const ROCKS_IN_VOLLEY = { first: 2, later: 3 };
const VOLLEYS_OF_FIRST_ROCKS = 3;
const POWER_LOST_TO_ROCK = 1;

const CIRCLE_RADIUS = 1.3;
/** The circles lie on the whole deck before the soldier, the gate lane too, and none hangs over its edge. */
const LEFTMOST_CIRCLE_X = LEFT_LANE.minX + CIRCLE_RADIUS;
const RIGHTMOST_CIRCLE_X = RIGHT_LANE.maxX - CIRCLE_RADIUS;
/** At this distance nobody can stand in two circles at once, so a volley takes one level at most. */
const CIRCLE_SPACING = 2 * (CIRCLE_RADIUS + SOLDIER_HALF_WIDTH);
/** From the soldier to the nearest place where no circle of the volley touches him, at the most. */
const FARTHEST_FREE_PLACE = 5;
/** A volley for which these find no more places has fewer rocks. */
const TRIES_TO_PLACE_CIRCLE = 20;

export function advanceThrower(surroundings: BossSurroundings, bossIndex: number, progress: BossProgress): void {
  const { view } = surroundings;
  const boss = view.bosses[bossIndex]!;
  progress.secondsSinceAttack += STEP_SECONDS;
  const isWalkingIn = progress.attacksDone >= VOLLEYS_BEFORE_WALKING_IN;
  if (isWalkingIn) walkToSoldier(surroundings, boss);
  else if (boss.z < THROW_STAND_Z) walkAhead(view, boss);
  else keepClearOfContainers(view, boss);
  if (!surroundings.isRunning()) return;

  const isThrowing = boss.act === 'throwing' && boss.actSeconds < CIRCLE_MARK_SECONDS - STEP_SECONDS / 2;
  const restingAct = isWalkingIn || boss.z < THROW_STAND_Z ? 'walking' : 'standing';
  if (!isThrowing && boss.act !== restingAct) startAct(boss, restingAct);

  const isVolleyDue = progress.secondsSinceAttack >= SECONDS_BETWEEN_VOLLEYS - STEP_SECONDS / 2;
  const isInThrowingRange = boss.z >= THROW_STAND_Z && boss.z <= LAST_THROW_Z;
  if (!isVolleyDue || !isInThrowingRange || isAnotherBossAttacking(view, bossIndex)) return;
  const rocks = progress.attacksDone < VOLLEYS_OF_FIRST_ROCKS ? ROCKS_IN_VOLLEY.first : ROCKS_IN_VOLLEY.later;
  for (const x of chooseCircles(surroundings, rocks)) addCircleMark(view.attackMarks, bossIndex, x, CIRCLE_RADIUS, boss);
  progress.attacksDone += 1;
  progress.secondsSinceAttack = 0;
  startAct(boss, 'throwing');
}

/** The first one is where the soldier will be when it lands, and the others close some of the ways out. */
function chooseCircles({ view, random, expectedSoldierX }: BossSurroundings, count: number): number[] {
  const aimedX = expectedSoldierX(CIRCLE_MARK_SECONDS);
  const circles = [Math.min(RIGHTMOST_CIRCLE_X, Math.max(LEFTMOST_CIRCLE_X, aimedX))];
  for (let tries = 0; tries < TRIES_TO_PLACE_CIRCLE && circles.length < count; tries++) {
    const x = LEFTMOST_CIRCLE_X + random() * (RIGHTMOST_CIRCLE_X - LEFTMOST_CIRCLE_X);
    if (circles.some((circle) => Math.abs(circle - x) < CIRCLE_SPACING)) continue;
    const marked = [...circles, x].map((circle) => ({ x: circle, halfWidth: CIRCLE_RADIUS }));
    const freeX = nearestPlaceOutside(marked, view.soldier.x);
    if (freeX !== null && Math.abs(freeX - view.soldier.x) <= FARTHEST_FREE_PLACE) circles.push(x);
  }
  return circles;
}

export function landRocks(surroundings: BossSurroundings): void {
  const { attackMarks, soldier } = surroundings.view;
  for (let slot = 0; slot < attackMarks.capacity; slot++) {
    // Read anew for each slot: a rock that ends the stage removes the marks of the others.
    if (attackMarks.shape[slot] !== CIRCLE_MARK) continue;
    if (attackMarks.secondsSinceMarked[slot]! < CIRCLE_MARK_SECONDS - STEP_SECONDS / 2) continue;
    attackMarks.shape[slot] = NO_MARK;
    surroundings.raiseDust(attackMarks.x[slot]!, attackMarks.z[slot]!);
    if (doesMarkTouchSoldier(attackMarks, slot, soldier.x)) surroundings.losePower(POWER_LOST_TO_ROCK, 'rock');
  }
}
