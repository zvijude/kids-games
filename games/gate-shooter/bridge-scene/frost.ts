import { MathUtils } from 'three';
import { HIDDEN_FAR_Z, SOLDIER_Z } from './bridge-layout';
import { FREEZE_SECONDS, type FreezeView } from './bridge-world-view';

/** The colour of everything that is frozen: in the dark parts of a thing and in its light ones. */
export const FROST_COLORS = { dark: '#0f4fa0', light: '#8fdcff' } as const;
/** In this time the ice runs from the soldier to the far end of the road. */
const SPREAD_SECONDS = 0.35;
/** The last part of the freeze, in which the ice breaks away and the frozen ones tremble: its end is seen coming. */
export const ICE_BREAKING_SECONDS = 1;
const TREMBLES_PER_SECOND = 11;
const WIDEST_TREMBLE = 0.09;

/** How far from the soldier, up and down the road, the ice has come. */
export function iceReach({ secondsLeft }: FreezeView): number {
  if (secondsLeft === 0) return 0;
  return ((FREEZE_SECONDS - secondsLeft) / SPREAD_SECONDS) * (SOLDIER_Z - HIDDEN_FAR_Z);
}

/** 0 until the last second of the freeze, and then up to 1 at its end. */
export function iceBreakingShare({ secondsLeft }: FreezeView): number {
  return secondsLeft === 0 ? 0 : MathUtils.clamp(1 - secondsLeft / ICE_BREAKING_SECONDS, 0, 1);
}

/** From 0, its own colours, to 1, all ice: for an enemy that stands at z. In the last second it blinks toward its own. */
export function frostAt(freeze: FreezeView, z: number): number {
  const reached = MathUtils.smoothstep(iceReach(freeze) - Math.abs(z - SOLDIER_Z), 0, 4);
  const thaw = iceBreakingShare(freeze);
  const blink = 0.5 - 0.5 * Math.cos(thaw * ICE_BREAKING_SECONDS * Math.PI * 2 * 4);
  return reached * (1 - thaw * blink * 0.7);
}

/** How far aside an enemy is drawn while the ice breaks. `variety` keeps them from trembling together. */
export function trembleAside(freeze: FreezeView, variety: number): number {
  const breaking = iceBreakingShare(freeze);
  return Math.sin((freeze.secondsLeft * TREMBLES_PER_SECOND + variety) * Math.PI * 2) * WIDEST_TREMBLE * breaking;
}
