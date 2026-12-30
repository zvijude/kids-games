import type { LevelDefinition } from './level-definitions';

export function starsForInkUsed(levelDefinition: LevelDefinition, inkUsedMeters: number): 1 | 2 | 3 {
  if (inkUsedMeters <= levelDefinition.threeStarInkMeters) return 3;
  if (inkUsedMeters <= levelDefinition.twoStarInkMeters) return 2;
  return 1;
}
