import { WORLD_WIDTH_METERS, type WorldPoint } from './level-definitions';
import { LEVELS_21_TO_25 } from './levels-21-to-25';
import {
  pointsThrough,
  registerStrongBeeLevelTests,
  tracedUntilInkRunsOut,
  type StrongBeeLevelSolution,
} from './strong-bee-level-tests';

// From the ground to the middle of a line that starts just above it.
const LINE_ABOVE_GROUND_METERS = 0.18;
const NEAREST_LINE_TO_SCREEN_SIDE_METERS = 0.11;

const LEVEL_21_MOUTH_X = 3.1;

// Same order as LEVELS_21_TO_25.
const LEVEL_SOLUTIONS: StrongBeeLevelSolution[] = [
  // 21: a lid whose middle dips into the neck, with a short arm over each rim.
  {
    solutionStroke: [
      { x: 1.95, y: 5.6 }, { x: 2.3, y: 5.55 },
      { x: 2.46, y: 5.94 }, { x: 2.62, y: 6.33 }, { x: 2.78, y: 6.72 }, { x: 2.94, y: 7.11 }, { x: 3.1, y: 7.5 },
      { x: 3.33, y: 7.08 }, { x: 3.57, y: 6.67 }, { x: 3.8, y: 6.25 }, { x: 4.25, y: 6.57 },
    ],
    lazyStrokes: [
      { name: 'flat lid of 2.5 m', stroke: level21FlatLid(2.5) },
      { name: 'flat lid of 5.5 m', stroke: level21FlatLid(5.5) },
      {
        name: 'flat lid from side to side of the screen',
        stroke: level21FlatLid(WORLD_WIDTH_METERS - 2 * NEAREST_LINE_TO_SCREEN_SIDE_METERS),
      },
      { name: 'heavy flat lid of 4.5 m', stroke: tracedUntilInkRunsOut(level21FlatLid(4.5)) },
      {
        name: 'line that follows the hillside and goes down the cliff',
        stroke: pointsThrough([
          level21PointAboveHillside(1.5), level21PointAboveHillside(5.1), { x: 5.45, y: 8.1 }, { x: 5.55, y: 9.8 },
        ]),
      },
      {
        name: 'roof over the mouth',
        stroke: pointsThrough([{ x: 1.7, y: 5.6 }, { x: LEVEL_21_MOUTH_X, y: 5.2 }, { x: 4.5, y: 7.2 }]),
      },
      {
        name: 'closed box as a plug in the neck',
        stroke: [
          { x: 2.65, y: 7.4 }, { x: 2.95, y: 7.4 }, { x: 3.25, y: 7.4 }, { x: 3.55, y: 7.4 }, { x: 3.55, y: 7.75 },
          { x: 3.55, y: 8.1 }, { x: 3.25, y: 8.1 }, { x: 2.95, y: 8.1 }, { x: 2.65, y: 8.1 }, { x: 2.65, y: 7.75 },
          { x: 2.65, y: 7.45 },
        ],
      },
      {
        name: 'closed loop around the landing place',
        stroke: [
          { x: 3, y: 14.15 }, { x: 2.52, y: 14.02 }, { x: 2.18, y: 13.68 }, { x: 2.05, y: 13.2 }, { x: 2.18, y: 12.72 },
          { x: 2.52, y: 12.38 }, { x: 3, y: 12.25 }, { x: 3.48, y: 12.38 }, { x: 3.82, y: 12.72 }, { x: 3.95, y: 13.2 },
          { x: 3.82, y: 13.68 }, { x: 3.48, y: 14.02 }, { x: 3.05, y: 14.15 },
        ],
      },
    ],
  },
  // 22: a line that lies on both lips of the hole in the floor of the hive's chamber.
  {
    solutionStroke: pointsThrough([{ x: 1.2, y: 5 }, { x: 4.2, y: 5 }]),
    lazyStrokes: [
      { name: 'cup close around the hive', stroke: arcAround({ x: 2.7, y: 3.95 }, 0.8, -20, 200) },
      { name: 'closed loop close around the hive', stroke: arcAround({ x: 2.7, y: 3.95 }, 0.8, 0, 360) },
      { name: 'line a little shorter than the hole', stroke: pointsThrough([{ x: 1.9, y: 5.2 }, { x: 3.5, y: 5.2 }]) },
      {
        name: 'heavy line under the hole',
        stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 1.7, y: 6.7 }, { x: 4.6, y: 6.6 }])),
      },
      { name: 'heavy lid of 3.5 m across the valley', stroke: tracedUntilInkRunsOut(flatLine(1.75, 3.5, 10.3)) },
      { name: 'lid of 5.5 m across the valley', stroke: flatLine(0.75, 5.5, 10) },
      { name: 'heavy arch over the landing place', stroke: tracedUntilInkRunsOut(arcAround({ x: 3.5, y: 13 }, 1.2, 170, 370)) },
    ],
  },
  // 23: a line that lies on both knobs and goes down behind the upper one.
  {
    solutionStroke: pointsThrough([{ x: 3.65, y: 6.13 }, { x: 6.35, y: 3.92 }, { x: 7.87, y: 3.92 }, { x: 7.87, y: 5.32 }]),
    lazyStrokes: [
      {
        name: 'solution without the leg behind the upper knob',
        stroke: pointsThrough([{ x: 3.15, y: 6.18 }, { x: 6.35, y: 3.92 }, { x: 7.87, y: 3.92 }]),
      },
      { name: 'heavy line of 2.5 m in the mouth, close over the pet', stroke: tracedUntilInkRunsOut(flatLine(3.75, 2.5, 6.5)) },
      { name: 'heavy lid of 3.5 m on the mouth', stroke: tracedUntilInkRunsOut(flatLine(4.25, 3.5, 4.25)) },
      { name: 'lid of 5.5 m on the knobs', stroke: flatLine(3.25, 5.5, 4.25) },
      { name: 'lid of 6.5 m on the knobs', stroke: flatLine(2.25, 6.5, 4.25) },
      {
        name: 'lid from side to side of the screen',
        stroke: flatLine(
          NEAREST_LINE_TO_SCREEN_SIDE_METERS, WORLD_WIDTH_METERS - 2 * NEAREST_LINE_TO_SCREEN_SIDE_METERS, 4.15,
        ),
      },
      { name: 'tent over the mouth', stroke: pointsThrough([{ x: 2.55, y: 8.2 }, { x: 5.5, y: 3.37 }, { x: 8.35, y: 4.85 }]) },
      { name: 'heavy loop close around the pet', stroke: tracedUntilInkRunsOut(arcAround({ x: 6.09, y: 7.4 }, 0.85, 0, 360)) },
    ],
  },
  // 24: a wedge that dips into the throat, with one arm along each side of the funnel.
  {
    solutionStroke: pointsThrough([{ x: 0.63, y: 6.3 }, { x: 2.25, y: 8.15 }, { x: 4.33, y: 6.3 }]),
    lazyStrokes: [
      { name: 'right arm of the wedge alone', stroke: pointsThrough([{ x: 2.02, y: 7.89 }, { x: 2.25, y: 8.15 }, { x: 4.33, y: 6.3 }]) },
      { name: 'heavy line across the funnel', stroke: tracedUntilInkRunsOut(flatLine(0.58, 3.82, 6.4)) },
      { name: 'heavy lid of 3.5 m that falls into the chamber', stroke: tracedUntilInkRunsOut(flatLine(1.13, 3.5, 5.18)) },
      { name: 'lid of 4.5 m that falls into the chamber', stroke: flatLine(1.13, 4.5, 5.18) },
      { name: 'lid of 8 m from the mountain over the hill', stroke: flatLine(0.89, 8, 5.18) },
      {
        name: 'closed box of 1.5 m in the funnel',
        stroke: pointsThrough([
          { x: 1.55, y: 6.25 }, { x: 3.05, y: 6.25 }, { x: 3.05, y: 7.75 }, { x: 1.55, y: 7.75 }, { x: 1.55, y: 6.3 },
        ]),
      },
      { name: 'closed loop in the funnel', stroke: arcAround({ x: 2.3, y: 6.5 }, 1, 0, 360) },
      { name: 'loop close around the pet', stroke: arcAround({ x: 2.88, y: 9.1 }, 0.85, 0, 360) },
    ],
  },
  // 25: a line hooked over the lip of the roof, whose long leg hangs before the doorway.
  {
    solutionStroke: pointsThrough([
      { x: 5.05, y: 5.05 }, { x: 4.45, y: 4.5 }, { x: 3.7, y: 4.5 }, { x: 3.05, y: 5 }, { x: 3.05, y: 10.6 },
    ]),
    lazyStrokes: [
      { name: 'leg of the solution without the hook', stroke: pointsThrough([{ x: 3.05, y: 5 }, { x: 3.05, y: 10.6 }]) },
      {
        name: 'hook that ends in the middle of the doorway',
        stroke: pointsThrough([
          { x: 5.05, y: 5.05 }, { x: 4.45, y: 4.5 }, { x: 3.7, y: 4.5 }, { x: 3.05, y: 5 }, { x: 3.05, y: 7.1 },
        ]),
      },
      {
        name: 'heavy wall in the doorway',
        stroke: tracedUntilInkRunsOut(pointsThrough([{ x: 4.05, y: 6.65 }, { x: 4.05, y: 8.05 }])),
      },
      { name: 'wall inside the cave', stroke: pointsThrough([{ x: 4.7, y: 6.2 }, { x: 5.2, y: 9.2 }]) },
      { name: 'line through the doorway to the end of the cave', stroke: flatLine(0.2, 8.1, 6.75) },
      { name: 'heavy lid across the cave', stroke: tracedUntilInkRunsOut(flatLine(5.1, 3.1, 8.8)) },
      { name: 'heavy lid of 7.5 m over the roof', stroke: tracedUntilInkRunsOut(flatLine(0.55, 7.5, 3.45)) },
      {
        name: 'line over the roof from side to side of the screen',
        stroke: flatLine(
          NEAREST_LINE_TO_SCREEN_SIDE_METERS, WORLD_WIDTH_METERS - 2 * NEAREST_LINE_TO_SCREEN_SIDE_METERS, 3.45,
        ),
      },
    ],
  },
];

function flatLine(leftX: number, lengthMeters: number, y: number): WorldPoint[] {
  return pointsThrough([{ x: leftX, y }, { x: leftX + lengthMeters, y }]);
}

// Degrees go clockwise on the screen from the right side of the circle: 180 to 360 is an arch, 0 to 180 is a cup.
function arcAround(center: WorldPoint, radiusMeters: number, fromDegrees: number, toDegrees: number): WorldPoint[] {
  const pointSpacingMeters = 0.32;
  const arcLengthMeters = ((toDegrees - fromDegrees) * Math.PI * radiusMeters) / 180;
  const intervalCount = Math.round(arcLengthMeters / pointSpacingMeters);
  return Array.from({ length: intervalCount + 1 }, (_, pointIndex) => {
    const angle = ((fromDegrees + ((toDegrees - fromDegrees) * pointIndex) / intervalCount) * Math.PI) / 180;
    return { x: center.x + Math.cos(angle) * radiusMeters, y: center.y + Math.sin(angle) * radiusMeters };
  });
}

// Beyond the cliff it goes on along the slope of the hillside, in the air.
function level21PointAboveHillside(x: number): WorldPoint {
  const hillsideStartY = 5.06;
  const hillsideSlope = 0.5774;
  return { x, y: hillsideStartY + x * hillsideSlope - LINE_ABOVE_GROUND_METERS / Math.cos(Math.atan(hillsideSlope)) };
}

// Its left end is just above the hillside. A lid too long to be centered on the mouth starts at the side of the screen.
function level21FlatLid(lengthMeters: number): WorldPoint[] {
  const leftX = Math.max(NEAREST_LINE_TO_SCREEN_SIDE_METERS, LEVEL_21_MOUTH_X - lengthMeters / 2);
  const { y } = level21PointAboveHillside(leftX);
  return pointsThrough([{ x: leftX, y }, { x: leftX + lengthMeters, y }]);
}

registerStrongBeeLevelTests(LEVELS_21_TO_25, 21, LEVEL_SOLUTIONS);
