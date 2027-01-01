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
  // 62: a bar from the pocket under the left rim, across the chimney, up to the right cliff.
  {
    solutionStroke: pointsThrough([{ x: 0.7, y: 7.82 }, { x: 8.1, y: 7.82 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 0.7, y: 7.82 }, { x: 6.8, y: 7.82 }]),
    lazyStrokes: [
      { name: 'bar that ends at the edge of the tower', stroke: pointsThrough([{ x: 0.7, y: 7.82 }, { x: 6.4, y: 7.82 }]) },
      { name: 'heavy bar that ends in the chimney', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 0.7, y: 7.82 }, { x: 7.2, y: 7.82 }])) },
      { name: 'bar on the ledges that is not under the rim and ends in the chimney', stroke: pointsThrough([{ x: 1.8, y: 7.82 }, { x: 7.2, y: 7.82 }]) },
      { name: 'plug in the wide mouth', stroke: pointsThrough([{ x: 1.6, y: 7.7 }, { x: 4.9, y: 7.7 }]) },
      { name: 'lid over the rim, the tower and the chimney', stroke: pointsThrough([{ x: 0.5, y: 5.1 }, { x: 4, y: 5.2 }, { x: 5.8, y: 4.15 }, { x: 8.1, y: 4.15 }]) },
      { name: 'heavy lid over the rim, the tower and the chimney', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 0.5, y: 5.1 }, { x: 4, y: 5.2 }, { x: 5.8, y: 4.15 }, { x: 8.1, y: 4.15 }])) },
      { name: 'line across the cavern over the pet', stroke: pointsThrough([{ x: 0.3, y: 10.4 }, { x: 8.7, y: 10.4 }]) },
    ],
  },
  // 63: a curtain that hangs from the slot over the mouth of the cave and ends deep in the crack of the ground.
  {
    solutionStroke: pointsThrough([{ x: 2.8, y: 5.35 }, { x: 4.75, y: 5.35 }, { x: 4.75, y: 13 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 2.9, y: 5.35 }, { x: 4.65, y: 5.35 }, { x: 4.65, y: 11.35 }]),
    lazyStrokes: [
      { name: 'heavy curtain that ends at the ground', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.6, y: 5.35 }, { x: 4.75, y: 5.35 }, { x: 4.75, y: 11.35 }])) },
      { name: 'curtain that ends a meter above the ground', stroke: pointsThrough([{ x: 2.6, y: 5.35 }, { x: 4.75, y: 5.35 }, { x: 4.75, y: 10.5 }]) },
      { name: 'post in the crack with no arm in the slot', stroke: pointsThrough([{ x: 4.75, y: 5 }, { x: 4.75, y: 13 }]) },
      { name: 'heavy post in the crack with no arm in the slot', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 4.75, y: 5 }, { x: 4.75, y: 13 }])) },
      { name: 'post on the ground outside', stroke: pointsThrough([{ x: 5.6, y: 5.5 }, { x: 5.6, y: 11.2 }]) },
      { name: 'post inside the cave', stroke: pointsThrough([{ x: 3.4, y: 6.7 }, { x: 3.4, y: 11.2 }]) },
      { name: 'curtain that stands on the ground outside the crack', stroke: pointsThrough([{ x: 2.6, y: 5.35 }, { x: 4.75, y: 5.35 }, { x: 5.6, y: 6.5 }, { x: 5.6, y: 11.2 }]) },
      { name: 'fence around the shelf', stroke: pointsThrough([{ x: 0.6, y: 7.9 }, { x: 2.7, y: 7.9 }, { x: 2.7, y: 11.2 }]) },
    ],
  },
  // 64: a bar from the slot under the ledge of the pet, over the canyon and up the slope into the niche on the right.
  {
    solutionStroke: pointsThrough([{ x: 0.7, y: 7.75 }, { x: 6.2, y: 7.75 }, { x: 7.55, y: 6.55 }, { x: 8.35, y: 6.5 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 0.7, y: 7.75 }, { x: 6.3, y: 7.75 }]),
    lazyStrokes: [
      { name: 'bar that ends at the edge of the right floor', stroke: pointsThrough([{ x: 0.7, y: 7.75 }, { x: 5.7, y: 7.75 }]) },
      { name: 'bar that ends half way up the slope', stroke: pointsThrough([{ x: 0.7, y: 7.75 }, { x: 6.2, y: 7.75 }, { x: 6.9, y: 7.15 }]) },
      { name: 'heavy bar from the slot to the right floor', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 0.7, y: 7.75 }, { x: 6.3, y: 7.75 }])) },
      { name: 'bar from the edge of the slot to the right floor', stroke: pointsThrough([{ x: 1.3, y: 7.75 }, { x: 6.3, y: 7.75 }]) },
      { name: 'line over the gaps above, from the ledge to the niche', stroke: pointsThrough([{ x: 3, y: 5.2 }, { x: 5.4, y: 4.8 }, { x: 6.7, y: 6.3 }, { x: 8.3, y: 6.45 }]) },
      { name: 'lid on the pit of the lifting hive', stroke: pointsThrough([{ x: 3.1, y: 13.1 }, { x: 6.1, y: 13.1 }]) },
      { name: 'roof that stands around the pit of the lifting hive', stroke: pointsThrough([{ x: 2.8, y: 13 }, { x: 2.8, y: 11.8 }, { x: 6.2, y: 11.8 }, { x: 6.2, y: 13.1 }]) },
      { name: 'line across the canyon over both hives', stroke: pointsThrough([{ x: 2.1, y: 10.5 }, { x: 8.3, y: 10.5 }]) },
    ],
  },
  // 65: a bar from the pocket on the right to the burrow, with a leg that goes down into it.
  {
    solutionStroke: pointsThrough([{ x: 8.45, y: 6.48 }, { x: 2.38, y: 6.48 }, { x: 2.38, y: 9.3 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 8.35, y: 6.48 }, { x: 1.3, y: 6.48 }]),
    lazyStrokes: [
      { name: 'bar that ends before the burrow', stroke: pointsThrough([{ x: 8.35, y: 6.42 }, { x: 3.1, y: 6.42 }]) },
      { name: 'bar that ends right after the burrow', stroke: pointsThrough([{ x: 8.35, y: 6.42 }, { x: 1.7, y: 6.42 }]) },
      { name: 'heavy bar over the burrow', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 8.35, y: 6.42 }, { x: 1.5, y: 6.42 }])) },
      { name: 'bar over the burrow that is not under the rim', stroke: pointsThrough([{ x: 7, y: 6.42 }, { x: 1.5, y: 6.42 }]) },
      { name: 'the solution from the edge of the right ledge', stroke: pointsThrough([{ x: 6.5, y: 6.42 }, { x: 2.38, y: 6.42 }, { x: 2.38, y: 9.3 }]) },
      { name: 'leg in the burrow alone', stroke: pointsThrough([{ x: 2.38, y: 6.4 }, { x: 2.38, y: 9.3 }]) },
      { name: 'lid over the rim, the stone and the burrow', stroke: pointsThrough([{ x: 7.4, y: 4 }, { x: 5.3, y: 4.3 }, { x: 3.7, y: 3.4 }, { x: 2, y: 4.5 }, { x: 1.4, y: 6.4 }]) },
      { name: 'line across the cavern over the pet', stroke: pointsThrough([{ x: 0.3, y: 11.2 }, { x: 8.7, y: 11.2 }]) },
    ],
  },
];

registerOpeningBeeLevelTests(LEVELS_61_TO_65, 61, LEVEL_SOLUTIONS);
