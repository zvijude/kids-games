import type { LevelDefinition } from './level-definitions';
import { LEVELS_1_TO_10 } from './levels-1-to-10';
import { LEVELS_11_TO_20 } from './levels-11-to-20';

export const LEVEL_DEFINITIONS: LevelDefinition[] = [...LEVELS_1_TO_10, ...LEVELS_11_TO_20];
