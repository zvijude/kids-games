import type { AgeGroup, QuestionsByDifficulty } from './question';
import { QUESTIONS_AGE_3_4 } from './questions-age-3-4';
import { QUESTIONS_AGE_5_6 } from './questions-age-5-6';
import { QUESTIONS_AGE_7_8 } from './questions-age-7-8';

export const QUESTION_BANK: Record<AgeGroup, QuestionsByDifficulty> = {
  'age-3-4': QUESTIONS_AGE_3_4,
  'age-5-6': QUESTIONS_AGE_5_6,
  'age-7-8': QUESTIONS_AGE_7_8,
};
