import { LEVELS_41_TO_45 } from './levels-41-to-45';
import {
  pointsThrough,
  registerLiftingBeeLevelTests,
  tracedUntilInkRunsOut,
  type StrongBeeLevelSolution,
} from './strong-bee-level-tests';

// Same order as LEVELS_41_TO_45.
const LEVEL_SOLUTIONS: StrongBeeLevelSolution[] = [
  // 41: a bar under both rims, with a short foot down in the pocket on each side.
  {
    solutionStroke: pointsThrough([{ x: 0.8, y: 7.8 }, { x: 0.85, y: 7.3 }, { x: 4.95, y: 7.3 }, { x: 5, y: 7.8 }]),
    lazyStrokes: [
      { name: 'flat lid over the mouth', stroke: pointsThrough([{ x: 1.25, y: 5.4 }, { x: 5.6, y: 5.4 }]) },
      { name: 'heavy flat lid over the mouth', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 1.25, y: 5.4 }, { x: 5.6, y: 5.4 }])) },
      { name: 'plug in the shaft with a crossbar on the rims', stroke: pointsThrough([{ x: 1.3, y: 5.4 }, { x: 4.7, y: 5.4 }, { x: 2.9, y: 5.4 }, { x: 2.9, y: 7.6 }]) },
      { name: 'cap over both rims with a dip into the mouth', stroke: pointsThrough([{ x: 1.1, y: 5.2 }, { x: 1.6, y: 5.4 }, { x: 2.9, y: 7.2 }, { x: 4.2, y: 5.5 }, { x: 5.4, y: 5.6 }]) },
      { name: 'bar under the left rim only, that lies on the right rim', stroke: pointsThrough([{ x: 0.8, y: 7.8 }, { x: 0.85, y: 7.3 }, { x: 3.4, y: 7.2 }, { x: 4.1, y: 5.5 }, { x: 5.4, y: 5.6 }]) },
      { name: 'the solution too short to reach under the rims', stroke: pointsThrough([{ x: 1.45, y: 7.8 }, { x: 1.45, y: 7.3 }, { x: 4.15, y: 7.3 }, { x: 4.15, y: 7.8 }]) },
      { name: 'arch over the pet from the wall of the pit', stroke: pointsThrough([{ x: 1.65, y: 8.6 }, { x: 2.5, y: 8.6 }, { x: 3, y: 9.2 }, { x: 3.1, y: 10 }]) },
      { name: 'line on the hive', stroke: pointsThrough([{ x: 2.1, y: 1.25 }, { x: 4.5, y: 1.25 }]) },
    ],
  },
];

registerLiftingBeeLevelTests(LEVELS_41_TO_45, 41, LEVEL_SOLUTIONS);
