// The key names the rules of the game: a stage reached under easier rules must not open under harder ones, and from
// rules-4 on each stage from 4 to 10 introduces something that whoever jumps past it would never have met alone.
// The faster rules of January 2027 keep rules-4 on purpose: the stages introduce the same things, and a player stays
// where he was.
const SAVED_PROGRESS_STORAGE_KEY = 'gate-shooter-progress-rules-4';

/** Stages are numbered from 1. */
export type ShooterSavedProgress = { highestStageReached: number };

const NEW_PLAYER_PROGRESS: ShooterSavedProgress = { highestStageReached: 1 };

export function parseShooterSavedProgress(rawText: string | null): ShooterSavedProgress {
  if (rawText === null) return NEW_PLAYER_PROGRESS;
  let parsedValue: unknown;
  try {
    parsedValue = JSON.parse(rawText);
  } catch {
    return NEW_PLAYER_PROGRESS;
  }
  if (typeof parsedValue !== 'object' || parsedValue === null || !('highestStageReached' in parsedValue)) {
    return NEW_PLAYER_PROGRESS;
  }
  const highestStageReached: unknown = parsedValue.highestStageReached;
  if (typeof highestStageReached !== 'number' || !Number.isSafeInteger(highestStageReached) || highestStageReached < 1) {
    return NEW_PLAYER_PROGRESS;
  }
  return { highestStageReached };
}

export function progressWithStageReached(
  savedProgress: ShooterSavedProgress,
  stageNumber: number,
): ShooterSavedProgress {
  return { highestStageReached: Math.max(savedProgress.highestStageReached, stageNumber) };
}

export function loadShooterSavedProgress(): ShooterSavedProgress {
  try {
    return parseShooterSavedProgress(localStorage.getItem(SAVED_PROGRESS_STORAGE_KEY));
  } catch {
    // A browser that blocks storage throws on the access itself; the game then starts from stage 1.
    return NEW_PLAYER_PROGRESS;
  }
}

export function saveStageReached(stageNumber: number): void {
  const updatedProgress = progressWithStageReached(loadShooterSavedProgress(), stageNumber);
  try {
    localStorage.setItem(SAVED_PROGRESS_STORAGE_KEY, JSON.stringify(updatedProgress));
  } catch {
    // Storage is blocked or full: the game goes on, only without remembering the progress.
  }
}
