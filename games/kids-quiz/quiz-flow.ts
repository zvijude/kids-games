import { difficultyOfStep, LADDER } from './ladder';
import type { Round } from './quiz-round';
import type { Difficulty } from './question';

/** The beat between the touch and the reveal. */
export const SUSPENSE_MILLISECONDS = 900;
/** The praise is on the screen for most of this time. */
export const RIGHT_ANSWER_SHOWN_MILLISECONDS = 2200;
/** Long enough for the adult to read the right answer out to the child. */
export const WRONG_ANSWER_SHOWN_MILLISECONDS = 2500;
/** The fade out of a question. The animation `question-leave` in style.css takes as long. */
export const QUESTION_LEAVING_MILLISECONDS = 300;

/** Grows with the question, one for each step of the ladder. */
const PRAISE_BY_STEP: readonly string[] = [
  'יפה!',
  'יפה מאוד!',
  'כל הכבוד!',
  'מצוין!',
  'אלופים!',
  'וואו, אתם ממש טובים!',
  'איזה תותחים!',
  'מדהים!',
  'אתם גאונים!',
  'אלופי העולם!',
];

export function praiseText(stepIndex: number): string {
  return PRAISE_BY_STEP[stepIndex] ?? 'יפה!';
}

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
