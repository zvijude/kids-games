import { Color, MathUtils } from 'three';
import { HIGHEST_SOLDIER_POWER } from './bridge-world-view';

export type SoldierLook = {
  /** Multiplies the model, which is about 1.9 units high. The bosses are 5 units high and more, and he stays below them. */
  size: number;
  /** The helmet and the shirt; the trousers and the pads are darker shades of the same colour. */
  uniform: string;
};

/**
 * How the soldier looks at each power, from 1 to HIGHEST_SOLDIER_POWER. Every size is about a twelfth larger than the
 * one before it. Neighbours differ in lightness or in hue at a glance, and none is near the red of the zombies, the skin
 * of a boss or the grey of the road: soldier-look-by-power.test.ts measures it.
 */
export const SOLDIER_LOOK_BY_POWER: readonly SoldierLook[] = [
  { size: 1.2, uniform: '#77802a' },
  { size: 1.3, uniform: '#f4f4ee' },
  { size: 1.4, uniform: '#1f7cf5' },
  { size: 1.51, uniform: '#a4e81c' },
  { size: 1.63, uniform: '#8b3df2' },
  { size: 1.76, uniform: '#14dccf' },
  { size: 1.91, uniform: '#262a34' },
  { size: 2.06, uniform: '#16b548' },
  { size: 2.22, uniform: '#2433b0' },
  { size: 2.4, uniform: '#ffc814' },
];

const uniformColors = SOLDIER_LOOK_BY_POWER.map(({ uniform }) => new Color(uniform));

/** `power` may lie between two levels while the soldier changes from one to the other. Writes the colour into `uniform`. */
export function readSoldierLook(power: number, uniform: Color): number {
  const level = MathUtils.clamp(power, 1, HIGHEST_SOLDIER_POWER) - 1;
  const lower = Math.floor(level);
  const upper = Math.ceil(level);
  const way = level - lower;
  uniform.lerpColors(uniformColors[lower]!, uniformColors[upper]!, way);
  return MathUtils.lerp(SOLDIER_LOOK_BY_POWER[lower]!.size, SOLDIER_LOOK_BY_POWER[upper]!.size, way);
}
