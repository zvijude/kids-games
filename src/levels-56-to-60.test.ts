import { LEVELS_56_TO_60 } from './levels-56-to-60';
import {
  pointsThrough,
  registerLiftingBeeLevelTests,
  tracedUntilInkRunsOut,
  type StrongBeeLevelSolution,
} from './strong-bee-level-tests';

// Same order as LEVELS_56_TO_60.
const LEVEL_SOLUTIONS: StrongBeeLevelSolution[] = [
  // 56: from under the left rim over the ridge and down under the right rim, with a short foot in each pocket.
  {
    solutionStroke: pointsThrough([{ x: 0.75, y: 8 }, { x: 0.8, y: 7.65 }, { x: 3.5, y: 7.5 }, { x: 3.9, y: 6.45 }, { x: 4.85, y: 6.45 }, { x: 5.25, y: 7.9 }, { x: 6.9, y: 9.85 }, { x: 8.15, y: 9.85 }, { x: 8.2, y: 10.2 }]),
    lazyStrokes: [
      { name: 'lid over both pits', stroke: pointsThrough([{ x: 0.8, y: 5.9 }, { x: 4.4, y: 6.4 }, { x: 7.5, y: 8.2 }, { x: 8.7, y: 8.4 }]) },
      { name: 'heavy lid over both pits', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 0.8, y: 5.9 }, { x: 4.4, y: 6.4 }, { x: 7.5, y: 8.2 }, { x: 8.7, y: 8.4 }])) },
      { name: 'a plug in each pit, joined by a crossbar', stroke: pointsThrough([{ x: 0.8, y: 5.9 }, { x: 2.4, y: 6.2 }, { x: 2.4, y: 8.6 }, { x: 2.8, y: 8.6 }, { x: 2.8, y: 6.2 }, { x: 4.8, y: 6.4 }, { x: 6, y: 7.6 }, { x: 6, y: 10.5 }, { x: 6.4, y: 10.5 }, { x: 6.4, y: 7.7 }, { x: 7.6, y: 8.2 }, { x: 8.6, y: 8.3 }]) },
      { name: 'under the left rim only, that lies on the right rim', stroke: pointsThrough([{ x: 0.75, y: 8 }, { x: 0.8, y: 7.65 }, { x: 3.5, y: 7.5 }, { x: 3.9, y: 6.45 }, { x: 4.85, y: 6.45 }, { x: 7.4, y: 8.25 }, { x: 8.6, y: 8.4 }]) },
      { name: 'under the left rim only, that ends just short of the right rim', stroke: pointsThrough([{ x: 0.75, y: 8 }, { x: 0.8, y: 7.65 }, { x: 3.5, y: 7.5 }, { x: 3.9, y: 6.45 }, { x: 4.85, y: 6.45 }, { x: 7.1, y: 8.6 }]) },
      { name: 'under the right rim only, that lies on the left rim', stroke: pointsThrough([{ x: 0.5, y: 5.9 }, { x: 1.5, y: 6.3 }, { x: 3.9, y: 6.45 }, { x: 4.85, y: 6.45 }, { x: 5.25, y: 7.9 }, { x: 6.9, y: 9.85 }, { x: 8.15, y: 9.85 }, { x: 8.2, y: 10.2 }]) },
      { name: 'under the right rim only, that ends just short of the left rim', stroke: pointsThrough([{ x: 1.8, y: 6.6 }, { x: 3.9, y: 6.45 }, { x: 4.85, y: 6.45 }, { x: 5.25, y: 7.9 }, { x: 6.9, y: 9.85 }, { x: 8.15, y: 9.85 }, { x: 8.2, y: 10.2 }]) },
      { name: 'the left half of the solution, for the left pet only', stroke: pointsThrough([{ x: 0.75, y: 8 }, { x: 0.8, y: 7.65 }, { x: 3.5, y: 7.5 }, { x: 3.9, y: 6.45 }, { x: 4.85, y: 6.45 }, { x: 5.2, y: 8.4 }]) },
    ],
  },
  // 57: from under the left rim of the pit over the rock and down past the cave into the crevice.
  {
    solutionStroke: pointsThrough([{ x: 0.6, y: 7.8 }, { x: 0.65, y: 7.5 }, { x: 2.7, y: 7.5 }, { x: 2.75, y: 5.8 }, { x: 6, y: 5.8 }, { x: 6.42, y: 6.3 }, { x: 6.42, y: 11.9 }]),
    lazyStrokes: [
      { name: 'lid over the pit and a curtain', stroke: pointsThrough([{ x: 0.6, y: 5.5 }, { x: 6, y: 5.8 }, { x: 6.42, y: 6.3 }, { x: 6.42, y: 11.9 }]) },
      { name: 'heavy lid over the pit and a curtain', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 0.6, y: 5.5 }, { x: 6, y: 5.8 }, { x: 6.42, y: 6.3 }, { x: 6.42, y: 11.9 }])) },
      { name: 'plug in the pit and a curtain', stroke: pointsThrough([{ x: 0.6, y: 5.5 }, { x: 2.2, y: 5.7 }, { x: 2.2, y: 8.3 }, { x: 2.5, y: 8.3 }, { x: 2.5, y: 5.7 }, { x: 6, y: 5.8 }, { x: 6.42, y: 6.3 }, { x: 6.42, y: 11.9 }]) },
      { name: 'the solution too short to reach under the left rim', stroke: pointsThrough([{ x: 1.7, y: 7.5 }, { x: 2.7, y: 7.5 }, { x: 2.75, y: 5.8 }, { x: 6, y: 5.8 }, { x: 6.42, y: 6.3 }, { x: 6.42, y: 11.9 }]) },
      { name: 'the solution without the curtain', stroke: pointsThrough([{ x: 0.6, y: 7.8 }, { x: 0.65, y: 7.5 }, { x: 2.7, y: 7.5 }, { x: 2.75, y: 5.8 }, { x: 5.5, y: 5.8 }]) },
      { name: 'the solution with a curtain that ends above the crevice', stroke: pointsThrough([{ x: 0.6, y: 7.8 }, { x: 0.65, y: 7.5 }, { x: 2.7, y: 7.5 }, { x: 2.75, y: 5.8 }, { x: 6, y: 5.8 }, { x: 6.42, y: 6.3 }, { x: 6.42, y: 9.3 }]) },
      { name: 'curtain hung from a loop around the pet in the pit', stroke: pointsThrough([{ x: 1.6, y: 9 }, { x: 1.6, y: 8.6 }, { x: 2.9, y: 8.6 }, { x: 2.75, y: 5.8 }, { x: 6, y: 5.8 }, { x: 6.42, y: 6.3 }, { x: 6.42, y: 11.9 }]) },
      { name: 'line on the hive', stroke: pointsThrough([{ x: 1.6, y: 3.2 }, { x: 3.8, y: 3.2 }]) },
    ],
  },
  // 58: threaded under the left rim, both slabs and the right rim.
  {
    solutionStroke: pointsThrough([{ x: 0.7, y: 8.4 }, { x: 0.75, y: 8.1 }, { x: 1.6, y: 8.15 }, { x: 2.5, y: 9.1 }, { x: 3.9, y: 9.15 }, { x: 5, y: 8.1 }, { x: 6.5, y: 8.05 }, { x: 7.4, y: 8.85 }, { x: 8.25, y: 8.85 }, { x: 8.3, y: 9.15 }]),
    lazyStrokes: [
      { name: 'lid over the roof and its hives', stroke: pointsThrough([{ x: 0.6, y: 6 }, { x: 2.4, y: 5.8 }, { x: 3.9, y: 5.8 }, { x: 4.9, y: 4.95 }, { x: 6.7, y: 4.95 }, { x: 7.6, y: 6.7 }, { x: 8.6, y: 6.6 }]) },
      { name: 'heavy lid over the roof and its hives', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 0.6, y: 6 }, { x: 2.4, y: 5.8 }, { x: 3.9, y: 5.8 }, { x: 4.9, y: 4.95 }, { x: 6.7, y: 4.95 }, { x: 7.6, y: 6.7 }, { x: 8.6, y: 6.6 }])) },
      { name: 'under both rims, over both slabs', stroke: pointsThrough([{ x: 0.7, y: 8.4 }, { x: 0.75, y: 8.1 }, { x: 1.6, y: 8.15 }, { x: 2, y: 8 }, { x: 2.2, y: 5.9 }, { x: 4, y: 5.8 }, { x: 4.9, y: 4.95 }, { x: 6.8, y: 4.95 }, { x: 7, y: 8.8 }, { x: 8.25, y: 8.85 }, { x: 8.3, y: 9.15 }]) },
      { name: 'under everything but the second slab', stroke: pointsThrough([{ x: 0.7, y: 8.4 }, { x: 0.75, y: 8.1 }, { x: 1.6, y: 8.15 }, { x: 2.5, y: 9.1 }, { x: 3.9, y: 9.15 }, { x: 4.5, y: 8.8 }, { x: 4.7, y: 4.95 }, { x: 6.8, y: 4.95 }, { x: 7, y: 8.8 }, { x: 8.25, y: 8.85 }, { x: 8.3, y: 9.15 }]) },
      { name: 'under everything but the first slab', stroke: pointsThrough([{ x: 0.7, y: 8.4 }, { x: 0.75, y: 8.1 }, { x: 1.6, y: 8.15 }, { x: 2, y: 8 }, { x: 2.2, y: 5.9 }, { x: 4, y: 5.8 }, { x: 4.5, y: 8.1 }, { x: 5, y: 8.1 }, { x: 6.5, y: 8.05 }, { x: 7.4, y: 8.85 }, { x: 8.25, y: 8.85 }, { x: 8.3, y: 9.15 }]) },
      { name: 'the solution that ends under the edge of the second slab', stroke: pointsThrough([{ x: 0.7, y: 8.4 }, { x: 0.75, y: 8.1 }, { x: 1.6, y: 8.15 }, { x: 2.5, y: 9.1 }, { x: 3.9, y: 9.15 }, { x: 5, y: 8.1 }, { x: 5.5, y: 8.05 }]) },
      { name: 'the solution that leaves the right gap open', stroke: pointsThrough([{ x: 0.7, y: 8.4 }, { x: 0.75, y: 8.1 }, { x: 1.6, y: 8.15 }, { x: 2.5, y: 9.1 }, { x: 3.9, y: 9.15 }, { x: 5, y: 8.1 }, { x: 6.3, y: 8.05 }]) },
      { name: 'the solution that leaves the left gap open', stroke: pointsThrough([{ x: 2.9, y: 9.15 }, { x: 3.9, y: 9.15 }, { x: 5, y: 8.1 }, { x: 6.5, y: 8.05 }, { x: 7.4, y: 8.85 }, { x: 8.25, y: 8.85 }, { x: 8.3, y: 9.15 }]) },
    ],
  },
  // 59: straight from the notch in the left wall to the undercut in the right wall.
  {
    solutionStroke: pointsThrough([{ x: 0.9, y: 7.9 }, { x: 7.1, y: 10.6 }]),
    lazyStrokes: [
      { name: 'flat lid over the opening', stroke: pointsThrough([{ x: 0.8, y: 5.7 }, { x: 7.5, y: 6 }]) },
      { name: 'heavy flat lid over the opening', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 0.8, y: 5.7 }, { x: 7.5, y: 6 }])) },
      { name: 'plug with a crossbar on the rims', stroke: pointsThrough([{ x: 0.8, y: 5.7 }, { x: 7.5, y: 6 }, { x: 4, y: 5.85 }, { x: 4, y: 8.5 }]) },
      { name: 'level line from the notch to the right wall', stroke: pointsThrough([{ x: 0.9, y: 7.95 }, { x: 6.15, y: 7.95 }]) },
      { name: 'line from the notch that lies on the right rim', stroke: pointsThrough([{ x: 0.9, y: 7.95 }, { x: 5.6, y: 7.2 }, { x: 6.2, y: 6 }, { x: 7.5, y: 6.05 }]) },
      { name: 'line from the notch that ends just short of the undercut', stroke: pointsThrough([{ x: 0.9, y: 7.9 }, { x: 6.1, y: 10.2 }]) },
      { name: 'line from the undercut to the left wall', stroke: pointsThrough([{ x: 7.1, y: 10.6 }, { x: 1.85, y: 9 }]) },
      { name: 'slanted bar between the walls', stroke: pointsThrough([{ x: 1.85, y: 8.2 }, { x: 6.15, y: 10.2 }]) },
    ],
  },
  // 60: an arm under the roof of the cave, up through the shaft, over the ridge and down under the right rim.
  {
    solutionStroke: pointsThrough([{ x: 0.65, y: 8.8 }, { x: 0.7, y: 8.45 }, { x: 2.7, y: 8.45 }, { x: 2.75, y: 5.85 }, { x: 5.05, y: 5.9 }, { x: 6.7, y: 9.35 }, { x: 8.15, y: 9.35 }, { x: 8.2, y: 9.7 }]),
    lazyStrokes: [
      { name: 'lid over the shaft and the pit', stroke: pointsThrough([{ x: 0.8, y: 5.7 }, { x: 5.05, y: 5.9 }, { x: 7.4, y: 7.6 }, { x: 8.7, y: 7.8 }]) },
      { name: 'heavy lid over the shaft and the pit', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 0.8, y: 5.7 }, { x: 5.05, y: 5.9 }, { x: 7.4, y: 7.6 }, { x: 8.7, y: 7.8 }])) },
      { name: 'arm under the roof, that lies on the right rim', stroke: pointsThrough([{ x: 0.65, y: 8.8 }, { x: 0.7, y: 8.45 }, { x: 2.7, y: 8.45 }, { x: 2.75, y: 5.85 }, { x: 5.05, y: 5.9 }, { x: 7.4, y: 7.6 }, { x: 8.6, y: 7.8 }]) },
      { name: 'arm under the roof, that ends just short of the right rim', stroke: pointsThrough([{ x: 0.65, y: 8.8 }, { x: 0.7, y: 8.45 }, { x: 2.7, y: 8.45 }, { x: 2.75, y: 5.85 }, { x: 5.05, y: 5.9 }, { x: 7, y: 7.8 }]) },
      { name: 'under the right rim, with a plug in the shaft instead of the arm', stroke: pointsThrough([{ x: 2.7, y: 8.8 }, { x: 2.75, y: 5.85 }, { x: 5.05, y: 5.9 }, { x: 6.7, y: 9.35 }, { x: 8.15, y: 9.35 }, { x: 8.2, y: 9.7 }]) },
      { name: 'under the right rim, with a lid on the shaft instead of the arm', stroke: pointsThrough([{ x: 0.8, y: 5.7 }, { x: 2.75, y: 5.85 }, { x: 5.05, y: 5.9 }, { x: 6.7, y: 9.35 }, { x: 8.15, y: 9.35 }, { x: 8.2, y: 9.7 }]) },
      { name: 'loop around the pet in the cave, that lies on the right rim', stroke: pointsThrough([{ x: 0.5, y: 9.4 }, { x: 0.6, y: 8.9 }, { x: 2.3, y: 8.9 }, { x: 2.75, y: 8.4 }, { x: 2.75, y: 5.85 }, { x: 5.05, y: 5.9 }, { x: 7.4, y: 7.6 }, { x: 8.6, y: 7.8 }]) },
      { name: 'a plug in the shaft and one in the pit, joined by a crossbar', stroke: pointsThrough([{ x: 1.2, y: 5.75 }, { x: 2.55, y: 5.8 }, { x: 2.55, y: 8.8 }, { x: 2.85, y: 8.8 }, { x: 2.85, y: 5.8 }, { x: 5.05, y: 5.9 }, { x: 6, y: 7.2 }, { x: 6, y: 10 }, { x: 6.3, y: 10 }, { x: 6.3, y: 7.3 }, { x: 7.5, y: 7.6 }, { x: 8.5, y: 7.7 }]) },
    ],
  },
];

registerLiftingBeeLevelTests(LEVELS_56_TO_60, 56, LEVEL_SOLUTIONS);
