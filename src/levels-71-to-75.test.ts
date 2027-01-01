import { LEVELS_71_TO_75 } from './levels-71-to-75';
import {
  pointsThrough,
  registerOpeningBeeLevelTests,
  tracedUntilInkRunsOut,
  type OpeningBeeLevelSolution,
} from './strong-bee-level-tests';

// Same order as LEVELS_71_TO_75.
const LEVEL_SOLUTIONS: OpeningBeeLevelSolution[] = [
  // 71: a hat on the horns with a hook under each edge of the slab.
  {
    solutionStroke: pointsThrough([{ x: 3.55, y: 8.05 }, { x: 2.25, y: 8.05 }, { x: 2.25, y: 5.25 }, { x: 6.75, y: 5.25 }, { x: 6.75, y: 8.05 }, { x: 5.45, y: 8.05 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 3.55, y: 8.05 }, { x: 2.25, y: 8.05 }, { x: 2.25, y: 5.25 }, { x: 6.75, y: 5.25 }, { x: 6.75, y: 9.55 }]),
    lazyStrokes: [
      { name: 'hat with a hook on the left', stroke: pointsThrough([{ x: 3.55, y: 8.05 }, { x: 2.25, y: 8.05 }, { x: 2.25, y: 5.25 }, { x: 6.75, y: 5.25 }, { x: 6.75, y: 8.05 }]) },
      { name: 'heavy hat with a hook on the left', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 3.55, y: 8.05 }, { x: 2.25, y: 8.05 }, { x: 2.25, y: 5.25 }, { x: 6.75, y: 5.25 }, { x: 6.75, y: 8.05 }])) },
      { name: 'hat with two hooks too short to reach under the slab', stroke: pointsThrough([{ x: 2.6, y: 8.05 }, { x: 2.25, y: 8.05 }, { x: 2.25, y: 5.25 }, { x: 6.75, y: 5.25 }, { x: 6.75, y: 8.05 }, { x: 6.4, y: 8.05 }]) },
      { name: 'hat with long straight legs', stroke: pointsThrough([{ x: 2.25, y: 9.55 }, { x: 2.25, y: 5.25 }, { x: 6.75, y: 5.25 }, { x: 6.75, y: 9.55 }]) },
      { name: 'heavy hat with straight legs', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.25, y: 8.05 }, { x: 2.25, y: 5.25 }, { x: 6.75, y: 5.25 }, { x: 6.75, y: 8.05 }])) },
      { name: 'hat with feet that turn outward', stroke: pointsThrough([{ x: 1.05, y: 8.05 }, { x: 2.25, y: 8.05 }, { x: 2.25, y: 5.25 }, { x: 6.75, y: 5.25 }, { x: 6.75, y: 8.05 }, { x: 7.95, y: 8.05 }]) },
      { name: 'cradle under the slab with sides up to the horns', stroke: pointsThrough([{ x: 2.25, y: 5.25 }, { x: 2.25, y: 8.05 }, { x: 6.75, y: 8.05 }, { x: 6.75, y: 5.25 }]) },
      { name: 'lid on the horns', stroke: pointsThrough([{ x: 2.55, y: 5.3 }, { x: 6.45, y: 5.3 }]) },
    ],
  },
  // 72: a bar on the banks of the mouth, a stem through it, and a foot under the roof past the chimney.
  {
    solutionStroke: pointsThrough([{ x: 5.6, y: 6.05 }, { x: 1, y: 6.05 }, { x: 3.1, y: 6.05 }, { x: 3.1, y: 7.95 }, { x: 0.45, y: 7.95 }, { x: 8.8, y: 7.95 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 5.6, y: 6.05 }, { x: 1, y: 6.05 }, { x: 3.1, y: 6.05 }, { x: 3.1, y: 7.95 }, { x: 0.45, y: 7.95 }, { x: 6.5, y: 7.95 }]),
    lazyStrokes: [
      { name: 'anchor with a foot that ends before the chimney', stroke: pointsThrough([{ x: 5.6, y: 6.05 }, { x: 1, y: 6.05 }, { x: 3.1, y: 6.05 }, { x: 3.1, y: 7.95 }, { x: 0.45, y: 7.95 }, { x: 5.6, y: 7.95 }]) },
      { name: 'heavy anchor with a foot that ends before the chimney', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 5.6, y: 6.05 }, { x: 1, y: 6.05 }, { x: 3.1, y: 6.05 }, { x: 3.1, y: 7.95 }, { x: 0.45, y: 7.95 }, { x: 5.6, y: 7.95 }])) },
      { name: 'anchor with a foot only to the right', stroke: pointsThrough([{ x: 5.6, y: 6.05 }, { x: 1, y: 6.05 }, { x: 3.1, y: 6.05 }, { x: 3.1, y: 7.95 }, { x: 8.8, y: 7.95 }]) },
      { name: 'anchor with a stem along the left bank and a foot into the chimney', stroke: pointsThrough([{ x: 5.6, y: 6.05 }, { x: 0.7, y: 6.05 }, { x: 2.2, y: 6.05 }, { x: 2.2, y: 7.95 }, { x: 0.45, y: 7.95 }, { x: 6.5, y: 7.95 }]) },
      { name: 'anchor with a foot that fits inside the mouth', stroke: pointsThrough([{ x: 5.6, y: 6.05 }, { x: 1, y: 6.05 }, { x: 3.1, y: 6.05 }, { x: 3.1, y: 7.95 }, { x: 2.1, y: 7.95 }, { x: 4.2, y: 7.95 }]) },
      { name: 'line across the cavern under the roof', stroke: pointsThrough([{ x: 0.2, y: 8 }, { x: 8.8, y: 8 }]) },
      { name: 'lid on the mouth', stroke: pointsThrough([{ x: 0.5, y: 5.95 }, { x: 5.5, y: 5.95 }]) },
    ],
  },
  // 73: a curtain from the brow into the trough, folded in under the rock between the two caves.
  {
    solutionStroke: pointsThrough([{ x: 1.2, y: 2.9 }, { x: 4.45, y: 2.9 }, { x: 4.45, y: 8.4 }, { x: 2.8, y: 8.4 }, { x: 2.8, y: 8.8 }, { x: 4.45, y: 8.8 }, { x: 4.45, y: 12.1 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 1.25, y: 5.5 }, { x: 4.45, y: 5.5 }, { x: 4.45, y: 11.95 }]),
    lazyStrokes: [
      { name: 'curtain from the brow', stroke: pointsThrough([{ x: 1.2, y: 2.9 }, { x: 4.45, y: 2.9 }, { x: 4.45, y: 12.1 }]) },
      { name: 'heavy curtain from the brow', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 1.2, y: 2.9 }, { x: 4.45, y: 2.9 }, { x: 4.45, y: 12.1 }])) },
      { name: 'the solution with its fold in the middle of the lower cave', stroke: pointsThrough([{ x: 1.2, y: 2.9 }, { x: 4.45, y: 2.9 }, { x: 4.45, y: 9 }, { x: 2.8, y: 9 }, { x: 2.8, y: 9.4 }, { x: 4.45, y: 9.4 }, { x: 4.45, y: 12.1 }]) },
      { name: 'the solution with its fold on the floor of the lower cave', stroke: pointsThrough([{ x: 1.2, y: 2.9 }, { x: 4.45, y: 2.9 }, { x: 4.45, y: 9.6 }, { x: 2.8, y: 9.6 }, { x: 2.8, y: 10 }, { x: 4.45, y: 10 }, { x: 4.45, y: 12.1 }]) },
      { name: 'curtain with its foot on the floor of the lower cave', stroke: pointsThrough([{ x: 1.2, y: 2.9 }, { x: 4.45, y: 2.9 }, { x: 4.45, y: 10.1 }, { x: 2.6, y: 10.1 }]) },
      { name: 'curtain from a short arm under the roof of the upper cave', stroke: pointsThrough([{ x: 2.8, y: 5.35 }, { x: 4.45, y: 5.35 }, { x: 4.45, y: 12.1 }]) },
      { name: 'curtain from an arm that ends over the upper pet', stroke: pointsThrough([{ x: 2, y: 5.5 }, { x: 4.45, y: 5.5 }, { x: 4.45, y: 12.1 }]) },
      { name: 'cover of the lower cave alone', stroke: pointsThrough([{ x: 2.8, y: 8.4 }, { x: 4.45, y: 8.4 }, { x: 4.45, y: 12.1 }]) },
    ],
  },
  // 74: a lid on the roof of the cave, a leg in front of its mouth, and a latch back under its floor.
  {
    solutionStroke: pointsThrough([{ x: 8, y: 5.4 }, { x: 4.25, y: 5.55 }, { x: 4.25, y: 6.7 }, { x: 4.55, y: 8.8 }, { x: 4.55, y: 10.25 }, { x: 7, y: 10.25 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 8, y: 5.4 }, { x: 3.6, y: 4.7 }, { x: 2.5, y: 4.7 }, { x: 3.6, y: 4.7 }, { x: 4.65, y: 5.45 }, { x: 4.65, y: 7 }, { x: 6.7, y: 7 }, { x: 4.25, y: 7 }]),
    lazyStrokes: [
      { name: 'lid with a leg and no latch', stroke: pointsThrough([{ x: 8, y: 5.4 }, { x: 4.25, y: 5.55 }, { x: 4.25, y: 6.7 }, { x: 4.55, y: 8.8 }, { x: 4.55, y: 10.25 }]) },
      { name: 'heavy lid with a leg and no latch', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 8, y: 5.4 }, { x: 4.25, y: 5.55 }, { x: 4.25, y: 6.7 }, { x: 4.55, y: 8.8 }, { x: 4.55, y: 10.25 }])) },
      { name: 'lid with a long leg and no latch', stroke: pointsThrough([{ x: 8, y: 5.4 }, { x: 4.25, y: 5.55 }, { x: 4.25, y: 6.7 }, { x: 4.55, y: 8.8 }, { x: 4.55, y: 11.45 }]) },
      { name: 'the solution with its latch under the hanging rock', stroke: pointsThrough([{ x: 8, y: 5.4 }, { x: 4.25, y: 5.55 }, { x: 4.25, y: 6.7 }, { x: 4.55, y: 8.8 }, { x: 4.55, y: 10.25 }, { x: 2, y: 10.25 }]) },
      { name: 'leg and latch with no lid', stroke: pointsThrough([{ x: 4.25, y: 6.7 }, { x: 4.55, y: 8.8 }, { x: 4.55, y: 10.25 }, { x: 7, y: 10.25 }]) },
      { name: 'lid with a leg that stands on the floor of the cave', stroke: pointsThrough([{ x: 8, y: 5.4 }, { x: 4.25, y: 5.55 }, { x: 4.25, y: 6.7 }, { x: 5.2, y: 8.5 }]) },
      { name: 'lid from the cave to the top of the hanging rock', stroke: pointsThrough([{ x: 8.5, y: 5.1 }, { x: 7.2, y: 5.5 }, { x: 4.2, y: 5.5 }, { x: 3.6, y: 4.7 }, { x: 2.7, y: 4.7 }]) },
      { name: 'heavy lid from the cave to the top of the hanging rock', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 8.5, y: 5.1 }, { x: 7.2, y: 5.5 }, { x: 4.2, y: 5.5 }, { x: 3.6, y: 4.7 }, { x: 2.7, y: 4.7 }])) },
    ],
  },
  // 75: a line from the right bank over the pit, under the stone, and over the chimney to the bank behind it.
  {
    solutionStroke: pointsThrough([{ x: 8.6, y: 6.65 }, { x: 7.5, y: 6.65 }, { x: 5, y: 7.25 }, { x: 2.2, y: 7.25 }, { x: 0.9, y: 6.65 }, { x: 0.35, y: 6.65 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 8.6, y: 6.7 }, { x: 7.5, y: 6.7 }, { x: 5, y: 7.2 }, { x: 2.2, y: 7.2 }, { x: 1.35, y: 7 }]),
    lazyStrokes: [
      { name: 'line that ends in the middle of the chimney', stroke: pointsThrough([{ x: 8.6, y: 6.65 }, { x: 7.5, y: 6.65 }, { x: 5, y: 7.2 }, { x: 2.2, y: 7.2 }, { x: 1.5, y: 7.1 }]) },
      { name: 'line that ends at the edge of the chimney', stroke: pointsThrough([{ x: 8.6, y: 6.65 }, { x: 7.5, y: 6.65 }, { x: 5, y: 7.2 }, { x: 2.2, y: 7.2 }]) },
      { name: 'heavy line that ends at the edge of the chimney', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 8.6, y: 6.65 }, { x: 7.5, y: 6.65 }, { x: 5, y: 7.2 }, { x: 2.2, y: 7.2 }])) },
      { name: 'the solution from the edge of the right bank', stroke: pointsThrough([{ x: 7.6, y: 6.65 }, { x: 5, y: 7.25 }, { x: 2.2, y: 7.25 }, { x: 0.9, y: 6.65 }, { x: 0.35, y: 6.65 }]) },
      { name: 'lid on the pit with its end under the stone', stroke: pointsThrough([{ x: 8.6, y: 6.7 }, { x: 7.5, y: 6.7 }, { x: 5, y: 7.2 }, { x: 4.2, y: 7.2 }]) },
      { name: 'lid on the chimney with its end under the stone', stroke: pointsThrough([{ x: 5.4, y: 7.2 }, { x: 2.2, y: 7.2 }, { x: 0.9, y: 6.65 }, { x: 0.5, y: 6.65 }]) },
    ],
  },
];

registerOpeningBeeLevelTests(LEVELS_71_TO_75, 71, LEVEL_SOLUTIONS);
