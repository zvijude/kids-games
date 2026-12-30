import { difficultyOfStep, LADDER } from './ladder';
import type { Difficulty, Question, QuestionsByDifficulty } from './question';

/** Returns a number from 0 up to (not including) 1, like Math.random. Passed in so that tests decide it. */
export type RandomSource = () => number;

export type RoundQuestions = {
  /** One per step of the ladder, from the ground up. */
  questions: Question[];
  /** What the swap lifeline puts in place of a question, by the difficulty of its step. */
  spareQuestions: Record<Difficulty, Question>;
};

export function shuffled<Item>(items: readonly Item[], random: RandomSource): Item[] {
  return items
    .map((item) => ({ item, order: random() }))
    .sort((first, second) => first.order - second.order)
    .map(({ item }) => item);
}

/** Questions never shown come first in a random order, then the shown ones, the longest ago first. */
function freshestFirst(pool: readonly Question[], seenIds: readonly string[], random: RandomSource): Question[] {
  const seenPositionById = new Map(seenIds.map((id, position) => [id, position]));
  const positionOf = (question: Question) => seenPositionById.get(question.id) ?? -1;
  return shuffled(pool, random).sort((first, second) => positionOf(first) - positionOf(second));
}

/** seenIds is ordered from the question shown longest ago to the one shown last. */
export function pickRoundQuestions(
  bank: QuestionsByDifficulty,
  seenIds: readonly string[],
  random: RandomSource,
): RoundQuestions {
  const queues: Record<Difficulty, Question[]> = {
    easy: freshestFirst(bank.easy, seenIds, random),
    medium: freshestFirst(bank.medium, seenIds, random),
    hard: freshestFirst(bank.hard, seenIds, random),
  };
  const takeNext = (difficulty: Difficulty): Question => {
    const question = queues[difficulty].shift();
    if (question === undefined) throw new Error(`The question bank has too few ${difficulty} questions for a round`);
    return question;
  };
  const questions = LADDER.map((_, stepIndex) => takeNext(difficultyOfStep(stepIndex)));
  return {
    questions,
    spareQuestions: { easy: takeNext('easy'), medium: takeNext('medium'), hard: takeNext('hard') },
  };
}
