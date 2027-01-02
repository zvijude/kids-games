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
 * one before it. The colours are one ladder, so that the colour alone tells how strong he is: dark blue, blue, sky,
 * turquoise, sea green, green, leaf green, lime, yellow and gold, with the hue turning one way all along. None is near the red of the
 * zombies, the skin of a boss, the grey of the road or the face of a gate: soldier-look-by-power.test.ts measures it all.
 */
export const SOLDIER_LOOK_BY_POWER: readonly SoldierLook[] = [
  { size: 1.2, uniform: '#141c66' },
  { size: 1.3, uniform: '#1c48d0' },
  { size: 1.4, uniform: '#62d2ff' },
  { size: 1.51, uniform: '#10dcc8' },
  { size: 1.63, uniform: '#10c080' },
  { size: 1.76, uniform: '#1a9c34' },
  { size: 1.91, uniform: '#74cc18' },
  { size: 2.06, uniform: '#c4e818' },
  { size: 2.22, uniform: '#fff23a' },
  { size: 2.4, uniform: '#ffc000' },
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
