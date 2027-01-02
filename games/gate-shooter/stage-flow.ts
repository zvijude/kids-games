import type { LossCause } from './bridge-game/bridge-simulation';
import type { ShooterSavedProgress } from './shooter-saved-progress';

/** Counted from the win: the fall of the last enemy on the road is seen first, and the card comes over it. */
export const WIN_CARD_DELAY_SECONDS = 0.7;

const NEXT_STAGE_AFTER_WIN_SECONDS = 3;
const RESTART_AFTER_LOSS_SECONDS = 2;

/** The layouts of every stage that the headless players proved to be fair: bridge-game/ tests exactly these seeds. */
const PROVEN_LAYOUT_SEEDS = 20;

const LOSS_LINE_BY_CAUSE: Record<LossCause, string> = {
  horde: 'הזומבים הפילו את החייל',
  boss: 'הבוס הגיע אל החייל',
  rock: 'סלע פגע בחייל',
  charge: 'הבוס השועט פגע בחייל',
};

export type StageResult = 'won' | 'lost';
export type StageOpeningReason = 'pageLoad' | 'restartButton' | 'previousStageWon' | 'sameStageLost';

/** What the game does by itself when a stage ends. */
export type StageContinuation = {
  stageNumber: number;
  openingReason: StageOpeningReason;
  /** Counted from the moment the stage was won or lost. */
  afterSeconds: number;
};

export function stageNumberToOpen(savedProgress: ShooterSavedProgress): number {
  return savedProgress.highestStageReached;
}

/** In a run of stages the player's finger is already on the screen; otherwise nothing may move before it is. */
export function doesStageStartByItself(openingReason: StageOpeningReason): boolean {
  return openingReason === 'previousStageWon' || openingReason === 'sameStageLost';
}

export function continuationAfterStage(endedStageNumber: number, result: StageResult): StageContinuation {
  if (result === 'won') {
    return {
      stageNumber: endedStageNumber + 1,
      openingReason: 'previousStageWon',
      afterSeconds: NEXT_STAGE_AFTER_WIN_SECONDS,
    };
  }
  return {
    stageNumber: endedStageNumber,
    openingReason: 'sameStageLost',
    afterSeconds: RESTART_AFTER_LOSS_SECONDS,
  };
}

export function lossLineText(lossCause: LossCause): string {
  return LOSS_LINE_BY_CAUSE[lossCause];
}

/** `random` gives numbers in [0, 1). */
export function pickLayoutSeed(random: () => number): number {
  return 1 + Math.floor(random() * PROVEN_LAYOUT_SEEDS);
}
