import { describe, expect, it } from 'vitest';
import { difficultyOfStep, LADDER } from './ladder';
import { QUESTION_BANK } from './question-bank';
import type { AgeGroup, Difficulty, Question } from './question';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const AGE_GROUPS: AgeGroup[] = ['age-3-4', 'age-5-6', 'age-7-8'];
/** A child meets no question again before this many rounds of his age. */
const ROUNDS_WITHOUT_REPEAT = 10;
const MAXIMUM_QUESTION_LENGTH = 80;
const MAXIMUM_ANSWER_LENGTH = 22;
/** Emoji added to Unicode from 2019 on in this block show as an empty box on older phones. */
const TOO_NEW_EMOJI = /[\u{1FA00}-\u{1FAFF}]/u;

const ALL_QUESTIONS: Question[] = AGE_GROUPS.flatMap((ageGroup) =>
  DIFFICULTIES.flatMap((difficulty) => QUESTION_BANK[ageGroup][difficulty]),
);

function normalized(text: string): string {
  return text.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** The ids of the questions that fail a rule, so that a failure says which to fix. */
function idsFailing(isFailing: (question: Question) => boolean): string[] {
  return ALL_QUESTIONS.filter(isFailing).map((question) => question.id);
}

describe('the question bank', () => {
  it('gives every id once', () => {
    const ids = ALL_QUESTIONS.map((question) => question.id);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
  });

  it('asks no question twice', () => {
    const texts = ALL_QUESTIONS.map((question) => normalized(question.text));
    expect(idsFailing((question) => texts.filter((text) => text === normalized(question.text)).length > 1)).toEqual([]);
  });

  it('gives four different answers', () => {
    expect(
      idsFailing((question) => new Set([question.right, ...question.wrong].map(normalized)).size !== 4),
    ).toEqual([]);
  });

  it('keeps questions and answers short enough for the screen, with no Latin letters', () => {
    expect(
      idsFailing((question) => {
        const answers = [question.right, ...question.wrong];
        return (
          question.text.length > MAXIMUM_QUESTION_LENGTH ||
          answers.some((answer) => answer.length === 0 || answer.length > MAXIMUM_ANSWER_LENGTH) ||
          [question.text, ...answers].some((text) => /[A-Za-z]/.test(text))
        );
      }),
    ).toEqual([]);
  });

  it('gives the youngest a different picture for every answer', () => {
    const youngest = DIFFICULTIES.flatMap((difficulty) => QUESTION_BANK['age-3-4'][difficulty]);
    expect(youngest.filter((question) => new Set(question.pictures).size !== 4).map(({ id }) => id)).toEqual([]);
    expect(idsFailing((question) => question.pictures?.some((picture) => TOO_NEW_EMOJI.test(picture)) ?? false)).toEqual(
      [],
    );
  });

  it.each(AGE_GROUPS)('has enough questions for %s on every step of the ladder', (ageGroup) => {
    for (const difficulty of DIFFICULTIES) {
      const stepsOfDifficulty = LADDER.filter((_, stepIndex) => difficultyOfStep(stepIndex) === difficulty).length;
      expect(QUESTION_BANK[ageGroup][difficulty].length, difficulty).toBeGreaterThanOrEqual(
        stepsOfDifficulty * ROUNDS_WITHOUT_REPEAT,
      );
    }
  });
});
