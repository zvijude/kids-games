const SEEN_QUESTIONS_STORAGE_KEY = 'kids-quiz-seen-question-ids-1';

/** The ids of the shown questions, from the one shown longest ago to the one shown last. */
export function parseSeenQuestionIds(rawText: string | null): string[] {
  if (rawText === null) return [];
  let parsedValue: unknown;
  try {
    parsedValue = JSON.parse(rawText);
  } catch {
    return [];
  }
  return Array.isArray(parsedValue) && parsedValue.every((id) => typeof id === 'string') ? parsedValue : [];
}

export function seenIdsWith(seenIds: readonly string[], id: string): string[] {
  return [...seenIds.filter((seenId) => seenId !== id), id];
}

export function loadSeenQuestionIds(): string[] {
  try {
    return parseSeenQuestionIds(localStorage.getItem(SEEN_QUESTIONS_STORAGE_KEY));
  } catch {
    // A browser that blocks storage throws on the access itself; questions may then repeat.
    return [];
  }
}

export function markQuestionSeen(id: string): void {
  const seenIds = seenIdsWith(loadSeenQuestionIds(), id);
  try {
    localStorage.setItem(SEEN_QUESTIONS_STORAGE_KEY, JSON.stringify(seenIds));
  } catch {
    // Storage is blocked or full: the game goes on, only without remembering what was shown.
  }
}
