import { LEVELS_46_TO_50 } from './levels-46-to-50';
import {
  pointsThrough,
  registerLiftingBeeLevelTests,
  tracedUntilInkRunsOut,
  type StrongBeeLevelSolution,
} from './strong-bee-level-tests';

// Same order as LEVELS_46_TO_50.
const LEVEL_SOLUTIONS: StrongBeeLevelSolution[] = [
  // 46: a straight bar under the hanging stone, from wall to wall over both ledges.
  {
    solutionStroke: pointsThrough([{ x: 3.33, y: 7 }, { x: 8.45, y: 7 }]),
    lazyStrokes: [
      { name: 'heavy lid over the stone', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.4, y: 4.7 }, { x: 4.6, y: 4.3 }, { x: 6.8, y: 4.3 }, { x: 8.1, y: 4.9 }])) },
      { name: 'bar too short to reach over the ledges', stroke: pointsThrough([{ x: 4.3, y: 6.95 }, { x: 7.9, y: 6.95 }]) },
      { name: 'under the stone from the left, up through the right gap', stroke: pointsThrough([{ x: 3.55, y: 6.95 }, { x: 7, y: 6.95 }, { x: 7.6, y: 5.6 }]) },
      { name: 'under the stone from the right, up beside the stone', stroke: pointsThrough([{ x: 8.4, y: 6.95 }, { x: 4.7, y: 6.95 }, { x: 4.1, y: 5.6 }]) },
      { name: 'under the stone from the right, up beside the left wall', stroke: pointsThrough([{ x: 8.4, y: 6.95 }, { x: 4.5, y: 6.95 }, { x: 3.9, y: 5.6 }]) },
      { name: 'under the stone from the right, left end lying on the left bank', stroke: pointsThrough([{ x: 8.4, y: 6.95 }, { x: 4.7, y: 6.95 }, { x: 4, y: 5.4 }, { x: 3.5, y: 4.9 }, { x: 2.2, y: 4.9 }]) },
      { name: 'under the stone from the right, left end just past the left rim', stroke: pointsThrough([{ x: 8.4, y: 6.95 }, { x: 4.7, y: 6.95 }, { x: 4, y: 5.4 }, { x: 3.5, y: 4.9 }, { x: 2.9, y: 4.9 }]) },
      { name: 'under the stone from the left, right end lying on the right cliff', stroke: pointsThrough([{ x: 3.4, y: 6.95 }, { x: 7, y: 6.95 }, { x: 7.6, y: 5.6 }, { x: 8.2, y: 4.2 }, { x: 8.7, y: 3.8 }]) },
    ],
  },
  // 47: a door along the slope over the mouth of the den, with a loop in its middle that goes in and turns up behind the upper lip.
  {
    solutionStroke: pointsThrough([
      { x: 4.82, y: 5.93 }, { x: 3.79, y: 7.71 }, { x: 5.85, y: 8.45 }, { x: 6.36, y: 7.15 }, { x: 5.8, y: 9 }, { x: 3.64, y: 7.97 }, { x: 2.67, y: 9.66 },
    ]),
    lazyStrokes: [
      { name: 'heavy lid along the slope', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 4.72, y: 6.1 }, { x: 2.82, y: 9.4 }])) },
      { name: 'long lid along the slope', stroke: pointsThrough([{ x: 5.27, y: 5.15 }, { x: 2.27, y: 10.35 }]) },
      { name: 'peg in the mouth', stroke: pointsThrough([{ x: 3.33, y: 7.5 }, { x: 5.76, y: 8.9 }]) },
      { name: 'the upper half of the door with the hook', stroke: pointsThrough([{ x: 4.72, y: 6.1 }, { x: 3.77, y: 7.75 }, { x: 5.9, y: 8.6 }, { x: 6.3, y: 7.3 }]) },
      { name: 'the lower half of the door with the hook', stroke: pointsThrough([{ x: 2.82, y: 9.4 }, { x: 3.77, y: 7.75 }, { x: 5.9, y: 8.6 }, { x: 6.3, y: 7.3 }]) },
      {
        name: 'the whole door with a loop that does not turn up behind the lip',
        stroke: pointsThrough([{ x: 4.72, y: 6.1 }, { x: 3.79, y: 7.71 }, { x: 5.85, y: 8.45 }, { x: 5.8, y: 9 }, { x: 3.64, y: 7.97 }, { x: 2.82, y: 9.4 }]),
      },
      { name: 'wall inside the den', stroke: pointsThrough([{ x: 6.3, y: 6.6 }, { x: 5.2, y: 10 }]) },
    ],
  },
  // 48: a bar over the opening from ledge to shelf, whose left end turns up behind the beak of the horn.
  {
    solutionStroke: pointsThrough([{ x: 1.3, y: 6.9 }, { x: 1.4, y: 7.65 }, { x: 7.05, y: 7.65 }]),
    lazyStrokes: [
      { name: 'heavy lid over the hollow, on the horn', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.6, y: 5.1 }, { x: 4.6, y: 5.7 }, { x: 6.5, y: 5.7 }])) },
      { name: 'bar from ledge to shelf that starts in front of the beak', stroke: pointsThrough([{ x: 3.75, y: 7.65 }, { x: 6.7, y: 7.65 }]) },
      { name: 'hung on the horn from above', stroke: pointsThrough([{ x: 1.8, y: 4.9 }, { x: 3.7, y: 5.5 }, { x: 4.5, y: 6.6 }, { x: 4.5, y: 7.65 }, { x: 6.75, y: 7.65 }]) },
      { name: 'under the horn, right end lying on the opposite top', stroke: pointsThrough([{ x: 1.3, y: 6.9 }, { x: 1.4, y: 7.65 }, { x: 4.2, y: 7.65 }, { x: 6.5, y: 4.8 }, { x: 7.6, y: 4.3 }]) },
      { name: 'under the horn, right end just past the opposite rim', stroke: pointsThrough([{ x: 1.3, y: 6.9 }, { x: 1.4, y: 7.65 }, { x: 4.2, y: 7.65 }, { x: 6.3, y: 5 }, { x: 7, y: 4.5 }]) },
      { name: 'under the horn, right end just short of the opposite rim', stroke: pointsThrough([{ x: 1.3, y: 6.9 }, { x: 1.4, y: 7.65 }, { x: 4.2, y: 7.65 }, { x: 6.2, y: 5.3 }]) },
      { name: 'bar over the pet from wall to wall', stroke: pointsThrough([{ x: 4.3, y: 10.4 }, { x: 7.35, y: 10.4 }]) },
    ],
  },
  // 49: a line shaped like the bend: on the upper landing, down its slope, and on the shelf beyond the lower shaft.
  {
    solutionStroke: pointsThrough([{ x: 2.6, y: 7 }, { x: 4.6, y: 7 }, { x: 5.8, y: 8 }, { x: 8.3, y: 8 }]),
    lazyStrokes: [
      { name: 'heavy lid over the chimney', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.1, y: 4.6 }, { x: 5.3, y: 4.2 }])) },
      { name: 'plug in the upper shaft with a crossbar on the rims', stroke: pointsThrough([{ x: 2.2, y: 4.5 }, { x: 5.2, y: 4.2 }, { x: 3.8, y: 4.4 }, { x: 3.8, y: 7.2 }]) },
      { name: 'bar on the lower landing only', stroke: pointsThrough([{ x: 5.8, y: 8 }, { x: 8.2, y: 8 }]) },
      {
        name: 'line down the whole shaft',
        stroke: pointsThrough([{ x: 3.8, y: 5 }, { x: 3.8, y: 6.9 }, { x: 4.6, y: 7 }, { x: 5.8, y: 8 }, { x: 6.6, y: 8 }, { x: 6.6, y: 9.5 }]),
      },
      {
        name: 'from the lower landing up the shaft and onto the bank',
        stroke: pointsThrough([{ x: 8.2, y: 8 }, { x: 5.8, y: 8 }, { x: 4.6, y: 7 }, { x: 3.8, y: 6.8 }, { x: 3.6, y: 4.8 }, { x: 2.2, y: 4.6 }]),
      },
      {
        name: 'from the lower landing up the shaft and just past the rim',
        stroke: pointsThrough([{ x: 8.2, y: 8 }, { x: 5.8, y: 8 }, { x: 4.6, y: 7 }, { x: 3.8, y: 6.8 }, { x: 3.6, y: 4.8 }, { x: 2.8, y: 4.8 }]),
      },
      {
        name: 'from the lower landing up the shaft and just short of the rim',
        stroke: pointsThrough([{ x: 8.2, y: 8 }, { x: 5.8, y: 8 }, { x: 4.6, y: 7 }, { x: 3.8, y: 6.8 }, { x: 3.6, y: 5.4 }]),
      },
    ],
  },
  // 50: a hammock from bank to bank that passes under the island, with both arms well past the rims.
  {
    solutionStroke: pointsThrough([{ x: 0.6, y: 4.45 }, { x: 2, y: 4.95 }, { x: 2.75, y: 5.5 }, { x: 3.65, y: 7.6 }, { x: 5.9, y: 7.6 }, { x: 7.4, y: 5.5 }, { x: 8.5, y: 4.9 }]),
    lazyStrokes: [
      { name: 'heavy lid over the island', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 0.9, y: 4.4 }, { x: 3.6, y: 4.5 }, { x: 4.8, y: 4.5 }, { x: 6.2, y: 4.5 }, { x: 8.2, y: 4.7 }])) },
      {
        name: 'hammock from the left bank, right end in the gap',
        stroke: pointsThrough([{ x: 0.6, y: 4.45 }, { x: 2, y: 4.95 }, { x: 2.75, y: 5.5 }, { x: 3.65, y: 7.6 }, { x: 5.9, y: 7.6 }, { x: 6.7, y: 6.5 }]),
      },
      {
        name: 'hammock from the left bank, right end just past the rim',
        stroke: pointsThrough([{ x: 0.6, y: 4.45 }, { x: 2, y: 4.95 }, { x: 2.75, y: 5.5 }, { x: 3.65, y: 7.6 }, { x: 5.9, y: 7.6 }, { x: 7.4, y: 5.5 }, { x: 7.65, y: 5.35 }]),
      },
      {
        name: 'hammock from the right bank, left end in the gap',
        stroke: pointsThrough([{ x: 2.9, y: 6.8 }, { x: 3.65, y: 7.6 }, { x: 5.9, y: 7.6 }, { x: 7.4, y: 5.5 }, { x: 8.5, y: 4.9 }]),
      },
      {
        name: 'hammock from the right bank, left end just past the rim',
        stroke: pointsThrough([{ x: 2.55, y: 5.35 }, { x: 2.75, y: 5.5 }, { x: 3.65, y: 7.6 }, { x: 5.9, y: 7.6 }, { x: 7.4, y: 5.5 }, { x: 8.5, y: 4.9 }]),
      },
      { name: 'bar under the island from wall to wall', stroke: pointsThrough([{ x: 2.4, y: 7.5 }, { x: 7.2, y: 7.5 }]) },
      { name: 'bar over the pet from wall to wall', stroke: pointsThrough([{ x: 2.3, y: 10 }, { x: 7.1, y: 10 }]) },
    ],
  },
];

registerLiftingBeeLevelTests(LEVELS_46_TO_50, 46, LEVEL_SOLUTIONS);
