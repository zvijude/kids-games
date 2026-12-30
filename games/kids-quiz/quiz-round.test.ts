import { describe, expect, it } from 'vitest';
import { LADDER } from './ladder';
import { pickRoundQuestions } from './question-picking';
import type { Question, QuestionsByDifficulty } from './question';
import { endTexts, isLongPicture, skyOfStep } from './quiz-flow';
import {
  answerInSlot,
  canUseLifeline,
  currentQuestion,
  isRoundWon,
  keptStepCount,
  lockAnswer,
  nextStep,
  revealAnswer,
  rightSlot,
  selectAnswer,
  startRound,
  useLifeline,
  type Round,
} from './quiz-round';
import { parseSeenQuestionIds, seenIdsWith } from './seen-questions';

/** A fixed sequence, so that every run of a test is the same. */
function randomSource(): () => number {
  let state = 1;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

function questionPool(difficulty: string, count: number): Question[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${difficulty}-${index}`,
    text: `${difficulty} ${index}`,
    right: 'right',
    wrong: ['first', 'second', 'third'],
  }));
}

const BANK: QuestionsByDifficulty = {
  easy: questionPool('easy', 12),
  medium: questionPool('medium', 15),
  hard: questionPool('hard', 12),
};

function newRound(): Round {
  const random = randomSource();
  return startRound(pickRoundQuestions(BANK, [], random), random);
}

function wrongSlot(round: Round): number {
  return [0, 1, 2, 3].find((slot) => slot !== rightSlot(round) && !round.removedSlots.includes(slot)) ?? -1;
}

function answered(round: Round, slot: number): Round {
  return revealAnswer(lockAnswer(selectAnswer(round, slot)));
}

function climbed(stepCount: number): Round {
  let round = newRound();
  for (let step = 0; step < stepCount; step += 1) round = nextStep(answered(round, rightSlot(round)), randomSource());
  return round;
}

describe('a round', () => {
  it('asks ten questions, easy then medium then hard, none twice', () => {
    const { questions, spareQuestions } = pickRoundQuestions(BANK, [], randomSource());
    expect(questions.map((question) => question.id.split('-')[0])).toEqual([
      'easy', 'easy', 'easy', 'medium', 'medium', 'medium', 'medium', 'hard', 'hard', 'hard',
    ]);
    const allIds = [...questions, ...Object.values(spareQuestions)].map((question) => question.id);
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it('brings no question again while the pool holds unseen ones', () => {
    const random = randomSource();
    let seenIds: string[] = [];
    const shownIds: string[] = [];
    for (let roundNumber = 0; roundNumber < 3; roundNumber += 1) {
      for (const question of pickRoundQuestions(BANK, seenIds, random).questions) {
        shownIds.push(question.id);
        seenIds = seenIdsWith(seenIds, question.id);
      }
    }
    expect(new Set(shownIds).size).toBe(shownIds.length);
  });

  it('brings back the question shown longest ago when all were shown', () => {
    const seenIds = [...BANK.easy, ...BANK.medium, ...BANK.hard].map((question) => question.id);
    const { questions } = pickRoundQuestions(BANK, seenIds, randomSource());
    expect(questions.slice(0, 3).map((question) => question.id)).toEqual(['easy-0', 'easy-1', 'easy-2']);
  });

  it('puts the right answer in the slot that wins', () => {
    const round = newRound();
    expect(answerInSlot(round, rightSlot(round)).text).toBe('right');
    expect(answered(round, rightSlot(round)).phase).toBe('right');
    expect(answered(round, wrongSlot(round)).phase).toBe('wrong');
  });

  it('lets the choice change until it is made final', () => {
    const round = selectAnswer(selectAnswer(newRound(), 1), 2);
    expect(round.selectedSlot).toBe(2);
    expect(selectAnswer(lockAnswer(round), 3).selectedSlot).toBe(2);
    expect(lockAnswer(newRound()).phase).toBe('choosing');
  });

  it('is won on the tenth right answer', () => {
    const last = climbed(LADDER.length - 1);
    const won = answered(last, rightSlot(last));
    expect(isRoundWon(won)).toBe(true);
    expect(keptStepCount(won)).toBe(LADDER.length);
    expect(endTexts(won).title).toBe('הגעתם לירח!');
    expect(nextStep(won, randomSource())).toBe(won);
  });

  it('keeps the highest safe step on a wrong answer', () => {
    const keptAfter = (stepCount: number) => {
      const round = climbed(stepCount);
      return keptStepCount(answered(round, wrongSlot(round)));
    };
    expect([0, 2, 3, 6, 7, 9].map(keptAfter)).toEqual([0, 0, 3, 3, 7, 7]);
    const round = climbed(4);
    expect(endTexts(answered(round, wrongSlot(round))).lines).toEqual(['התשובה הנכונה: right', 'נשארתם על הגג']);
  });
});

describe('lifelines', () => {
  it('removes two wrong answers, once', () => {
    const round = useLifeline(newRound(), 'removeTwo', randomSource());
    expect(round.removedSlots).toHaveLength(2);
    expect(round.removedSlots).not.toContain(rightSlot(round));
    expect(canUseLifeline(round, 'removeTwo')).toBe(false);
  });

  it('lets the balloon forgive one wrong answer', () => {
    const inflated = useLifeline(newRound(), 'balloon', randomSource());
    const slot = wrongSlot(inflated);
    const saved = answered(inflated, slot);
    expect(saved.phase).toBe('choosing');
    expect(saved.removedSlots).toEqual([slot]);
    expect(saved.isBalloonInflated).toBe(false);
    expect(answered(saved, wrongSlot(saved)).phase).toBe('wrong');
  });

  it('never removes down to the right answer alone', () => {
    const inflated = useLifeline(newRound(), 'balloon', randomSource());
    const saved = answered(inflated, wrongSlot(inflated));
    const removed = useLifeline(saved, 'removeTwo', randomSource());
    expect(removed.removedSlots).toHaveLength(2);
    expect(canUseLifeline(removed, 'removeTwo')).toBe(false);
  });

  it('swaps the question for another of the same difficulty', () => {
    const round = climbed(4);
    const swapped = useLifeline(round, 'swap', randomSource());
    expect(currentQuestion(swapped).id).not.toBe(currentQuestion(round).id);
    expect(currentQuestion(swapped).id).toMatch(/^medium-/);
    expect(swapped.stepIndex).toBe(4);
  });
});

describe('small decisions', () => {
  it('darkens the sky on the way up', () => {
    expect([0, 3, 7].map(skyOfStep)).toEqual(['day', 'evening', 'night']);
  });

  it('draws a counting picture small', () => {
    expect(['🐮', '⭐', '🍎🍎', '🍎🍎🍎'].map(isLongPicture)).toEqual([false, false, false, true]);
  });

  it('reads back the seen ids and drops anything else', () => {
    expect(parseSeenQuestionIds('["a","b"]')).toEqual(['a', 'b']);
    expect([null, 'x', '{}', '[1]'].map(parseSeenQuestionIds)).toEqual([[], [], [], []]);
    expect(seenIdsWith(['a', 'b'], 'a')).toEqual(['b', 'a']);
  });
});
