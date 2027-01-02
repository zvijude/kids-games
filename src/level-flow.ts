import type { HurtCause, PetSnapshot } from './game-simulation';
import { isLevelCompleted, type SavedProgress } from './saved-progress';

const LOSS_BANNER_TEXT_BY_HURT_CAUSE: Record<HurtCause, string> = {
  bee: 'הדבורים עקצו!',
  spikes: "אאוץ', קוצים!",
  lava: 'לבה!',
  boulder: 'הסלע פגע!',
  bomb: 'בום!',
  sawBlade: 'המסור פגע!',
  fell: 'הכלב נפל!',
};
const LOWER_SCREEN_PART_FRACTION = 0.45;
const AUTOMATIC_NEXT_LEVEL_MILLISECONDS = 3000;

/** The first unlocked level not completed yet, or the last level when all the unlocked ones are completed. */
export function levelIndexToOpen(savedProgress: SavedProgress, levelCount: number): number {
  for (let levelIndex = 0; levelIndex < levelCount; levelIndex += 1) {
    if (isLevelUnlocked(savedProgress, levelIndex) && !isLevelCompleted(savedProgress, levelIndex)) return levelIndex;
  }
  return levelCount - 1;
}

// Level 21, the first of the levels whose bees shove the line. It opens a series with rules of its own, so that
// series is played and completed without completing levels 1 to 20 first.
export const FIRST_STRONG_BEE_LEVEL_INDEX = 20;
// Level 41, the first of the levels whose bees lift the line, open from the start for the same reason.
export const FIRST_LIFTING_BEE_LEVEL_INDEX = 40;

/** A level is unlocked when the level before it is completed. The first level of each series is always unlocked. */
export function isLevelUnlocked(savedProgress: SavedProgress, levelIndex: number): boolean {
  return (
    levelIndex === 0 ||
    levelIndex === FIRST_STRONG_BEE_LEVEL_INDEX ||
    levelIndex === FIRST_LIFTING_BEE_LEVEL_INDEX ||
    isLevelCompleted(savedProgress, levelIndex - 1)
  );
}

/** What hurt the first hurt pet, or an empty text while no pet is hurt. */
export function lossBannerText(petSnapshots: PetSnapshot[]): string {
  for (const { hurtCause } of petSnapshots) {
    if (hurtCause !== null) return LOSS_BANNER_TEXT_BY_HURT_CAUSE[hurtCause];
  }
  return '';
}

/** The side of the screen where the win card does not hide a pet. Heights are in pixels from the top of the screen. */
export function winCardSide(petScreenHeights: number[], screenHeight: number): 'top' | 'bottom' {
  const lowerPartTop = screenHeight * (1 - LOWER_SCREEN_PART_FRACTION);
  return petScreenHeights.some((petScreenHeight) => petScreenHeight > lowerPartTop) ? 'top' : 'bottom';
}

/** The one button of the win card, and the time after the win at which the game does by itself what the button does. */
export type WinCardOffer =
  | { action: 'openNextLevel'; nextLevelIndex: number; automaticAfterMilliseconds: number }
  | { action: 'openLevelList' };

/** After the last level there is nothing to move on to, so the game waits for the player. */
export function winCardOffer(wonLevelIndex: number, levelCount: number): WinCardOffer {
  const nextLevelIndex = wonLevelIndex + 1;
  if (nextLevelIndex >= levelCount) return { action: 'openLevelList' };
  return { action: 'openNextLevel', nextLevelIndex, automaticAfterMilliseconds: AUTOMATIC_NEXT_LEVEL_MILLISECONDS };
}

/** The seconds beside the picture of the stopwatch. In overtime there is no known end to count down to. */
export function stopwatchText(secondsRemaining: number, isOvertime: boolean): string {
  return isOvertime ? '' : String(Math.ceil(secondsRemaining));
}
