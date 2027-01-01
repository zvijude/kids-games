import { LEVELS_61_TO_65 } from './levels-61-to-65';
import {
  pointsThrough,
  registerOpeningBeeLevelTests,
  tracedUntilInkRunsOut,
  type OpeningBeeLevelSolution,
} from './strong-bee-level-tests';

// Same order as LEVELS_61_TO_65.
const LEVEL_SOLUTIONS: OpeningBeeLevelSolution[] = [
  // 61: a sling under the island with an arm along each bank up to the cliff.
  {
    solutionStroke: pointsThrough([{ x: 1.15, y: 5.54 }, { x: 2.5, y: 6.3 }, { x: 3.3, y: 6.35 }, { x: 3.3, y: 8.2 }, { x: 5.7, y: 8.2 }, { x: 5.7, y: 6.35 }, { x: 6.5, y: 6.3 }, { x: 7.85, y: 5.54 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 1.5, y: 5.74 }, { x: 2.5, y: 6.3 }, { x: 3.3, y: 6.35 }, { x: 3.3, y: 8.2 }, { x: 5.7, y: 8.2 }, { x: 5.7, y: 6.35 }, { x: 6.5, y: 6.3 }, { x: 7.5, y: 5.74 }]),
    lazyStrokes: [
      { name: 'lid over the island from bank to bank', stroke: pointsThrough([{ x: 1.5, y: 5.7 }, { x: 3.6, y: 5.45 }, { x: 5.4, y: 5.45 }, { x: 7.5, y: 5.7 }]) },
      { name: 'heavy lid over the island from bank to bank', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 1.5, y: 5.7 }, { x: 3.6, y: 5.45 }, { x: 5.4, y: 5.45 }, { x: 7.5, y: 5.7 }])) },
      { name: 'lid over the island from cliff to cliff', stroke: pointsThrough([{ x: 1.15, y: 5.54 }, { x: 2.5, y: 6.3 }, { x: 3.5, y: 5.4 }, { x: 5.5, y: 5.4 }, { x: 6.5, y: 6.3 }, { x: 7.85, y: 5.54 }]) },
      { name: 'sling with arms that end at the rims of the shaft', stroke: pointsThrough([{ x: 2.5, y: 6.3 }, { x: 3.3, y: 6.35 }, { x: 3.3, y: 8.2 }, { x: 5.7, y: 8.2 }, { x: 5.7, y: 6.35 }, { x: 6.5, y: 6.3 }]) },
      { name: 'sling with arms that end in the middle of the banks', stroke: pointsThrough([{ x: 1.9, y: 5.96 }, { x: 2.5, y: 6.3 }, { x: 3.3, y: 6.35 }, { x: 3.3, y: 8.2 }, { x: 5.7, y: 8.2 }, { x: 5.7, y: 6.35 }, { x: 6.5, y: 6.3 }, { x: 7.1, y: 5.96 }]) },
      { name: 'the solution without its right arm', stroke: pointsThrough([{ x: 1.15, y: 5.54 }, { x: 2.5, y: 6.3 }, { x: 3.3, y: 6.35 }, { x: 3.3, y: 8.2 }, { x: 5.7, y: 8.2 }, { x: 5.7, y: 6.35 }, { x: 6.5, y: 6.3 }]) },
      { name: 'the solution without its left arm', stroke: pointsThrough([{ x: 2.5, y: 6.3 }, { x: 3.3, y: 6.35 }, { x: 3.3, y: 8.2 }, { x: 5.7, y: 8.2 }, { x: 5.7, y: 6.35 }, { x: 6.5, y: 6.3 }, { x: 7.85, y: 5.54 }]) },
      { name: 'heavy sling with arms that end short of the cliffs', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 1.4, y: 5.68 }, { x: 2.5, y: 6.3 }, { x: 3.3, y: 6.35 }, { x: 3.3, y: 8.2 }, { x: 5.7, y: 8.2 }, { x: 5.7, y: 6.35 }, { x: 6.5, y: 6.3 }, { x: 7.6, y: 5.68 }])) },
    ],
  },
];

registerOpeningBeeLevelTests(LEVELS_61_TO_65, 61, LEVEL_SOLUTIONS);
