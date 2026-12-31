import { LEVELS_41_TO_45 } from './levels-41-to-45';
import {
  pointsThrough,
  registerLiftingBeeLevelTests,
  tracedUntilInkRunsOut,
  type StrongBeeLevelSolution,
} from './strong-bee-level-tests';

// Same order as LEVELS_41_TO_45.
const LEVEL_SOLUTIONS: StrongBeeLevelSolution[] = [
  // 41: a straight bar under both rims.
  {
    solutionStroke: pointsThrough([{ x: 0.85, y: 7.4 }, { x: 4.95, y: 7.4 }]),
    lazyStrokes: [
      { name: 'flat lid over the mouth', stroke: pointsThrough([{ x: 1.05, y: 5.4 }, { x: 5.6, y: 5.4 }]) },
      { name: 'heavy flat lid over the mouth', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 1.05, y: 5.4 }, { x: 5.6, y: 5.4 }])) },
      { name: 'plug in the shaft with a crossbar on the rims', stroke: pointsThrough([{ x: 1.1, y: 5.4 }, { x: 4.7, y: 5.4 }, { x: 2.9, y: 5.4 }, { x: 2.9, y: 8 }]) },
      { name: 'cap over both rims with a dip into the mouth', stroke: pointsThrough([{ x: 1.1, y: 5.4 }, { x: 1.6, y: 5.4 }, { x: 2.9, y: 7.2 }, { x: 4.2, y: 5.5 }, { x: 5.4, y: 5.6 }]) },
      { name: 'arch from wall to wall between the rims', stroke: pointsThrough([{ x: 1.65, y: 8.4 }, { x: 1.7, y: 7.5 }, { x: 2.4, y: 7 }, { x: 3.4, y: 7 }, { x: 4.1, y: 7.5 }, { x: 4.15, y: 8.4 }]) },
      { name: 'bar under the left rim only, that lies on the right rim', stroke: pointsThrough([{ x: 0.95, y: 7.4 }, { x: 3.4, y: 7.2 }, { x: 4.1, y: 5.5 }, { x: 5.4, y: 5.6 }]) },
      { name: 'bar under the left rim only, that ends just short of the right rim', stroke: pointsThrough([{ x: 0.85, y: 7.4 }, { x: 4.2, y: 7.4 }]) },
      { name: 'the solution too short to stay under both rims', stroke: pointsThrough([{ x: 1.35, y: 7.4 }, { x: 4.45, y: 7.4 }]) },
    ],
  },
  // 42: a bar under the left rim with a foot down along the right wall.
  {
    solutionStroke: pointsThrough([{ x: 0.8, y: 7.1 }, { x: 3.5, y: 7.1 }, { x: 3.5, y: 9.5 }]),
    lazyStrokes: [
      { name: 'flat lid over the mouth', stroke: pointsThrough([{ x: 1, y: 5.2 }, { x: 5.4, y: 5.5 }]) },
      { name: 'lid with a foot down the right wall', stroke: pointsThrough([{ x: 1, y: 5.2 }, { x: 3.5, y: 5.4 }, { x: 3.5, y: 7.8 }]) },
      { name: 'plug in the shaft with a crossbar on the rims', stroke: pointsThrough([{ x: 1.2, y: 5.2 }, { x: 4.8, y: 5.5 }, { x: 2.9, y: 5.4 }, { x: 2.9, y: 7.6 }]) },
      { name: 'cap over both rims', stroke: pointsThrough([{ x: 0.6, y: 4.9 }, { x: 1.6, y: 5.3 }, { x: 4.6, y: 5.6 }, { x: 5.8, y: 5.8 }]) },
      { name: 'bar under the left rim that lies on the right rim', stroke: pointsThrough([{ x: 0.8, y: 7.1 }, { x: 3.2, y: 7 }, { x: 3.8, y: 5.7 }, { x: 5, y: 5.7 }]) },
      { name: 'the solution without its foot', stroke: pointsThrough([{ x: 0.8, y: 7.1 }, { x: 3.5, y: 7.1 }]) },
      { name: 'the solution with its foot in the middle of the pit', stroke: pointsThrough([{ x: 0.8, y: 7.1 }, { x: 3, y: 7.1 }, { x: 3, y: 8 }]) },
      { name: 'the solution that does not reach under the rim', stroke: pointsThrough([{ x: 1.85, y: 7.1 }, { x: 3.5, y: 7.1 }, { x: 3.5, y: 9.5 }]) },
    ],
  },
  // 43: a hat over the pet with its brim under both rims.
  {
    solutionStroke: pointsThrough([{ x: 1.35, y: 7.4 }, { x: 2.35, y: 7.4 }, { x: 2.35, y: 5.55 }, { x: 2.7, y: 5.2 }, { x: 4.7, y: 5.2 }, { x: 5.05, y: 5.55 }, { x: 5.05, y: 7.4 }, { x: 6.05, y: 7.4 }]),
    lazyStrokes: [
      { name: 'flat lid over the mouth', stroke: pointsThrough([{ x: 0.9, y: 4.3 }, { x: 6.5, y: 5.4 }]) },
      { name: 'wide flat lid over the mouth', stroke: pointsThrough([{ x: 0.4, y: 3.8 }, { x: 7.8, y: 5.9 }]) },
      { name: 'heavy flat lid over the mouth', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 1.6, y: 4.5 }, { x: 5.8, y: 5.3 }])) },
      { name: 'dome that rests on both rims', stroke: pointsThrough([{ x: 0.9, y: 4.25 }, { x: 1.7, y: 4.4 }, { x: 2.3, y: 4.8 }, { x: 5.1, y: 4.8 }, { x: 5.7, y: 5.5 }, { x: 6.5, y: 5.8 }]) },
      { name: 'the hat without its brim', stroke: pointsThrough([{ x: 2.35, y: 7.4 }, { x: 2.35, y: 5.55 }, { x: 2.7, y: 5.2 }, { x: 4.7, y: 5.2 }, { x: 5.05, y: 5.55 }, { x: 5.05, y: 7.4 }]) },
      { name: 'the hat with a brim on the left only', stroke: pointsThrough([{ x: 1.35, y: 7.4 }, { x: 2.35, y: 7.4 }, { x: 2.35, y: 5.55 }, { x: 2.7, y: 5.2 }, { x: 4.7, y: 5.2 }, { x: 5.05, y: 5.55 }, { x: 5.05, y: 7.4 }]) },
      { name: 'the hat with a brim on the right only', stroke: pointsThrough([{ x: 2.35, y: 7.4 }, { x: 2.35, y: 5.55 }, { x: 2.7, y: 5.2 }, { x: 4.7, y: 5.2 }, { x: 5.05, y: 5.55 }, { x: 5.05, y: 7.4 }, { x: 6.05, y: 7.4 }]) },
      { name: 'the hat whose right brim ends just short of the rim', stroke: pointsThrough([{ x: 1.35, y: 7.4 }, { x: 2.35, y: 7.4 }, { x: 2.35, y: 5.55 }, { x: 2.7, y: 5.2 }, { x: 4.7, y: 5.2 }, { x: 5.05, y: 5.55 }, { x: 5.05, y: 7.4 }, { x: 5.25, y: 7.4 }]) },
    ],
  },
  // 44: a slanted bar from under the overhang down to the downhill wall.
  {
    solutionStroke: pointsThrough([{ x: 0.85, y: 6.95 }, { x: 4.4, y: 9.2 }]),
    lazyStrokes: [
      { name: 'lid along the hillside', stroke: pointsThrough([{ x: 1.4, y: 4.2 }, { x: 5.6, y: 6.76 }]) },
      { name: 'heavy lid along the hillside', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 1.4, y: 4.2 }, { x: 5.6, y: 6.76 }])) },
      { name: 'plug in the pit with a crossbar on the rims', stroke: pointsThrough([{ x: 1.6, y: 4.3 }, { x: 5.4, y: 6.64 }, { x: 3.7, y: 5.7 }, { x: 3.7, y: 8.6 }]) },
      { name: 'cap over both rims with a dip into the pit', stroke: pointsThrough([{ x: 1.4, y: 4.1 }, { x: 2.6, y: 4.9 }, { x: 3.7, y: 7.6 }, { x: 4.7, y: 6.3 }, { x: 5.5, y: 6.8 }]) },
      { name: 'lid with a foot down the downhill wall', stroke: pointsThrough([{ x: 1.4, y: 4.1 }, { x: 2.6, y: 4.7 }, { x: 4.4, y: 6.3 }, { x: 4.4, y: 8.8 }]) },
      { name: 'line under the overhang that lies on the downhill rim', stroke: pointsThrough([{ x: 0.85, y: 6 }, { x: 0.85, y: 6.95 }, { x: 3.4, y: 7.4 }, { x: 4.6, y: 6.2 }, { x: 5.5, y: 6.8 }]) },
      { name: 'line at the downhill wall that lies on the uphill rim', stroke: pointsThrough([{ x: 1.4, y: 4.1 }, { x: 2.7, y: 4.8 }, { x: 4.4, y: 9.2 }]) },
      { name: 'the solution that ends just short of the overhang', stroke: pointsThrough([{ x: 2.35, y: 7.1 }, { x: 4.4, y: 9.2 }]) },
    ],
  },
  // 45: a curtain from behind the lip of the roof down into the ditch.
  {
    solutionStroke: pointsThrough([{ x: 4.15, y: 7.1 }, { x: 4.15, y: 10.3 }]),
    lazyStrokes: [
      { name: 'curtain on the ground outside', stroke: pointsThrough([{ x: 5.65, y: 6.2 }, { x: 5.65, y: 9.55 }]) },
      { name: 'curtain with a foot on the ground outside', stroke: pointsThrough([{ x: 5.65, y: 6.6 }, { x: 5.65, y: 9.55 }, { x: 7.05, y: 10.13 }]) },
      { name: 'curtain that hangs from the top of the cliff', stroke: pointsThrough([{ x: 3, y: 4.3 }, { x: 4.9, y: 4.5 }, { x: 5.65, y: 5.5 }, { x: 5.65, y: 9.55 }]) },
      { name: 'plug in the opening with a crossbar under the lip', stroke: pointsThrough([{ x: 5.4, y: 7.75 }, { x: 5.4, y: 9.44 }, { x: 5.4, y: 8.25 }, { x: 2.9, y: 8.25 }]) },
      { name: 'plug in the opening with a crossbar outside the roof', stroke: pointsThrough([{ x: 5.65, y: 7 }, { x: 5.65, y: 9.55 }, { x: 5.65, y: 8.7 }, { x: 2.9, y: 8.7 }]) },
      { name: 'curtain behind the lip that stands on the ground outside', stroke: pointsThrough([{ x: 4.15, y: 7.1 }, { x: 4.15, y: 8.4 }, { x: 4.9, y: 9.1 }, { x: 5.65, y: 9.55 }]) },
      { name: 'curtain in the ditch that passes outside the lip', stroke: pointsThrough([{ x: 4.15, y: 10.3 }, { x: 4.15, y: 8.7 }, { x: 5.65, y: 7.8 }, { x: 5.65, y: 6.4 }]) },
      { name: 'the solution too short to reach the ditch', stroke: pointsThrough([{ x: 4.15, y: 7.1 }, { x: 4.15, y: 9.2 }]) },
    ],
  },
];

registerLiftingBeeLevelTests(LEVELS_41_TO_45, 41, LEVEL_SOLUTIONS);
