import { INK_LIMIT_METERS } from './game-simulation';

// Ink is one global budget: the stars depend on the fraction of it still unused, as on the real game's ink bar.
export function starsForInkUsed(inkUsedMeters: number): 1 | 2 | 3 {
  const remainingInkFraction = 1 - inkUsedMeters / INK_LIMIT_METERS;
  if (remainingInkFraction >= 0.83) return 3;
  if (remainingInkFraction >= 0.5) return 2;
  return 1;
}
