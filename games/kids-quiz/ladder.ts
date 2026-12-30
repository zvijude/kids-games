import type { Difficulty } from './question';

/** One step for each question, from the ground up to the moon: the picture in the corner of the question screen. */
export const LADDER: readonly string[] = ['🌷', '🌳', '🏠', '🐦', '⛰️', '☁️', '🌈', '✈️', '🚀', '🌙'];

export const CLIMBER_PICTURE = '🐨';

export function difficultyOfStep(stepIndex: number): Difficulty {
  if (stepIndex < 3) return 'easy';
  return stepIndex < 7 ? 'medium' : 'hard';
}
