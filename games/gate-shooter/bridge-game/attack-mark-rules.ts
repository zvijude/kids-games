import {
  LEFTMOST_SOLDIER_X,
  RIGHTMOST_SOLDIER_X,
  SOLDIER_HALF_WIDTH,
  SOLDIER_Z,
} from '../bridge-scene/bridge-layout';
import {
  CIRCLE_MARK,
  NO_MARK,
  STRIPE_MARK,
  type AttackMarksView,
  type BridgeWorldView,
} from '../bridge-scene/bridge-world-view';
import { nearestFreeX, type BlockedPlace } from './free-place';
import { STEP_SECONDS } from './game-step';

/** A place counts as free of a mark only when the soldier is this far from touching it. */
const FREE_PLACE_MARGIN = 0.1;

/** The stripe goes a little past the line of the soldier, so that it is seen under his feet. */
export function addStripeMark(marks: AttackMarksView, bossIndex: number, x: number, fromZ: number, halfWidth: number): void {
  const nearZ = SOLDIER_Z + SOLDIER_HALF_WIDTH;
  const slot = takeMarkSlot(marks, STRIPE_MARK, bossIndex);
  marks.x[slot] = x;
  marks.z[slot] = (fromZ + nearZ) / 2;
  marks.halfWidth[slot] = halfWidth;
  marks.halfLength[slot] = (nearZ - fromZ) / 2;
  marks.rockFromX[slot] = 0;
  marks.rockFromZ[slot] = 0;
}

/** A circle on the line of the soldier, and the rock that is on its way to it. */
export function addCircleMark(
  marks: AttackMarksView,
  bossIndex: number,
  x: number,
  radius: number,
  rockFrom: { x: number; z: number },
): void {
  const slot = takeMarkSlot(marks, CIRCLE_MARK, bossIndex);
  marks.x[slot] = x;
  marks.z[slot] = SOLDIER_Z;
  marks.halfWidth[slot] = radius;
  marks.halfLength[slot] = radius;
  marks.rockFromX[slot] = rockFrom.x;
  marks.rockFromZ[slot] = rockFrom.z;
}

function takeMarkSlot(marks: AttackMarksView, shape: number, bossIndex: number): number {
  const slot = marks.shape.indexOf(NO_MARK);
  if (slot < 0) throw new Error('An attack has more marks than ATTACK_MARK_CAPACITY');
  marks.shape[slot] = shape;
  marks.bossIndex[slot] = bossIndex;
  marks.secondsSinceMarked[slot] = 0;
  return slot;
}

export function removeMarksOf(marks: AttackMarksView, bossIndex: number): void {
  for (let slot = 0; slot < marks.capacity; slot++) {
    if (marks.bossIndex[slot] === bossIndex) marks.shape[slot] = NO_MARK;
  }
}

export function removeAllMarks(marks: AttackMarksView): void {
  marks.shape.fill(NO_MARK);
}

export function advanceMarkAges(marks: AttackMarksView): void {
  for (let slot = 0; slot < marks.capacity; slot++) {
    if (marks.shape[slot] !== NO_MARK) marks.secondsSinceMarked[slot]! += STEP_SECONDS;
  }
}

/** The bosses attack by turns: one that goes aside to choose its stripe already has its turn. */
export function isAnotherBossAttacking({ attackMarks, bosses }: BridgeWorldView, bossIndex: number): boolean {
  for (let slot = 0; slot < attackMarks.capacity; slot++) {
    if (attackMarks.shape[slot] !== NO_MARK && attackMarks.bossIndex[slot] !== bossIndex) return true;
  }
  return bosses.some((boss, index) => {
    return index !== bossIndex && boss.isPresent && boss.fallSeconds === null && boss.act === 'sidestepping';
  });
}

/** The attack hits whoever touches the mark, so what the player sees is what counts. */
export function doesMarkTouchSoldier(marks: AttackMarksView, slot: number, soldierX: number): boolean {
  return Math.abs(soldierX - marks.x[slot]!) < marks.halfWidth[slot]! + SOLDIER_HALF_WIDTH;
}

/** The nearest place to `soldierX` where no mark that is on the road now touches the soldier, or null. */
export function nearestPlaceOutsideMarks(marks: AttackMarksView, soldierX: number): number | null {
  const marked: { x: number; halfWidth: number }[] = [];
  for (let slot = 0; slot < marks.capacity; slot++) {
    if (marks.shape[slot] !== NO_MARK) marked.push({ x: marks.x[slot]!, halfWidth: marks.halfWidth[slot]! });
  }
  return nearestPlaceOutside(marked, soldierX);
}

/** The same for marks that are still being chosen. */
export function nearestPlaceOutside(marked: readonly { x: number; halfWidth: number }[], soldierX: number): number | null {
  const blockedPlaces: BlockedPlace[] = marked.map(({ x, halfWidth }) => ({
    x,
    halfWidth: halfWidth + SOLDIER_HALF_WIDTH + FREE_PLACE_MARGIN,
  }));
  return nearestFreeX(soldierX, LEFTMOST_SOLDIER_X, RIGHTMOST_SOLDIER_X, blockedPlaces);
}
