import type { SavedProgress } from './saved-progress';

/** The first level not completed yet, or the last level when all are completed. */
export function levelIndexToOpen(savedProgress: SavedProgress, levelCount: number): number {
  return Math.min(savedProgress.starsByLevelIndex.length, levelCount - 1);
}

/** A level is unlocked when all the levels before it are completed. */
export function isLevelUnlocked(savedProgress: SavedProgress, levelIndex: number): boolean {
  return levelIndex <= savedProgress.starsByLevelIndex.length;
}

/** null means the level that was won is the last one. */
export function nextLevelIndexAfterWin(levelIndex: number, levelCount: number): number | null {
  return levelIndex + 1 < levelCount ? levelIndex + 1 : null;
}
