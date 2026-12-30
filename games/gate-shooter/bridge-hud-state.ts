import type { BridgePhase, LossCause } from './bridge-game/bridge-simulation';
import { lossLineText, WIN_CARD_DELAY_SECONDS } from './stage-flow';

/** Everything the player reads over the scene at one moment. */
export type BridgeHudState = {
  stageNumber: number;
  soldierCount: number;
  isDragHintShown: boolean;
  isWinCardShown: boolean;
  /** Null when no loss is shown. */
  lossLine: string | null;
};

export type PlayedStage = {
  stageNumber: number;
  /** Null until the stage was won or lost. */
  secondsSinceEnd: number | null;
  simulation: { readonly phase: BridgePhase; readonly lossCause: LossCause | null; readonly squadCount: number };
};

export function bridgeHudStateOf({ stageNumber, secondsSinceEnd, simulation }: PlayedStage): BridgeHudState {
  const { phase, lossCause, squadCount } = simulation;
  return {
    stageNumber,
    soldierCount: squadCount,
    isDragHintShown: phase === 'waiting',
    isWinCardShown: phase === 'won' && secondsSinceEnd !== null && secondsSinceEnd >= WIN_CARD_DELAY_SECONDS,
    lossLine: phase === 'lost' && lossCause !== null ? lossLineText(lossCause) : null,
  };
}
