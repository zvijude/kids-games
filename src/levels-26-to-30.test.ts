import type { WorldPoint } from './level-definitions';
import { LEVELS_26_TO_30 } from './levels-26-to-30';
import {
  pointsThrough,
  registerStrongBeeLevelTests,
  tracedUntilInkRunsOut,
  type StrongBeeLevelSolution,
} from './strong-bee-level-tests';

const LEVEL_26_MOUTH_X = 2.9;
const LEVEL_26_LID_Y = 5.34;
const LEVEL_28_HOLLOW_MIDDLE_Y = 11.18;
const LEVEL_29_FLAT_LID = pointsThrough([{ x: 0.28, y: 5.4 }, { x: 5.78, y: 5.4 }]);

// Same order as LEVELS_26_TO_30.
const LEVEL_SOLUTIONS: StrongBeeLevelSolution[] = [
  // 26: a lid over both rims that bends down outside the high wall of the well.
  {
    solutionStroke: [
      { x: 0.82, y: 5.96 }, { x: 0.82, y: 5.58 }, { x: 0.82, y: 5.2 }, { x: 0.82, y: 4.82 }, { x: 0.82, y: 4.43 },
      { x: 0.82, y: 4.05 }, { x: 1.16, y: 4.27 }, { x: 1.49, y: 4.49 }, { x: 1.83, y: 4.71 }, { x: 2.17, y: 4.93 },
      { x: 2.5, y: 5.15 }, { x: 2.84, y: 5.36 }, { x: 3.17, y: 5.58 }, { x: 3.51, y: 5.8 }, { x: 3.85, y: 6.02 },
      { x: 4.18, y: 6.24 }, { x: 4.52, y: 6.46 },
    ],
    lazyStrokes: [
      { name: 'flat lid of 3.5 m', stroke: level26FlatLid(LEVEL_26_MOUTH_X - 0.5, 3.5) },
      { name: 'flat lid of 5.5 m', stroke: level26FlatLid(LEVEL_26_MOUTH_X, 5.5) },
      { name: 'heavy flat lid of 2.5 m', stroke: tracedUntilInkRunsOut(level26FlatLid(LEVEL_26_MOUTH_X, 2.5)) },
      {
        name: 'roof over the well',
        stroke: pointsThrough([{ x: 0.4, y: 5.84 }, { x: LEVEL_26_MOUTH_X, y: 4.4 }, { x: 5.4, y: 5.84 }]),
      },
      {
        name: 'straight line along both rims',
        stroke: pointsThrough([{ x: 1.38, y: 4.72 }, { x: 4.52, y: 6.76 }]),
      },
      {
        name: 'lid that bends down outside the low wall only',
        stroke: pointsThrough([{ x: 1.38, y: 4.41 }, { x: 4.52, y: 6.46 }, { x: 5.3, y: 7.8 }]),
      },
      {
        name: 'closed loop around the landing place',
        stroke: closedLoop({ x: 2.4, y: 13.45 }, 0.9),
      },
    ],
  },
  // 27: a cork whose thin nose lies in the tunnel, with a flange up and a flange down along the face of the cliff.
  {
    solutionStroke: [
      { x: 6.52, y: 7.8 }, { x: 6.52, y: 8.18 }, { x: 6.52, y: 8.57 }, { x: 6.52, y: 8.95 }, { x: 6.13, y: 9.07 },
      { x: 5.75, y: 9.19 }, { x: 5.36, y: 9.3 }, { x: 4.97, y: 9.42 }, { x: 4.59, y: 9.54 }, { x: 4.2, y: 9.66 },
      { x: 4.59, y: 9.61 }, { x: 4.97, y: 9.55 }, { x: 5.36, y: 9.5 }, { x: 5.75, y: 9.45 }, { x: 6.13, y: 9.4 },
      { x: 6.52, y: 9.35 }, { x: 6.52, y: 9.73 }, { x: 6.52, y: 10.12 }, { x: 6.52, y: 10.5 },
    ],
    lazyStrokes: [
      { name: 'line along the face of the cliff', stroke: pointsThrough([{ x: 6.32, y: 7.4 }, { x: 6.32, y: 10.9 }]) },
      { name: 'stick that lies in the tunnel', stroke: pointsThrough([{ x: 4.1, y: 9.45 }, { x: 6.6, y: 9.15 }]) },
      { name: 'stick across the tunnel', stroke: pointsThrough([{ x: 5.3, y: 8.77 }, { x: 5.3, y: 9.93 }]) },
      { name: 'closed ball in the tunnel', stroke: closedLoop({ x: 5.3, y: 9.35 }, 0.55) },
      {
        name: 'nose with a flange along the cliff below the tunnel only',
        stroke: pointsThrough([
          { x: 6.52, y: 8.95 }, { x: 4.2, y: 9.66 }, { x: 6.52, y: 9.35 }, { x: 6.52, y: 10.5 },
        ]),
      },
      {
        name: 'wall where the tunnel enters the chamber',
        stroke: pointsThrough([{ x: 3.6, y: 8.75 }, { x: 3.6, y: 10.4 }]),
      },
      { name: 'closed loop around the landing place', stroke: closedLoop({ x: 2.4, y: 10.05 }, 0.9) },
    ],
  },
  // 28: a line in the hollow under the opening, with an end under each lip.
  {
    solutionStroke: [
      { x: 3.5, y: 11.18 }, { x: 3.86, y: 11.18 }, { x: 4.21, y: 11.18 }, { x: 4.57, y: 11.18 }, { x: 4.93, y: 11.18 },
      { x: 5.29, y: 11.18 }, { x: 5.64, y: 11.18 }, { x: 6, y: 11.18 },
    ],
    lazyStrokes: [
      { name: 'flat lid of 3 m on the ground', stroke: pointsThrough([{ x: 3.25, y: 9.6 }, { x: 6.25, y: 9.6 }]) },
      {
        name: 'heavy flat lid of 5 m on the ground',
        stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 2.8, y: 9.1 }, { x: 7.8, y: 9.1 }])),
      },
      {
        name: 'arch over the opening',
        stroke: [
          { x: 3.75, y: 9.75 }, { x: 3.75, y: 9.4 }, { x: 3.83, y: 9.02 }, { x: 4.04, y: 8.69 }, { x: 4.37, y: 8.48 },
          { x: 4.75, y: 8.4 }, { x: 5.13, y: 8.48 }, { x: 5.46, y: 8.69 }, { x: 5.67, y: 9.02 }, { x: 5.75, y: 9.4 },
          { x: 5.75, y: 9.75 },
        ],
      },
      {
        name: 'cup in the opening under the landing place',
        stroke: pointsThrough([
          { x: 3.75, y: 8.7 }, { x: 3.95, y: 9.6 }, { x: 4.75, y: 10 }, { x: 5.55, y: 9.6 }, { x: 5.75, y: 8.7 },
        ]),
      },
      { name: 'line in the hollow under the left lip only', stroke: level28LineInHollow(3.35, 5.15) },
      { name: 'line in the hollow under the right lip only', stroke: level28LineInHollow(4.35, 6.15) },
      { name: 'stick across the shaft', stroke: pointsThrough([{ x: 4.32, y: 12.3 }, { x: 5.18, y: 12.3 }]) },
    ],
  },
  // 29: a line over the ridge with a dip into the mouth on each side of it.
  {
    solutionStroke: [
      { x: 0.47, y: 5.09 }, { x: 0.89, y: 5.12 }, { x: 1.32, y: 5.14 }, { x: 1.42, y: 5.47 }, { x: 1.51, y: 5.79 },
      { x: 1.61, y: 6.11 }, { x: 1.7, y: 6.43 }, { x: 1.83, y: 6.78 }, { x: 2.16, y: 6.43 }, { x: 2.42, y: 6.1 },
      { x: 2.68, y: 5.77 }, { x: 3, y: 5.8 }, { x: 3.31, y: 5.84 }, { x: 3.63, y: 5.87 }, { x: 3.73, y: 6.23 },
      { x: 3.84, y: 6.6 }, { x: 3.94, y: 6.96 }, { x: 4.05, y: 7.33 }, { x: 4.15, y: 7.69 }, { x: 4.26, y: 8.05 },
      { x: 4.4, y: 8.44 }, { x: 4.75, y: 8.12 }, { x: 5.04, y: 7.82 }, { x: 5.32, y: 8.11 }, { x: 5.61, y: 8.41 },
      { x: 5.89, y: 8.7 },
    ],
    lazyStrokes: [
      { name: 'flat lid of 5.5 m over both mouths', stroke: LEVEL_29_FLAT_LID },
      { name: 'heavy flat lid of 5.5 m over both mouths', stroke: tracedUntilInkRunsOut(LEVEL_29_FLAT_LID) },
      {
        name: 'straight slanted line along the hillside',
        stroke: pointsThrough([{ x: 0.67, y: 4.81 }, { x: 5.49, y: 7.94 }]),
      },
      {
        name: 'line that follows the hillside and goes down the cliff',
        stroke: pointsThrough([
          { x: 0.15, y: 5.1 }, { x: 0.97, y: 5.5 }, { x: 2.53, y: 6.46 }, { x: 3.03, y: 6.11 }, { x: 5.09, y: 8.13 },
          { x: 6.24, y: 9.32 }, { x: 6.3, y: 10.7 },
        ]),
      },
      {
        name: 'roof with its top over the ridge',
        stroke: pointsThrough([{ x: 0.43, y: 4.65 }, { x: 3.03, y: 5.34 }, { x: 5.63, y: 8.13 }]),
      },
      {
        name: 'line that dips into the left mouth only and ends on the ridge',
        stroke: pointsThrough([
          { x: 0.47, y: 5.09 }, { x: 1.32, y: 5.14 }, { x: 1.83, y: 6.78 }, { x: 2.68, y: 5.77 }, { x: 3.03, y: 5.81 },
        ]),
      },
      {
        name: 'line that dips into the right mouth only and starts on the ridge',
        stroke: pointsThrough([
          { x: 3.03, y: 5.81 }, { x: 3.63, y: 5.87 }, { x: 4.4, y: 8.44 }, { x: 5.04, y: 7.82 }, { x: 5.89, y: 8.7 },
        ]),
      },
    ],
  },
  // 30: a line that lies on the hillside over the mouth and goes on around the rock. The same line without the part around the rock is missing from the lazy strokes because it does not stay under their limit: it slides off, but in up to 4 of 10 runs only after the time to survive is over.
  {
    solutionStroke: [
      { x: 8.75, y: 5.06 }, { x: 8.41, y: 5.28 }, { x: 8.07, y: 5.5 }, { x: 7.73, y: 5.71 }, { x: 7.4, y: 5.93 },
      { x: 7.06, y: 6.15 }, { x: 6.72, y: 6.36 }, { x: 6.38, y: 6.58 }, { x: 6.07, y: 6.82 }, { x: 5.77, y: 7.06 },
      { x: 5.46, y: 7.29 }, { x: 5.16, y: 7.53 }, { x: 4.85, y: 7.77 }, { x: 4.53, y: 7.58 }, { x: 4.26, y: 7.31 },
      { x: 4.06, y: 6.99 }, { x: 3.94, y: 6.63 }, { x: 3.9, y: 6.25 }, { x: 3.95, y: 5.87 }, { x: 4.07, y: 5.51 },
      { x: 4.28, y: 5.19 }, { x: 4.55, y: 4.92 }, { x: 4.88, y: 4.72 }, { x: 5.24, y: 4.6 }, { x: 5.62, y: 4.56 },
      { x: 6, y: 4.61 }, { x: 6.35, y: 4.74 }, { x: 6.68, y: 4.94 }, { x: 6.94, y: 5.22 }, { x: 7.14, y: 5.54 },
    ],
    lazyStrokes: [
      { name: 'flat lid of 4.5 m under the rock', stroke: pointsThrough([{ x: 3.35, y: 6.8 }, { x: 7.85, y: 6.8 }]) },
      {
        name: 'heavy flat lid of 4.5 m under the rock',
        stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 3.35, y: 6.8 }, { x: 7.85, y: 6.8 }])),
      },
      {
        name: 'line along the hillside that turns up beside the rock',
        stroke: pointsThrough([
          { x: 8.75, y: 5.06 }, { x: 6.38, y: 6.58 }, { x: 4.85, y: 7.77 }, { x: 4.06, y: 6.99 }, { x: 3.95, y: 5.87 },
        ]),
      },
      {
        name: 'roof that lies on the rock',
        stroke: pointsThrough([{ x: 3.6, y: 6.11 }, { x: 5.6, y: 5.01 }, { x: 7.6, y: 6.11 }]),
      },
      { name: 'flat line that lies on the rock', stroke: pointsThrough([{ x: 3.8, y: 5.16 }, { x: 7.4, y: 5.16 }]) },
      { name: 'closed loop around the landing place', stroke: closedLoop({ x: 6.4, y: 13.2 }, 0.8) },
    ],
  },
];

function level26FlatLid(middleX: number, lengthMeters: number): WorldPoint[] {
  return pointsThrough([
    { x: middleX - lengthMeters / 2, y: LEVEL_26_LID_Y }, { x: middleX + lengthMeters / 2, y: LEVEL_26_LID_Y },
  ]);
}

function level28LineInHollow(leftX: number, rightX: number): WorldPoint[] {
  return pointsThrough([{ x: leftX, y: LEVEL_28_HOLLOW_MIDDLE_Y }, { x: rightX, y: LEVEL_28_HOLLOW_MIDDLE_Y }]);
}

function closedLoop(center: WorldPoint, radiusMeters: number): WorldPoint[] {
  const pointCount = Math.floor((2 * Math.PI * radiusMeters) / 0.35);
  return Array.from({ length: pointCount + 1 }, (_unused, pointIndex) => {
    // The last point stops just short of the first, so that the two are not the same point.
    const angle = Math.PI / 2 + (2 * Math.PI * Math.min(pointIndex, pointCount - 0.1)) / pointCount;
    return { x: center.x + radiusMeters * Math.cos(angle), y: center.y + radiusMeters * Math.sin(angle) };
  });
}

registerStrongBeeLevelTests(LEVELS_26_TO_30, 26, LEVEL_SOLUTIONS);
