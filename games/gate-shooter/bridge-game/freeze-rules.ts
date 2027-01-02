import { FREEZE_SECONDS, type FreezeView } from '../bridge-scene/bridge-world-view';
import { STEP_SECONDS } from './game-step';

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

/** After a loss the enemies run past, and a freeze would hold them; after a win there is nobody left to hold. */
export function endFreeze(freeze: FreezeView): void {
  freeze.secondsLeft = 0;
}
