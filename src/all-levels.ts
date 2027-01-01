import type { LevelDefinition } from './level-definitions';
import { LEVELS_1_TO_10 } from './levels-1-to-10';
import { LEVELS_11_TO_20 } from './levels-11-to-20';
import { LEVELS_21_TO_25 } from './levels-21-to-25';
import { LEVELS_26_TO_30 } from './levels-26-to-30';
import { LEVELS_31_TO_35 } from './levels-31-to-35';
import { LEVELS_36_TO_40 } from './levels-36-to-40';
import { LEVELS_41_TO_45 } from './levels-41-to-45';
import { LEVELS_46_TO_50 } from './levels-46-to-50';
import { LEVELS_51_TO_55 } from './levels-51-to-55';
import { LEVELS_56_TO_60 } from './levels-56-to-60';
import { LEVELS_61_TO_65 } from './levels-61-to-65';
import { LEVELS_66_TO_70 } from './levels-66-to-70';
import { LEVELS_71_TO_75 } from './levels-71-to-75';
import { LEVELS_76_TO_80 } from './levels-76-to-80';

// One entry per level file, in the order of the game. firstLevelNumber is the number the player sees on the first
// level of a full game; the level pictures are named by it, so a picture keeps its name while an earlier file is
// still being filled.
export const LEVEL_RANGES: { firstLevelNumber: number; levelDefinitions: LevelDefinition[] }[] = [
  { firstLevelNumber: 1, levelDefinitions: LEVELS_1_TO_10 },
  { firstLevelNumber: 11, levelDefinitions: LEVELS_11_TO_20 },
  { firstLevelNumber: 21, levelDefinitions: LEVELS_21_TO_25 },
  { firstLevelNumber: 26, levelDefinitions: LEVELS_26_TO_30 },
  { firstLevelNumber: 31, levelDefinitions: LEVELS_31_TO_35 },
  { firstLevelNumber: 36, levelDefinitions: LEVELS_36_TO_40 },
  { firstLevelNumber: 41, levelDefinitions: LEVELS_41_TO_45 },
  { firstLevelNumber: 46, levelDefinitions: LEVELS_46_TO_50 },
  { firstLevelNumber: 51, levelDefinitions: LEVELS_51_TO_55 },
  { firstLevelNumber: 56, levelDefinitions: LEVELS_56_TO_60 },
  { firstLevelNumber: 61, levelDefinitions: LEVELS_61_TO_65 },
  { firstLevelNumber: 66, levelDefinitions: LEVELS_66_TO_70 },
  { firstLevelNumber: 71, levelDefinitions: LEVELS_71_TO_75 },
  { firstLevelNumber: 76, levelDefinitions: LEVELS_76_TO_80 },
];

export const LEVEL_DEFINITIONS: LevelDefinition[] = LEVEL_RANGES.flatMap(({ levelDefinitions }) => levelDefinitions);
