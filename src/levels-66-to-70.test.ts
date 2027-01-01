import { LEVELS_66_TO_70 } from './levels-66-to-70';
import {
  pointsThrough,
  registerOpeningBeeLevelTests,
  tracedUntilInkRunsOut,
  type OpeningBeeLevelSolution,
} from './strong-bee-level-tests';

// Same order as LEVELS_66_TO_70.
const LEVEL_SOLUTIONS: OpeningBeeLevelSolution[] = [
  // 66: a hat between the pet and the slab with a leg deep in each ditch.
  {
    solutionStroke: pointsThrough([{ x: 2.65, y: 11.55 }, { x: 2.65, y: 5.6 }, { x: 6.35, y: 5.6 }, { x: 6.35, y: 11.55 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 2.65, y: 11.55 }, { x: 2.65, y: 5.6 }, { x: 6.35, y: 5.6 }, { x: 6.35, y: 9.7 }]),
    lazyStrokes: [
      { name: 'hat with both legs down to the ground', stroke: pointsThrough([{ x: 2.65, y: 9.7 }, { x: 2.65, y: 5.6 }, { x: 6.35, y: 5.6 }, { x: 6.35, y: 9.7 }]) },
      { name: 'heavy hat with both legs down to the ground', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.65, y: 9.7 }, { x: 2.65, y: 5.6 }, { x: 6.35, y: 5.6 }, { x: 6.35, y: 9.7 }])) },
      { name: 'hat with only the right leg deep', stroke: pointsThrough([{ x: 2.65, y: 9.7 }, { x: 2.65, y: 5.6 }, { x: 6.35, y: 5.6 }, { x: 6.35, y: 11.55 }]) },
      { name: 'heavy hat with only the left leg deep', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.65, y: 11.55 }, { x: 2.65, y: 5.6 }, { x: 6.35, y: 5.6 }, { x: 6.35, y: 9.7 }])) },
      { name: 'tight hat that hugs the pillar', stroke: pointsThrough([{ x: 3.7, y: 9.7 }, { x: 3.7, y: 5.6 }, { x: 5.3, y: 5.6 }, { x: 5.3, y: 9.7 }]) },
      { name: 'hat that stands between the ditches', stroke: pointsThrough([{ x: 3.35, y: 9.7 }, { x: 3.35, y: 5.6 }, { x: 5.65, y: 5.6 }, { x: 5.65, y: 9.7 }]) },
      { name: 'hat with feet along the ground outside', stroke: pointsThrough([{ x: 1, y: 9.95 }, { x: 2.65, y: 9.7 }, { x: 2.65, y: 5.6 }, { x: 6.35, y: 5.6 }, { x: 6.35, y: 9.7 }, { x: 8, y: 9.95 }]) },
      { name: 'hat over the slab with legs down to the ground', stroke: pointsThrough([{ x: 1.9, y: 9.75 }, { x: 1.9, y: 2.6 }, { x: 4.4, y: 2.5 }, { x: 7.1, y: 2.6 }, { x: 7.1, y: 9.75 }]) },
    ],
  },
  // 67: a bar from the left ledge over the support to the cliff, with a hook up along the cliff.
  {
    solutionStroke: pointsThrough([{ x: 0.62, y: 7.72 }, { x: 8, y: 7.72 }, { x: 8, y: 5.52 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 0.62, y: 7.72 }, { x: 8.2, y: 7.72 }]),
    lazyStrokes: [
      { name: 'heavy bar up to the cliff', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 0.62, y: 7.72 }, { x: 8, y: 7.72 }])) },
      { name: 'bar with a hook of one meter', stroke: pointsThrough([{ x: 0.62, y: 7.72 }, { x: 8, y: 7.72 }, { x: 8, y: 6.72 }]) },
      { name: 'bar with a hook that goes down', stroke: pointsThrough([{ x: 0.62, y: 7.72 }, { x: 8, y: 7.72 }, { x: 8, y: 9.12 }]) },
      { name: 'the solution from the edge of the left ledge', stroke: pointsThrough([{ x: 1.6, y: 7.72 }, { x: 8, y: 7.72 }, { x: 8, y: 5.52 }]) },
      { name: 'plug in the wide mouth', stroke: pointsThrough([{ x: 1.6, y: 7.62 }, { x: 5, y: 7.62 }]) },
      { name: 'heavy lid over the rim and the stone', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 0.5, y: 3.4 }, { x: 3.5, y: 4.2 }, { x: 6.3, y: 4.3 }, { x: 8, y: 4.3 }])) },
      { name: 'line across the cavern under the ledges', stroke: pointsThrough([{ x: 0.3, y: 10.3 }, { x: 8.7, y: 10.3 }]) },
      { name: 'line across the cavern over the pet', stroke: pointsThrough([{ x: 0.3, y: 11.5 }, { x: 8.7, y: 11.5 }]) },
    ],
  },
  // 68: a line under the slab from the left shoulder to the right one, with a peak that catches the side of the slab.
  {
    solutionStroke: pointsThrough([{ x: 0.8, y: 9.06 }, { x: 2.3, y: 6.93 }, { x: 2.45, y: 8.15 }, { x: 7.4, y: 5.43 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 0.8, y: 9.06 }, { x: 7, y: 5.65 }]),
    lazyStrokes: [
      { name: 'heavy straight line', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 0.8, y: 9.06 }, { x: 7, y: 5.65 }])) },
      { name: 'straight line from edge to edge of the shoulders', stroke: pointsThrough([{ x: 1.05, y: 8.92 }, { x: 6.9, y: 5.7 }]) },
      { name: 'straight line from the wall to the step', stroke: pointsThrough([{ x: 0.8, y: 9.06 }, { x: 7.75, y: 5.24 }]) },
      { name: 'line from shoulder to shoulder that sags in the middle', stroke: pointsThrough([{ x: 0.8, y: 9.06 }, { x: 2.4, y: 8.55 }, { x: 4, y: 7.8 }, { x: 5.6, y: 6.8 }, { x: 7.2, y: 5.54 }]) },
      { name: 'the solution that ends before the right shoulder', stroke: pointsThrough([{ x: 0.8, y: 9.06 }, { x: 2.3, y: 6.93 }, { x: 2.45, y: 8.15 }, { x: 5.6, y: 6.42 }]) },
      { name: 'roof over the pet and both shafts', stroke: pointsThrough([{ x: 0.75, y: 9.05 }, { x: 0.8, y: 4.4 }, { x: 2, y: 3.4 }, { x: 6.3, y: 3 }]) },
      { name: 'heavy lid on the pit of the first hive', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 3, y: 13.6 }, { x: 5.3, y: 13.5 }])) },
      { name: 'line along the ground of the canyon over the pit', stroke: pointsThrough([{ x: 0.3, y: 13.3 }, { x: 3.4, y: 13.6 }, { x: 4.9, y: 13.6 }, { x: 8.7, y: 13.1 }]) },
    ],
  },
  // 69: a brace on the inside of the pillar with an arm out through each gap.
  {
    solutionStroke: pointsThrough([{ x: 4.9, y: 4.55 }, { x: 3, y: 4.55 }, { x: 3, y: 10.15 }, { x: 4.9, y: 10.15 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 5.1, y: 3.3 }, { x: 5.1, y: 10.3 }, { x: 2.8, y: 10.3 }]),
    lazyStrokes: [
      { name: 'the solution on the outside of the pillar', stroke: pointsThrough([{ x: 3.3, y: 4.55 }, { x: 5.1, y: 4.55 }, { x: 5.1, y: 10.3 }, { x: 3.3, y: 10.3 }]) },
      { name: 'the solution on the outside of the pillar, heavy', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 3.3, y: 4.55 }, { x: 5.1, y: 4.55 }, { x: 5.1, y: 10.3 }, { x: 3.3, y: 10.3 }])) },
      { name: 'outside brace that turns up behind the pillar', stroke: pointsThrough([{ x: 5.1, y: 3.6 }, { x: 5.1, y: 10.1 }, { x: 3, y: 10.1 }, { x: 3, y: 7 }]) },
      { name: 'line from the wall to the pillar over the pet', stroke: pointsThrough([{ x: 0.4, y: 5 }, { x: 3.55, y: 5 }]) },
      { name: 'post inside the cave', stroke: pointsThrough([{ x: 3, y: 4.4 }, { x: 3, y: 10.35 }]) },
      { name: 'the solution without its lower arm', stroke: pointsThrough([{ x: 4.9, y: 4.55 }, { x: 3, y: 4.55 }, { x: 3, y: 11.5 }]) },
      { name: 'the solution without its upper arm', stroke: pointsThrough([{ x: 3, y: 4.4 }, { x: 3, y: 10.15 }, { x: 4.9, y: 10.15 }]) },
      { name: 'fence around the shelf', stroke: pointsThrough([{ x: 0.5, y: 5.3 }, { x: 2.5, y: 5.3 }, { x: 2.5, y: 9 }]) },
    ],
  },
  // 70: a leg deep in the crack on the right, a bar over the saddle, and a hook up along the left cliff.
  {
    solutionStroke: pointsThrough([{ x: 7.4, y: 10.9 }, { x: 7.4, y: 7.72 }, { x: 1, y: 7.72 }, { x: 1, y: 6.02 }]),
    strokeThatHoldsOnlyAgainstStraightBees: pointsThrough([{ x: 7.4, y: 10.9 }, { x: 7.4, y: 7.72 }, { x: 1, y: 7.72 }]),
    lazyStrokes: [
      { name: 'heavy line with a leg and no hook', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 7.4, y: 10.9 }, { x: 7.4, y: 7.72 }, { x: 1, y: 7.72 }])) },
      { name: 'line with a hook and no leg', stroke: pointsThrough([{ x: 8.2, y: 7.52 }, { x: 7.4, y: 7.72 }, { x: 1, y: 7.72 }, { x: 1, y: 6.02 }]) },
      { name: 'heavy line with a hook and no leg', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 8.2, y: 7.52 }, { x: 7.4, y: 7.72 }, { x: 1, y: 7.72 }, { x: 1, y: 6.02 }])) },
      { name: 'the solution with a leg that reaches half way down', stroke: pointsThrough([{ x: 7.4, y: 9.2 }, { x: 7.4, y: 7.72 }, { x: 1, y: 7.72 }, { x: 1, y: 6.02 }]) },
      { name: 'line with a leg at both ends', stroke: pointsThrough([{ x: 7.4, y: 10.9 }, { x: 7.4, y: 7.72 }, { x: 1, y: 7.72 }, { x: 1, y: 9.02 }]) },
      { name: 'bar from the bank to the cliff', stroke: pointsThrough([{ x: 8.2, y: 7.52 }, { x: 7.4, y: 7.72 }, { x: 1, y: 7.72 }]) },
      { name: 'lid over the bank and the stone', stroke: pointsThrough([{ x: 8.5, y: 7 }, { x: 5.5, y: 5.2 }, { x: 2.8, y: 3.6 }, { x: 0.9, y: 3.7 }]) },
      { name: 'line across the cavern over the pet', stroke: pointsThrough([{ x: 6, y: 11.6 }, { x: 0.3, y: 11.6 }]) },
    ],
  },
];

registerOpeningBeeLevelTests(LEVELS_66_TO_70, 66, LEVEL_SOLUTIONS);
