import { difficultyOfStep, LADDER } from './ladder';
import type { Round } from './quiz-round';
import type { Difficulty } from './question';

/** The beat between the touch and the reveal. */
export const SUSPENSE_MILLISECONDS = 900;
export const RIGHT_ANSWER_SHOWN_MILLISECONDS = 1300;
/** Long enough for the adult to read the right answer out to the child. */
export const WRONG_ANSWER_SHOWN_MILLISECONDS = 2500;
export const LADDER_SHOWN_MILLISECONDS = 3000;

export type Sky = 'day' | 'evening' | 'night';

const SKY_BY_DIFFICULTY: Record<Difficulty, Sky> = { easy: 'day', medium: 'evening', hard: 'night' };

/** The sky darkens as the climber gets nearer to the moon. */
export function skyOfStep(stepIndex: number): Sky {
  return SKY_BY_DIFFICULTY[difficultyOfStep(stepIndex)];
}

export function rightAnswersText(round: Round): string {
  return round.rightAnswerCount === LADDER.length
    ? `עניתם נכון על כל ${LADDER.length} השאלות`
    : `עניתם נכון על ${round.rightAnswerCount} מתוך ${LADDER.length} שאלות`;
}

/** A picture of several emoji (used for counting) has to be drawn smaller to fit its tile. */
export function isLongPicture(picture: string): boolean {
  return Array.from(picture.replaceAll('️', '')).length > 2;
}
