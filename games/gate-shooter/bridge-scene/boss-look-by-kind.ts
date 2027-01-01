import type { BossKind } from './bridge-world-view';
import type { ZombieSkinColors } from './zombie-skin';

export type BossLook = {
  /** The zombie model painted in these. */
  colors: ZombieSkinColors;
  /**
   * The light that a hit adds, as amounts of red, green and blue light. Under fire it is lit most of the time, so it has
   * the hue of the skin: white light would wash a dark boss out into another colour.
   */
  hitLight: readonly [number, number, number];
  /** From the road to the highest thing it carries, as it stands. Its health bar floats over this. */
  height: number;
};

/**
 * The main colour of a boss is its skin. None is near the colour of another boss, of the horde, of the road or of any
 * power of the soldier: soldier-look-by-power.test.ts measures it, and a new colour is looked for with that measure.
 */
export const BOSS_LOOK_BY_KIND: Record<BossKind, BossLook> = {
  brute: { colors: { skin: [242, 158, 150], trousers: [214, 34, 28] }, hitLight: [0.16, 0.088, 0.064], height: 5 },
  charger: { colors: { skin: [122, 61, 18], trousers: [52, 30, 22] }, hitLight: [0.13, 0.04, 0.005], height: 5.2 },
  thrower: { colors: { skin: [53, 98, 108], trousers: [34, 52, 60] }, hitLight: [0.01, 0.07, 0.09], height: 7.4 },
};
