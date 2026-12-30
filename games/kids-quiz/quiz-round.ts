import { difficultyOfStep, LADDER, securedStepCount } from './ladder';
import { shuffled, type RandomSource, type RoundQuestions } from './question-picking';
import type { Question } from './question';

export type Lifeline = 'removeTwo' | 'balloon' | 'swap';

/**
 * choosing: the answers can be touched. locked: the answer is final and not yet revealed.
 * right / wrong: revealed. A wrong answer ends the round; a right one on the last step wins it.
 */
export type RoundPhase = 'choosing' | 'locked' | 'right' | 'wrong';

export type Round = {
  roundQuestions: RoundQuestions;
  stepIndex: number;
  /** What stands in each of the four places on the screen: 0 is the right answer, 1 to 3 the wrong ones. */
  answerIndexBySlot: number[];
  selectedSlot: number | null;
  removedSlots: number[];
  usedLifelines: Lifeline[];
  isBalloonInflated: boolean;
  phase: RoundPhase;
};

const RIGHT_ANSWER_INDEX = 0;

function shuffledAnswerIndexes(random: RandomSource): number[] {
  return shuffled([0, 1, 2, 3], random);
}

export function startRound(roundQuestions: RoundQuestions, random: RandomSource): Round {
  return {
    roundQuestions,
    stepIndex: 0,
    answerIndexBySlot: shuffledAnswerIndexes(random),
    selectedSlot: null,
    removedSlots: [],
    usedLifelines: [],
    isBalloonInflated: false,
    phase: 'choosing',
  };
}

export function currentQuestion(round: Round): Question {
  const question = round.roundQuestions.questions[round.stepIndex];
  if (question === undefined) throw new Error(`No question for step ${round.stepIndex}`);
  return question;
}

export type ShownAnswer = { text: string; picture: string | null };

export function answerInSlot(round: Round, slot: number): ShownAnswer {
  const question = currentQuestion(round);
  const answerIndex = round.answerIndexBySlot[slot] ?? RIGHT_ANSWER_INDEX;
  return {
    text: [question.right, ...question.wrong][answerIndex] ?? question.right,
    picture: question.pictures?.[answerIndex] ?? null,
  };
}

export function rightSlot(round: Round): number {
  return round.answerIndexBySlot.indexOf(RIGHT_ANSWER_INDEX);
}

export function selectAnswer(round: Round, slot: number): Round {
  if (round.phase !== 'choosing' || round.removedSlots.includes(slot)) return round;
  return { ...round, selectedSlot: slot };
}

export function lockAnswer(round: Round): Round {
  if (round.phase !== 'choosing' || round.selectedSlot === null) return round;
  return { ...round, phase: 'locked' };
}

/** With the balloon inflated a wrong answer is taken off the screen and the player chooses again. */
export function revealAnswer(round: Round): Round {
  if (round.phase !== 'locked' || round.selectedSlot === null) return round;
  if (round.selectedSlot === rightSlot(round)) return { ...round, phase: 'right' };
  if (!round.isBalloonInflated) return { ...round, phase: 'wrong' };
  return {
    ...round,
    phase: 'choosing',
    isBalloonInflated: false,
    removedSlots: [...round.removedSlots, round.selectedSlot],
    selectedSlot: null,
  };
}

export function isRoundWon(round: Round): boolean {
  return round.phase === 'right' && round.stepIndex === LADDER.length - 1;
}

/** The steps that are the player's when the round is over: all of them after a win, the last safe one after a loss. */
export function keptStepCount(round: Round): number {
  return isRoundWon(round) ? LADDER.length : securedStepCount(round.stepIndex);
}

export function nextStep(round: Round, random: RandomSource): Round {
  if (round.phase !== 'right' || isRoundWon(round)) return round;
  return {
    ...round,
    stepIndex: round.stepIndex + 1,
    answerIndexBySlot: shuffledAnswerIndexes(random),
    selectedSlot: null,
    removedSlots: [],
    isBalloonInflated: false,
    phase: 'choosing',
  };
}

export function canUseLifeline(round: Round, lifeline: Lifeline): boolean {
  if (round.phase !== 'choosing' || round.usedLifelines.includes(lifeline)) return false;
  // With two answers left, removing would leave only the right one.
  return lifeline !== 'removeTwo' || round.removedSlots.length < 2;
}

export function useLifeline(round: Round, lifeline: Lifeline, random: RandomSource): Round {
  if (!canUseLifeline(round, lifeline)) return round;
  const usedLifelines = [...round.usedLifelines, lifeline];
  switch (lifeline) {
    case 'balloon':
      return { ...round, usedLifelines, isBalloonInflated: true };
    case 'removeTwo': {
      const wrongSlotsOnScreen = [0, 1, 2, 3].filter(
        (slot) => slot !== rightSlot(round) && !round.removedSlots.includes(slot),
      );
      const newlyRemoved = shuffled(wrongSlotsOnScreen, random).slice(0, 2 - round.removedSlots.length);
      const removedSlots = [...round.removedSlots, ...newlyRemoved];
      const selectedSlot =
        round.selectedSlot === null || removedSlots.includes(round.selectedSlot) ? null : round.selectedSlot;
      return { ...round, usedLifelines, removedSlots, selectedSlot };
    }
    case 'swap': {
      const questions = [...round.roundQuestions.questions];
      questions[round.stepIndex] = round.roundQuestions.spareQuestions[difficultyOfStep(round.stepIndex)];
      return {
        ...round,
        usedLifelines,
        roundQuestions: { ...round.roundQuestions, questions },
        answerIndexBySlot: shuffledAnswerIndexes(random),
        selectedSlot: null,
        removedSlots: [],
      };
    }
  }
}
