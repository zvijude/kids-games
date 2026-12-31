import { LEVELS_36_TO_40 } from './levels-36-to-40';
import {
  pointsThrough,
  registerStrongBeeLevelTests,
  tracedUntilInkRunsOut,
  type StrongBeeLevelSolution,
} from './strong-bee-level-tests';

// Same order as LEVELS_36_TO_40.
const LEVEL_SOLUTIONS: StrongBeeLevelSolution[] = [
  // 36: a hook over the raised left rim of the shaft, with a stem that hangs down past the ledge.
  {
    solutionStroke: [
      { x: 1.65, y: 6.75 }, { x: 1.9, y: 6.35 }, { x: 2.15, y: 5.95 }, { x: 2.55, y: 5.75 }, { x: 3.05, y: 5.75 },
      { x: 3.55, y: 5.8 }, { x: 4.05, y: 5.85 }, { x: 4.45, y: 5.95 }, { x: 4.8, y: 6.25 }, { x: 4.86, y: 6.75 },
      { x: 4.88, y: 7.25 }, { x: 4.9, y: 7.75 }, { x: 4.9, y: 8.25 }, { x: 4.9, y: 8.75 }, { x: 4.9, y: 9.25 },
      { x: 4.9, y: 9.75 }, { x: 4.8, y: 10.25 }, { x: 4.55, y: 10.7 },
    ],
    lazyStrokes: [
      { name: 'heavy flat lid of 2.5 m', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 3.05, y: 6.1 }, { x: 5.55, y: 6.1 }])) },
      { name: 'flat lid of 5.5 m', stroke: pointsThrough([{ x: 1.7, y: 6.1 }, { x: 7.2, y: 6.1 }]) },
      { name: 'lid and stem without the hook over the rim', stroke: pointsThrough([{ x: 2.65, y: 5.8 }, { x: 4.75, y: 6.1 }, { x: 4.9, y: 10.4 }]) },
      {
        name: 'hook over the rim with a stem that ends above the ledge',
        stroke: pointsThrough([{ x: 1.65, y: 6.75 }, { x: 2.4, y: 5.75 }, { x: 4.7, y: 6 }, { x: 4.9, y: 8.4 }]),
      },
      {
        name: 'line from the shaft wall over the niche and under the ledge',
        stroke: pointsThrough([{ x: 3.55, y: 7.1 }, { x: 4.6, y: 7.4 }, { x: 4.9, y: 8.6 }, { x: 4.8, y: 10 }, { x: 4.2, y: 10.4 }, { x: 3.4, y: 10.65 }]),
      },
      {
        name: 'hook over the rim with a stem that ends at the height of the ledge',
        stroke: pointsThrough([{ x: 1.65, y: 6.75 }, { x: 2.15, y: 5.95 }, { x: 2.55, y: 5.75 }, { x: 3.05, y: 5.75 }, { x: 4.45, y: 5.95 }, { x: 4.8, y: 6.25 }, { x: 4.9, y: 7.75 }, { x: 4.9, y: 9.25 }]),
      },
      { name: 'arch over the pet inside the niche', stroke: pointsThrough([{ x: 2.95, y: 7.7 }, { x: 3.7, y: 7.8 }, { x: 3.95, y: 8.3 }, { x: 3.95, y: 9.2 }]) },
      { name: 'wall down the whole shaft', stroke: pointsThrough([{ x: 4.6, y: 6 }, { x: 4.6, y: 10.8 }]) },
    ],
  },
  // 37: a hook in the groove behind the horn, then straight down the face across the mouth.
  {
    solutionStroke: [
      { x: 1.6, y: 5.15 }, { x: 1.9, y: 4.75 }, { x: 2.4, y: 4.6 }, { x: 2.7, y: 4.87 }, { x: 3, y: 5.13 },
      { x: 3.3, y: 5.4 }, { x: 3.57, y: 5.67 }, { x: 3.85, y: 5.95 }, { x: 4.12, y: 6.22 }, { x: 4.39, y: 6.49 },
      { x: 4.66, y: 6.76 }, { x: 4.94, y: 7.04 }, { x: 5.21, y: 7.31 }, { x: 5.48, y: 7.58 }, { x: 5.75, y: 7.85 },
      { x: 6.03, y: 8.13 }, { x: 6.3, y: 8.4 },
    ],
    lazyStrokes: [
      { name: 'line that follows the ground over the mouth', stroke: pointsThrough([{ x: 2.5, y: 4.9 }, { x: 3.45, y: 5.85 }, { x: 3.45, y: 6.87 }, { x: 5, y: 6.87 }, { x: 5.5, y: 7.8 }, { x: 6.7, y: 9.1 }]) },
      { name: 'the same line without the hook behind the horn', stroke: pointsThrough([{ x: 2.4, y: 4.6 }, { x: 3.3, y: 5.4 }, { x: 6.3, y: 8.4 }]) },
      { name: 'the hook with a line that ends over the mouth', stroke: pointsThrough([{ x: 1.6, y: 5.15 }, { x: 1.9, y: 4.75 }, { x: 2.4, y: 4.6 }, { x: 3.3, y: 5.4 }, { x: 4.2, y: 6.3 }]) },
      { name: 'heavy lid of 3.5 m along the face', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.8, y: 5.15 }, { x: 5.3, y: 7.65 }])) },
      { name: 'flat lid of 4.5 m', stroke: pointsThrough([{ x: 2, y: 4.7 }, { x: 6.5, y: 4.7 }]) },
      { name: 'roof over the mouth', stroke: pointsThrough([{ x: 2.6, y: 5.6 }, { x: 4.8, y: 5.2 }, { x: 5.6, y: 7.6 }]) },
    ],
  },
  // 38: a dip locked in the pit, with a tail that hangs down the cliff past the cave.
  {
    solutionStroke: [
      { x: 0.65, y: 5 }, { x: 1.02, y: 5.1 }, { x: 1.38, y: 5.2 }, { x: 1.75, y: 5.3 }, { x: 1.9, y: 5.74 },
      { x: 2.05, y: 6.18 }, { x: 2.2, y: 6.62 }, { x: 2.35, y: 7.06 }, { x: 2.5, y: 7.5 }, { x: 2.65, y: 7.03 },
      { x: 2.8, y: 6.56 }, { x: 2.95, y: 6.09 }, { x: 3.1, y: 5.62 }, { x: 3.25, y: 5.15 }, { x: 3.63, y: 5.27 },
      { x: 4.02, y: 5.38 }, { x: 4.4, y: 5.5 }, { x: 4.86, y: 5.7 }, { x: 5.33, y: 5.9 }, { x: 5.79, y: 6.1 },
      { x: 6.25, y: 6.3 }, { x: 6.48, y: 6.57 }, { x: 6.7, y: 6.85 }, { x: 6.7, y: 7.33 }, { x: 6.7, y: 7.81 },
      { x: 6.7, y: 8.29 }, { x: 6.7, y: 8.76 }, { x: 6.7, y: 9.24 }, { x: 6.7, y: 9.72 }, { x: 6.7, y: 10.2 },
    ],
    lazyStrokes: [
      { name: 'the dip without the tail', stroke: pointsThrough([{ x: 0.65, y: 5 }, { x: 1.75, y: 5.3 }, { x: 2.5, y: 7.5 }, { x: 3.25, y: 5.15 }, { x: 4.4, y: 5.5 }, { x: 6, y: 6.2 }]) },
      { name: 'curtain down the cliff to the ground', stroke: pointsThrough([{ x: 6.55, y: 6 }, { x: 6.55, y: 14.2 }]) },
      { name: 'heavy lid of 4.5 m over the pit', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 0.4, y: 4.95 }, { x: 4.9, y: 5.5 }])) },
      { name: 'line across the whole screen', stroke: pointsThrough([{ x: 0.15, y: 4.9 }, { x: 8.7, y: 5.95 }]) },
      { name: 'dip with a tail that ends in front of the cave', stroke: pointsThrough([{ x: 0.65, y: 5 }, { x: 1.75, y: 5.3 }, { x: 2.5, y: 7.5 }, { x: 3.25, y: 5.15 }, { x: 4.4, y: 5.5 }, { x: 6.25, y: 6.3 }, { x: 6.7, y: 6.85 }, { x: 6.7, y: 7.8 }]) },
    ],
  },
  // 39: a dome over the island whose ends hang down past both of its sides.
  {
    solutionStroke: [
      { x: 2.35, y: 10.1 }, { x: 2.31, y: 9.75 }, { x: 2.28, y: 9.4 }, { x: 2.24, y: 9.05 }, { x: 2.2, y: 8.7 },
      { x: 2.23, y: 8.25 }, { x: 2.25, y: 7.8 }, { x: 2.42, y: 7.4 }, { x: 2.6, y: 7 }, { x: 2.87, y: 6.78 },
      { x: 3.13, y: 6.57 }, { x: 3.4, y: 6.35 }, { x: 3.77, y: 6.28 }, { x: 4.13, y: 6.22 }, { x: 4.5, y: 6.15 },
      { x: 4.87, y: 6.22 }, { x: 5.23, y: 6.28 }, { x: 5.6, y: 6.35 }, { x: 5.87, y: 6.57 }, { x: 6.13, y: 6.78 },
      { x: 6.4, y: 7 }, { x: 6.58, y: 7.4 }, { x: 6.75, y: 7.8 }, { x: 6.78, y: 8.25 }, { x: 6.8, y: 8.7 },
      { x: 6.76, y: 9.05 }, { x: 6.73, y: 9.4 }, { x: 6.69, y: 9.75 }, { x: 6.65, y: 10.1 },
    ],
    lazyStrokes: [
      { name: 'arch over the island with both feet on the slope of its rim', stroke: pointsThrough([{ x: 2.25, y: 8 }, { x: 2.6, y: 7 }, { x: 3.4, y: 6.35 }, { x: 4.5, y: 6.15 }, { x: 5.6, y: 6.35 }, { x: 6.4, y: 7 }, { x: 6.75, y: 8 }]) },
      { name: 'dome that stands on the rims of the island', stroke: pointsThrough([{ x: 2.9, y: 7.65 }, { x: 3, y: 6.9 }, { x: 3.6, y: 6.4 }, { x: 4.5, y: 6.2 }, { x: 5.4, y: 6.4 }, { x: 6, y: 6.9 }, { x: 6.1, y: 7.65 }]) },
      { name: 'dome that hangs past the left side only', stroke: pointsThrough([{ x: 2.35, y: 9.1 }, { x: 2.2, y: 8.6 }, { x: 2.25, y: 7.8 }, { x: 2.6, y: 7 }, { x: 3.4, y: 6.35 }, { x: 4.5, y: 6.15 }, { x: 5.6, y: 6.35 }, { x: 6.1, y: 7 }, { x: 6.15, y: 7.6 }]) },
      { name: 'heavy flat lid of 4.5 m', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.25, y: 6.6 }, { x: 6.75, y: 6.6 }])) },
      { name: 'flat lid of 6.5 m', stroke: pointsThrough([{ x: 1.25, y: 6.6 }, { x: 7.75, y: 6.6 }]) },
      { name: 'roof over the island', stroke: pointsThrough([{ x: 2.6, y: 7.6 }, { x: 4.5, y: 5.9 }, { x: 6.4, y: 7.6 }]) },
      { name: 'cup under the island', stroke: pointsThrough([{ x: 2.3, y: 7.5 }, { x: 2.5, y: 8.9 }, { x: 3.6, y: 10.1 }, { x: 5.4, y: 10.1 }, { x: 6.5, y: 8.9 }, { x: 6.7, y: 7.5 }]) },
    ],
  },
  // 40: a hook over the overhang, a curtain in front of the niche, a dip into the neck and an arm over the outer side of the peak.
  {
    solutionStroke: [
      { x: 5.85, y: 4.2 }, { x: 5.57, y: 3.95 }, { x: 5.3, y: 3.7 }, { x: 4.85, y: 3.85 }, { x: 4.4, y: 4 },
      { x: 4.46, y: 4.36 }, { x: 4.52, y: 4.72 }, { x: 4.58, y: 5.08 }, { x: 4.64, y: 5.44 }, { x: 4.7, y: 5.8 },
      { x: 4.76, y: 6.15 }, { x: 4.83, y: 6.5 }, { x: 4.89, y: 6.85 }, { x: 4.95, y: 7.2 }, { x: 4.82, y: 7.63 },
      { x: 4.68, y: 8.07 }, { x: 4.55, y: 8.5 }, { x: 4.32, y: 8.21 }, { x: 4.09, y: 7.92 }, { x: 3.86, y: 7.63 },
      { x: 3.63, y: 7.34 }, { x: 3.4, y: 7.05 }, { x: 3, y: 7.23 }, { x: 2.6, y: 7.4 }, { x: 2.43, y: 7.73 },
      { x: 2.27, y: 8.07 }, { x: 2.1, y: 8.4 },
    ],
    lazyStrokes: [
      { name: 'dip into the neck without the overhang', stroke: pointsThrough([{ x: 5.15, y: 7.2 }, { x: 4.55, y: 8.5 }, { x: 3.4, y: 7.05 }, { x: 2.6, y: 7.4 }, { x: 2.1, y: 8.4 }]) },
      { name: 'dip into the neck with a curtain that ends under the overhang', stroke: pointsThrough([{ x: 5, y: 6 }, { x: 4.95, y: 7.2 }, { x: 4.55, y: 8.5 }, { x: 3.4, y: 7.05 }, { x: 2.6, y: 7.4 }, { x: 2.1, y: 8.4 }]) },
      { name: 'hook and curtain without the arm over the peak', stroke: pointsThrough([{ x: 5.85, y: 4.2 }, { x: 5.3, y: 3.7 }, { x: 4.4, y: 4 }, { x: 4.7, y: 5.8 }, { x: 4.95, y: 7.2 }, { x: 4.55, y: 8.5 }, { x: 4, y: 7.8 }]) },
      { name: 'strut from the peak over the overhang', stroke: pointsThrough([{ x: 2.2, y: 8.2 }, { x: 3.2, y: 7.4 }, { x: 4.5, y: 4 }, { x: 5.2, y: 3.8 }]) },
      { name: 'heavy lid of 3.5 m over the neck', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.3, y: 7.4 }, { x: 5.8, y: 7.4 }])) },
      { name: 'roof over the neck', stroke: pointsThrough([{ x: 2.2, y: 8.2 }, { x: 4, y: 6.2 }, { x: 5.2, y: 7.5 }]) },
    ],
  },
];

registerStrongBeeLevelTests(LEVELS_36_TO_40, 36, LEVEL_SOLUTIONS);
