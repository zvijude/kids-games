import type { WorldPoint } from './level-definitions';
import { LEVELS_31_TO_35 } from './levels-31-to-35';
import {
  pointsThrough,
  registerStrongBeeLevelTests,
  tracedUntilInkRunsOut,
  type StrongBeeLevelSolution,
} from './strong-bee-level-tests';

// Goes around the cap of the mushroom from the left end of its rim to the right one.
const LEVEL_32_ARCH: WorldPoint[] = [
  { x: 2.28, y: 8.8 }, { x: 2.32, y: 8.39 }, { x: 2.44, y: 7.99 }, { x: 2.64, y: 7.62 }, { x: 2.9, y: 7.3 },
  { x: 3.22, y: 7.04 }, { x: 3.59, y: 6.84 }, { x: 3.99, y: 6.72 }, { x: 4.4, y: 6.68 }, { x: 4.81, y: 6.72 },
  { x: 5.21, y: 6.84 }, { x: 5.58, y: 7.04 }, { x: 5.9, y: 7.3 }, { x: 6.16, y: 7.62 }, { x: 6.36, y: 7.99 },
  { x: 6.48, y: 8.39 }, { x: 6.52, y: 8.8 },
];

// Same order as LEVELS_31_TO_35.
const LEVEL_SOLUTIONS: StrongBeeLevelSolution[] = [
  // 31: a line with one end deep in the notch in the floor and the other end deep in the notch in the ceiling.
  {
    solutionStroke: [
      { x: 6.82, y: 8.5 }, { x: 6.6, y: 8.31 }, { x: 6.38, y: 8.13 }, { x: 6.15, y: 7.95 }, { x: 5.93, y: 7.77 },
      { x: 5.43, y: 7.71 }, { x: 4.93, y: 7.65 }, { x: 4.43, y: 7.59 },
      { x: 4.21, y: 7.41 }, { x: 3.98, y: 7.23 }, { x: 3.76, y: 7.05 }, { x: 3.54, y: 6.86 },
    ],
    lazyStrokes: [
      { name: 'heavy flat lid in the shaft', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 6.87, y: 4.3 }, { x: 8.23, y: 4.3 }])) },
      { name: 'heavy bar across the corridor', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 5.73, y: 8.13 }, { x: 4.63, y: 7.23 }])) },
      { name: 'only the notch in the floor', stroke: pointsThrough([{ x: 6.71, y: 8.4 }, { x: 5.93, y: 7.77 }, { x: 4.2, y: 7.79 }]) },
      { name: 'only the notch in the ceiling', stroke: pointsThrough([{ x: 3.65, y: 6.96 }, { x: 4.43, y: 7.59 }, { x: 6.22, y: 7.49 }]) },
      { name: 'long pole along the corridor', stroke: pointsThrough([{ x: 7.6, y: 5.78 }, { x: 4.13, y: 7.88 }]) },
      {
        name: 'zigzag between the walls',
        stroke: pointsThrough([
          { x: 7.88, y: 5.36 }, { x: 6.38, y: 5.18 }, { x: 6.87, y: 6.61 }, { x: 5.31, y: 6.5 }, { x: 5.55, y: 8.24 },
          { x: 4.05, y: 8.05 },
        ]),
      },
      {
        name: 'closed box as a plug in the corridor',
        stroke: pointsThrough([
          { x: 7.86, y: 5.47 }, { x: 6.78, y: 4.6 }, { x: 6.28, y: 5.23 }, { x: 7.35, y: 6.09 }, { x: 7.82, y: 5.51 },
        ]),
      },
    ],
  },
  // 32: an arch over the cap whose two ends bend under the rim of the cap.
  {
    solutionStroke: [
      { x: 3.35, y: 9.52 }, { x: 3.03, y: 9.52 }, { x: 2.72, y: 9.52 }, { x: 2.4, y: 9.52 },
      ...LEVEL_32_ARCH,
      { x: 6.4, y: 9.52 }, { x: 6.08, y: 9.52 }, { x: 5.77, y: 9.52 }, { x: 5.45, y: 9.52 },
    ],
    lazyStrokes: [
      { name: 'arch over the cap', stroke: LEVEL_32_ARCH },
      { name: 'heavy arch over the cap', stroke: tracedUntilInkRunsOut(LEVEL_32_ARCH) },
      {
        name: 'arch over the cap with legs that hang beside the stem',
        stroke: pointsThrough([{ x: 2.28, y: 10.8 }, ...LEVEL_32_ARCH, { x: 6.52, y: 10.8 }]),
      },
      {
        name: 'half an arch, bent under the rim on one side only',
        stroke: pointsThrough([{ x: 3.35, y: 9.52 }, { x: 2.4, y: 9.52 }, ...LEVEL_32_ARCH.slice(0, 11)]),
      },
      { name: 'heavy flat line on top of the cap', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.15, y: 7.05 }, { x: 6.65, y: 7.05 }])) },
      { name: 'tent over the pet', stroke: pointsThrough([{ x: 2.9, y: 7.7 }, { x: 4.4, y: 6.4 }, { x: 5.9, y: 7.7 }]) },
    ],
  },
  // 33: a line bent around the inner corner, with its elbow against the outer wall of the turn.
  {
    solutionStroke: [
      { x: 5.25, y: 6.16 }, { x: 5.62, y: 6.29 }, { x: 5.99, y: 6.42 }, { x: 6.36, y: 6.55 }, { x: 6.73, y: 6.68 },
      { x: 7.1, y: 6.81 }, { x: 7.47, y: 6.94 }, { x: 7.84, y: 7.07 }, { x: 7.52, y: 7.29 }, { x: 7.2, y: 7.52 },
      { x: 6.88, y: 7.75 }, { x: 6.56, y: 7.98 }, { x: 6.24, y: 8.2 }, { x: 5.93, y: 8.43 }, { x: 5.61, y: 8.66 },
    ],
    lazyStrokes: [
      { name: 'heavy flat lid in the shaft', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 3.84, y: 4 }, { x: 5.35, y: 4 }])) },
      { name: 'heavy bar across the corridor', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 5.63, y: 6.48 }, { x: 6.57, y: 5.32 }])) },
      { name: 'long pole along the corridor', stroke: pointsThrough([{ x: 4.2, y: 5.25 }, { x: 7.75, y: 7.2 }]) },
      { name: 'only the half of the bent line above the turn', stroke: pointsThrough([{ x: 5.25, y: 6.16 }, { x: 7.84, y: 7.07 }]) },
      { name: 'only the half of the bent line below the turn', stroke: pointsThrough([{ x: 7.84, y: 7.07 }, { x: 5.61, y: 8.66 }]) },
      {
        name: 'closed box as a plug in the corridor',
        stroke: pointsThrough([
          { x: 5.77, y: 4.87 }, { x: 6.71, y: 5.62 }, { x: 5.96, y: 6.56 }, { x: 5.02, y: 5.81 }, { x: 5.74, y: 4.91 },
        ]),
      },
      {
        name: 'zigzag between the walls',
        stroke: pointsThrough([
          { x: 6.08, y: 5.12 }, { x: 5.96, y: 6.56 }, { x: 7.33, y: 6.12 }, { x: 7.21, y: 7.56 },
        ]),
      },
    ],
  },
  // 34: from the ledge of the left alcove, under the pillar, to the ledge of the right alcove.
  {
    solutionStroke: [
      { x: 1.9, y: 4.1 }, { x: 2.25, y: 4.1 }, { x: 2.6, y: 4.1 }, { x: 2.95, y: 4.1 }, { x: 3.09, y: 4.46 },
      { x: 3.23, y: 4.82 }, { x: 3.36, y: 5.19 }, { x: 3.5, y: 5.55 }, { x: 3.9, y: 5.55 }, { x: 4.3, y: 5.55 },
      { x: 4.7, y: 5.55 }, { x: 5.1, y: 5.55 }, { x: 5.5, y: 5.55 }, { x: 5.64, y: 5.19 }, { x: 5.78, y: 4.82 },
      { x: 5.91, y: 4.46 }, { x: 6.05, y: 4.1 }, { x: 6.57, y: 4.1 }, { x: 7.1, y: 4.1 },
    ],
    lazyStrokes: [
      { name: 'heavy lid on the left alcove only', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 0.95, y: 4.1 }, { x: 4.05, y: 3.9 }])) },
      { name: 'heavy lid on the right alcove only', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 8.05, y: 4.1 }, { x: 4.95, y: 3.9 }])) },
      {
        name: 'under the pillar, resting on the left ledge only',
        stroke: pointsThrough([{ x: 1.9, y: 4.1 }, { x: 2.95, y: 4.1 }, { x: 3.5, y: 5.55 }, { x: 5.5, y: 5.55 }, { x: 6.05, y: 4.1 }]),
      },
      {
        name: 'under the pillar, resting on no ledge',
        stroke: pointsThrough([{ x: 2.95, y: 4.1 }, { x: 3.5, y: 5.55 }, { x: 5.5, y: 5.55 }, { x: 6.05, y: 4.1 }]),
      },
      { name: 'heavy line under both alcoves', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 1.15, y: 6.3 }, { x: 6.75, y: 6.3 }])) },
      { name: 'heavy line across the valley', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 1.3, y: 9.4 }, { x: 7.5, y: 9.4 }])) },
    ],
  },
  // 35: a hook over the lip of the niche, with the rest of the line hanging in front of both mouths.
  {
    solutionStroke: [
      { x: 3.08, y: 5 }, { x: 3.08, y: 4.58 }, { x: 3.08, y: 4.15 }, { x: 3.48, y: 4.15 }, { x: 3.88, y: 4.15 },
      { x: 4.28, y: 4.15 }, { x: 4.28, y: 4.51 }, { x: 4.28, y: 4.86 }, { x: 4.28, y: 5.22 }, { x: 4.28, y: 5.58 },
      { x: 4.28, y: 5.94 }, { x: 4.28, y: 6.29 }, { x: 4.28, y: 6.65 }, { x: 4.28, y: 7.01 }, { x: 4.28, y: 7.37 },
      { x: 4.28, y: 7.72 }, { x: 4.28, y: 8.08 }, { x: 4.28, y: 8.44 }, { x: 4.28, y: 8.8 }, { x: 4.28, y: 9.16 },
      { x: 4.28, y: 9.51 }, { x: 4.28, y: 9.87 }, { x: 4.28, y: 10.23 },
    ],
    lazyStrokes: [
      { name: 'line down the wall without the hook', stroke: pointsThrough([{ x: 4.28, y: 3.1 }, { x: 4.28, y: 10.23 }]) },
      { name: 'heavy line down the wall without the hook', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 4.28, y: 3.1 }, { x: 4.28, y: 10.23 }])) },
      { name: 'line down the wall that stands on the slope', stroke: pointsThrough([{ x: 4.28, y: 3.1 }, { x: 4.28, y: 11.7 }]) },
      {
        name: 'hook over the lip that covers only the upper mouth',
        stroke: pointsThrough([{ x: 3.08, y: 5 }, { x: 3.08, y: 4.15 }, { x: 4.28, y: 4.15 }, { x: 4.28, y: 7.72 }]),
      },
      {
        name: 'hook into the lower mouth',
        stroke: pointsThrough([{ x: 2.4, y: 9.4 }, { x: 2.4, y: 8.75 }, { x: 4.28, y: 8.75 }, { x: 4.28, y: 10.23 }]),
      },
      { name: 'heavy bar inside the lower mouth', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 3.25, y: 8.29 }, { x: 3.25, y: 9.31 }])) },
      { name: 'heavy line inside the cave', stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.4, y: 6.75 }, { x: 2.4, y: 9.25 }])) },
    ],
  },
];

registerStrongBeeLevelTests(LEVELS_31_TO_35, 31, LEVEL_SOLUTIONS);
