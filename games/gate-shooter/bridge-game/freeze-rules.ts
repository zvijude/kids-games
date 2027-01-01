import type { FreezeView } from '../bridge-scene/bridge-world-view';
import { STEP_SECONDS } from './game-step';

/**
 * How long zombies, bosses, their marks, the rocks in the air and the containers stand once a freeze is won. The gates,
 * the bullets and the helicopter go on, so it is a time to grow.
 */
export const FREEZE_SECONDS = 4;

export function startFreeze(freeze: FreezeView): void {
  freeze.secondsLeft = FREEZE_SECONDS;
}

/** Called once at the beginning of each step. Returns whether the enemies stand in this step. */
export function spendStepOfFreeze(freeze: FreezeView): boolean {
  if (freeze.secondsLeft === 0) return false;
  const secondsLeft = freeze.secondsLeft - STEP_SECONDS;
  // A sum of sixtieths may come out a hair above 0, and the freeze would last a step more.
  freeze.secondsLeft = secondsLeft < STEP_SECONDS / 2 ? 0 : secondsLeft;
  return true;
}

/** After the end of a stage the enemies run past or walk on, and a freeze would hold them. */
export function endFreeze(freeze: FreezeView): void {
  freeze.secondsLeft = 0;
}
