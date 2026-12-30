export type AgeGroup = 'age-3-4' | 'age-5-6' | 'age-7-8';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type Question = {
  /** Unique across the bank. The history of seen questions is kept by it, so an id is never reused for another question. */
  id: string;
  text: string;
  right: string;
  wrong: [string, string, string];
  /** One picture per answer: the right answer's first, then the wrong ones in their order. */
  pictures?: [string, string, string, string];
};

export type QuestionsByDifficulty = Record<Difficulty, Question[]>;
