import type { Difficulty } from './question';

export type LadderStep = { picture: string; name: string };

/** From the ground up: step 0 is the first question, the last one is the moon. */
export const LADDER: readonly LadderStep[] = [
  { picture: '🌷', name: 'פרח' },
  { picture: '🌳', name: 'עץ' },
  { picture: '🏠', name: 'גג' },
  { picture: '🐦', name: 'ציפור' },
  { picture: '⛰️', name: 'הר' },
  { picture: '☁️', name: 'ענן' },
  { picture: '🌈', name: 'קשת' },
  { picture: '✈️', name: 'מטוס' },
  { picture: '🚀', name: 'חללית' },
  { picture: '🌙', name: 'ירח' },
];

export const CLIMBER_PICTURE = '🐨';

export function difficultyOfStep(stepIndex: number): Difficulty {
  if (stepIndex < 3) return 'easy';
  return stepIndex < 7 ? 'medium' : 'hard';
}
