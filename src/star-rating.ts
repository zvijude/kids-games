import type { LevelDefinition } from './level-definitions';

export const THREE_STAR_REMAINING_INK_FRACTION = 0.5;
export const TWO_STAR_REMAINING_INK_FRACTION = 0.25;

export function starsForInkUsed(levelDefinition: LevelDefinition, inkUsedMeters: number): 1 | 2 | 3 {
  const remainingInkFraction = Math.max(0, 1 - inkUsedMeters / levelDefinition.starInkBudgetMeters);
  if (remainingInkFraction >= THREE_STAR_REMAINING_INK_FRACTION) return 3;
  if (remainingInkFraction >= TWO_STAR_REMAINING_INK_FRACTION) return 2;
  return 1;
}
