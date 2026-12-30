import type { LossCause } from './shooter-simulation';
import type { ShooterSavedProgress } from './shooter-saved-progress';

/** Counted from the win: the end of the boss is seen first, and the card comes over it. */
export const WIN_CARD_DELAY_MILLISECONDS = 700;

const NEXT_STAGE_AFTER_WIN_MILLISECONDS = 3000;
const RESTART_AFTER_LOSS_MILLISECONDS = 1500;

const LOSS_LINE_BY_CAUSE: Record<LossCause, string> = {
  army: 'הצבא הגיע אליכם',
  boss: 'הבוס הגיע אליכם',
  gate: 'השער השאיר אתכם בלי חיילים',
};

export type StageOpeningReason = 'pageLoad' | 'restartButton' | 'previousStageWon' | 'sameStageLost';

/** What the game does by itself when a stage ends. */
export type StageContinuation = {
  stageNumber: number;
  openingReason: StageOpeningReason;
  /** Counted from the moment the stage was won or lost. */
  afterMilliseconds: number;
};

export function stageNumberToOpen(savedProgress: ShooterSavedProgress): number {
  return savedProgress.highestStageReached;
}

/** In a run of stages the player's finger is already on the screen; otherwise nothing may move before it is. */
export function doesStageStartByItself(openingReason: StageOpeningReason): boolean {
  return openingReason === 'previousStageWon' || openingReason === 'sameStageLost';
}

export function continuationAfterStage(endedStageNumber: number, result: 'won' | 'lost'): StageContinuation {
  if (result === 'won') {
    return {
      stageNumber: endedStageNumber + 1,
      openingReason: 'previousStageWon',
      afterMilliseconds: NEXT_STAGE_AFTER_WIN_MILLISECONDS,
    };
  }
  return {
    stageNumber: endedStageNumber,
    openingReason: 'sameStageLost',
    afterMilliseconds: RESTART_AFTER_LOSS_MILLISECONDS,
  };
}

export function lossLineText(lossCause: LossCause): string {
  return LOSS_LINE_BY_CAUSE[lossCause];
}
