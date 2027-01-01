import type { BarrierView } from '../bridge-scene/bridge-world-view';
import { STEP_SECONDS } from './game-step';

/** In levels of power: a zombie or a rock takes one of it, and a charge three. */
export const BARRIER_STRENGTH = 5;

/** A second barrier fills up the one that stands, and adds nothing above the full strength. */
export function raiseBarrier(barrier: BarrierView): void {
  barrier.strength = BARRIER_STRENGTH;
}

export function advanceBarrier(barrier: BarrierView): void {
  barrier.secondsSinceHit += STEP_SECONDS;
}

/** Returns the levels that the barrier had no strength for: these the soldier loses. */
export function takeHitOnBarrier(barrier: BarrierView, levels: number): number {
  if (barrier.strength === 0) return levels;
  const taken = Math.min(barrier.strength, levels);
  barrier.strength -= taken;
  barrier.secondsSinceHit = 0;
  return levels - taken;
}
