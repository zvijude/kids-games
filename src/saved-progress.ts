// The key names the level set: stars saved for the levels of an earlier set must not show up on the current ones.
const SAVED_PROGRESS_STORAGE_KEY = 'pet-game-saved-progress-level-set-3';

/**
 * Index = level, value = best stars (1..3), or 0 for a level not completed yet. The strong-bee levels start open, so
 * a level can be completed while levels before it are not, and the list is as long as the last completed level.
 */
export type SavedProgress = { starsByLevelIndex: number[] };

function isStarCount(value: unknown): value is number {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

export function isLevelCompleted(savedProgress: SavedProgress, levelIndex: number): boolean {
  return (savedProgress.starsByLevelIndex[levelIndex] ?? 0) > 0;
}

export function parseSavedProgress(rawText: string | null): SavedProgress {
  if (rawText === null) return { starsByLevelIndex: [] };
  let parsedValue: unknown;
  try {
    parsedValue = JSON.parse(rawText);
  } catch {
    return { starsByLevelIndex: [] };
  }
  if (typeof parsedValue !== 'object' || parsedValue === null || !('starsByLevelIndex' in parsedValue)) {
    return { starsByLevelIndex: [] };
  }
  const starsByLevelIndex: unknown = parsedValue.starsByLevelIndex;
  if (!Array.isArray(starsByLevelIndex)) return { starsByLevelIndex: [] };
  const starValues: unknown[] = starsByLevelIndex;
  return starValues.every(isStarCount) ? { starsByLevelIndex: starValues } : { starsByLevelIndex: [] };
}

export function progressWithLevelResult(
  savedProgress: SavedProgress,
  levelIndex: number,
  stars: number,
): SavedProgress {
  const starsByLevelIndex = [...savedProgress.starsByLevelIndex];
  // A hole in the list is saved as null, and parseSavedProgress would then throw the whole progress away.
  while (starsByLevelIndex.length < levelIndex) starsByLevelIndex.push(0);
  starsByLevelIndex[levelIndex] = Math.max(starsByLevelIndex[levelIndex] ?? 0, stars);
  return { starsByLevelIndex };
}

export function loadSavedProgress(): SavedProgress {
  try {
    return parseSavedProgress(localStorage.getItem(SAVED_PROGRESS_STORAGE_KEY));
  } catch {
    // A browser that blocks storage throws on the access itself; the game then starts from level 1.
    return { starsByLevelIndex: [] };
  }
}

export function saveLevelResult(levelIndex: number, stars: number): void {
  const updatedProgress = progressWithLevelResult(loadSavedProgress(), levelIndex, stars);
  try {
    localStorage.setItem(SAVED_PROGRESS_STORAGE_KEY, JSON.stringify(updatedProgress));
  } catch {
    // Storage is blocked or full: the game goes on, only without remembering the progress.
  }
}
