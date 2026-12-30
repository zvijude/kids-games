import { describe, expect, it } from 'vitest';
import {
  continuationAfterStage,
  doesStageStartByItself,
  lossLineText,
  stageNumberToOpen,
  WIN_CARD_DELAY_MILLISECONDS,
} from './stage-flow';

describe('stageNumberToOpen', () => {
  it('opens the highest stage reached', () => {
    expect(stageNumberToOpen({ highestStageReached: 1 })).toBe(1);
    expect(stageNumberToOpen({ highestStageReached: 12 })).toBe(12);
  });
});

describe('doesStageStartByItself', () => {
  it('waits for a touch when the page opens and after the restart button', () => {
    expect(doesStageStartByItself('pageLoad')).toBe(false);
    expect(doesStageStartByItself('restartButton')).toBe(false);
  });

  it('goes straight on after a win and after a loss', () => {
    expect(doesStageStartByItself('previousStageWon')).toBe(true);
    expect(doesStageStartByItself('sameStageLost')).toBe(true);
  });
});

describe('continuationAfterStage', () => {
  it('moves on to the next stage three seconds after a win', () => {
    expect(continuationAfterStage(4, 'won')).toEqual({
      stageNumber: 5,
      openingReason: 'previousStageWon',
      afterMilliseconds: 3000,
    });
  });

  it('plays the same stage again a second and a half after a loss', () => {
    expect(continuationAfterStage(4, 'lost')).toEqual({
      stageNumber: 4,
      openingReason: 'sameStageLost',
      afterMilliseconds: 1500,
    });
  });

  it('leaves time to press the button of the win card before the next stage opens by itself', () => {
    expect(continuationAfterStage(1, 'won').afterMilliseconds - WIN_CARD_DELAY_MILLISECONDS).toBeGreaterThan(2000);
  });
});

describe('lossLineText', () => {
  it('says what ended the stage', () => {
    expect(lossLineText('army')).toBe('הצבא הגיע אליכם');
    expect(lossLineText('boss')).toBe('הבוס הגיע אליכם');
    expect(lossLineText('gate')).toBe('השער השאיר אתכם בלי חיילים');
  });
});
