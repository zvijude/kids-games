import type { Difficulty } from './question';

export type LadderStep = {
  picture: string;
  name: string;
  /** For a safe step: what the end card says when a wrong answer higher up brings the climber back to it. */
  keptText: string | null;
};

/** From the ground up: step 0 is the first question, the last one is the moon. */
export const LADDER: readonly LadderStep[] = [
  { picture: '🌷', name: 'פרח', keptText: null },
  { picture: '🌳', name: 'עץ', keptText: null },
  { picture: '🏠', name: 'גג', keptText: 'נשארתם על הגג' },
  { picture: '🐦', name: 'ציפור', keptText: null },
  { picture: '⛰️', name: 'הר', keptText: null },
  { picture: '☁️', name: 'ענן', keptText: null },
  { picture: '🌈', name: 'קשת', keptText: 'נשארתם על הקשת' },
  { picture: '✈️', name: 'מטוס', keptText: null },
  { picture: '🚀', name: 'חללית', keptText: null },
  { picture: '🌙', name: 'ירח', keptText: null },
];

export const CLIMBER_PICTURE = '🐨';

export function difficultyOfStep(stepIndex: number): Difficulty {
  if (stepIndex < 3) return 'easy';
  return stepIndex < 7 ? 'medium' : 'hard';
}

/** How many steps stay with the player who fails after answering this many right: up to the highest safe step passed. */
export function securedStepCount(rightAnswerCount: number): number {
  for (let stepCount = rightAnswerCount; stepCount > 0; stepCount -= 1) {
    if (LADDER[stepCount - 1]?.keptText != null) return stepCount;
  }
  return 0;
}
