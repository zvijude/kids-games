import { describe, expect, it } from 'vitest';
import {
  continuationAfterStage,
  doesStageStartByItself,
  lossLineText,
  pickLayoutSeed,
  stageNumberToOpen,
  WIN_CARD_DELAY_SECONDS,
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
      afterSeconds: 3,
    });
  });

  it('plays the same stage again two seconds after a loss', () => {
    expect(continuationAfterStage(4, 'lost')).toEqual({
      stageNumber: 4,
      openingReason: 'sameStageLost',
      afterSeconds: 2,
    });
  });

  it('leaves time to press the button of the win card before the next stage opens by itself', () => {
    expect(continuationAfterStage(1, 'won').afterSeconds - WIN_CARD_DELAY_SECONDS).toBeGreaterThan(2);
  });
});

describe('lossLineText', () => {
  it('says what ended the stage', () => {
    expect(lossLineText('horde')).toBe('הזומבים הפילו את החייל');
    expect(lossLineText('boss')).toBe('הבוס הגיע אל החייל');
    expect(lossLineText('rock')).toBe('סלע פגע בחייל');
    expect(lossLineText('charge')).toBe('הבוס השועט פגע בחייל');
  });
});

describe('pickLayoutSeed', () => {
  it('gives only the seeds from 1 to 20', () => {
    expect(pickLayoutSeed(() => 0)).toBe(1);
    expect(pickLayoutSeed(() => 0.5)).toBe(11);
    expect(pickLayoutSeed(() => 0.999999)).toBe(20);
  });
});
