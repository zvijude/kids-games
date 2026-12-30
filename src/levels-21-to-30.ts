import type { LevelDefinition } from './level-definitions';

// The strong-bee levels: no bombs, saws or lava. The bees are heavy enough to shove aside a line that only rests on
// the ground, so the shape of the terrain decides which line holds.
export const LEVELS_21_TO_30: LevelDefinition[] = [
  // 21: the mouth of the pit is on a hillside that ends in a cliff, so a lid of any length, a roof or a line that follows the ground slides down and falls off, and heavy bees come in. A lid whose middle dips into the neck is held by the walls of the neck. The neck is too narrow to draw a loop around the pet, and the chamber is off the middle of the neck, so the pet keeps rolling and the run does not end early. The short level lip at the lower rim lets a perfectly straight line slide too: without it such a line catches on the corner of the rim.
  {
    petStarts: [{ x: 3.1, y: 9 }],
    terrainPolygons: [
      [{ x: 0, y: 5.06 }, { x: 2.32, y: 6.4 }, { x: 2.32, y: 10.02 }, { x: 0, y: 10.02 }],
      [{ x: 0, y: 10.02 }, { x: 2.32, y: 10.02 }, { x: 1.5, y: 10.29 }, { x: 0, y: 10.29 }],
      [{ x: 0, y: 10.29 }, { x: 1.5, y: 10.29 }, { x: 0.91, y: 10.79 }, { x: 0, y: 10.79 }],
      [{ x: 0, y: 10.79 }, { x: 0.91, y: 10.79 }, { x: 0.53, y: 11.45 }, { x: 0, y: 11.45 }],
      [{ x: 0, y: 11.45 }, { x: 0.53, y: 11.45 }, { x: 0.4, y: 12.2 }, { x: 0, y: 12.2 }],
      [{ x: 0, y: 12.2 }, { x: 0.4, y: 12.2 }, { x: 0.53, y: 12.95 }, { x: 0, y: 12.95 }],
      [{ x: 0, y: 12.95 }, { x: 0.53, y: 12.95 }, { x: 0.91, y: 13.61 }, { x: 0, y: 13.61 }],
      [{ x: 0, y: 13.61 }, { x: 0.91, y: 13.61 }, { x: 0.91, y: 17 }, { x: 0, y: 17 }],
      [{ x: 3.88, y: 7.47 }, { x: 4.18, y: 7.47 }, { x: 5.1, y: 8.01 }, { x: 5.24, y: 10.41 }, { x: 3.88, y: 10.41 }],
      [{ x: 3.88, y: 10.41 }, { x: 5.24, y: 10.41 }, { x: 5.26, y: 10.79 }, { x: 4.29, y: 10.79 }],
      [{ x: 4.29, y: 10.79 }, { x: 5.26, y: 10.79 }, { x: 5.3, y: 11.45 }, { x: 4.67, y: 11.45 }],
      [{ x: 4.67, y: 11.45 }, { x: 5.3, y: 11.45 }, { x: 5.34, y: 12.2 }, { x: 4.8, y: 12.2 }],
      [{ x: 4.8, y: 12.2 }, { x: 5.34, y: 12.2 }, { x: 5.38, y: 12.95 }, { x: 4.67, y: 12.95 }],
      [{ x: 4.67, y: 12.95 }, { x: 5.38, y: 12.95 }, { x: 5.42, y: 13.61 }, { x: 4.29, y: 13.61 }],
      [{ x: 4.29, y: 13.61 }, { x: 5.42, y: 13.61 }, { x: 5.5, y: 15 }, { x: 5.5, y: 17 }, { x: 4.29, y: 17 }],
      [{ x: 5.5, y: 15 }, { x: 9, y: 15 }, { x: 9, y: 17 }, { x: 5.5, y: 17 }],
      [{ x: 0.91, y: 13.61 }, { x: 1.5, y: 14.11 }, { x: 1.5, y: 17 }, { x: 0.91, y: 17 }],
      [{ x: 1.5, y: 14.11 }, { x: 2.22, y: 14.37 }, { x: 2.22, y: 17 }, { x: 1.5, y: 17 }],
      [{ x: 2.22, y: 14.37 }, { x: 2.98, y: 14.37 }, { x: 2.98, y: 17 }, { x: 2.22, y: 17 }],
      [{ x: 2.98, y: 14.37 }, { x: 3.7, y: 14.11 }, { x: 3.7, y: 17 }, { x: 2.98, y: 17 }],
      [{ x: 3.7, y: 14.11 }, { x: 4.29, y: 13.61 }, { x: 4.29, y: 17 }, { x: 3.7, y: 17 }],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [],
    lavaDrippers: [],
    boulders: [],
    bombs: [],
    sawBlades: [],
    beeHives: [
      { x: 1.2, y: 3, beeCount: 16, releaseSeconds: 1.5 },
      { x: 7.6, y: 4.6, beeCount: 5, releaseSeconds: 1.5 },
    ],
    beeDensity: 14,
    inkLimitMeters: 12.8,
  },
];
