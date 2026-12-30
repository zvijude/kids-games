import { difficultyOfStep, LADDER } from './ladder';
import { answerInSlot, isRoundWon, keptStepCount, rightSlot, type Round } from './quiz-round';
import type { Difficulty } from './question';

/** The beat between the final answer and its reveal. */
export const SUSPENSE_MILLISECONDS = 900;
export const RIGHT_ANSWER_SHOWN_MILLISECONDS = 1300;
/** Long enough for the adult to read the right answer out to the child. */
export const WRONG_ANSWER_SHOWN_MILLISECONDS = 3500;
export const LADDER_SHOWN_MILLISECONDS = 3000;

export type Sky = 'day' | 'evening' | 'night';

const SKY_BY_DIFFICULTY: Record<Difficulty, Sky> = { easy: 'day', medium: 'evening', hard: 'night' };

/** The sky darkens as the climber gets nearer to the moon. */
export function skyOfStep(stepIndex: number): Sky {
  return SKY_BY_DIFFICULTY[difficultyOfStep(stepIndex)];
}

export type EndTexts = { picture: string; title: string; lines: string[] };

export function endTexts(round: Round): EndTexts {
  if (isRoundWon(round)) {
    return { picture: '🌙', title: 'הגעתם לירח!', lines: [`עניתם נכון על כל ${LADDER.length} השאלות`] };
  }
  const keptStep = LADDER[keptStepCount(round) - 1];
  return {
    picture: keptStep?.picture ?? '🌱',
    title: 'כמעט!',
    lines: [
      `התשובה הנכונה: ${answerInSlot(round, rightSlot(round)).text}`,
      keptStep?.keptText ?? 'מתחילים שוב מהדשא',
    ],
  };
}

/** A picture of several emoji (used for counting) has to be drawn smaller to fit its tile. */
export function isLongPicture(picture: string): boolean {
  return Array.from(picture.replaceAll('️', '')).length > 2;
}
