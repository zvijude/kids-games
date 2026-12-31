import type { LevelDefinition } from './level-definitions';

// The lifting-bee levels: no bombs, saws or lava, and light bees. The bees grab the line, carry it up and throw it
// aside, and ink never makes it too heavy for them, so a line that only rests on the terrain is lost and the one that
// holds is the one whose shape is caught under terrain when it is pulled up.
export const LEVELS_41_TO_45: LevelDefinition[] = [
  // 41: both rims of the mouth are undercut, with a pocket about a meter deep under each. A line longer than the mouth and one pocket together is caught under both rims when it is pulled up; a lid, a plug or a cap on the rims has nothing over it and is carried away. The pit is narrower than the mouth, so an arch or a loop around the pet comes out between the rims. The floor of the pit slopes to the left, so the pet lies at the wall and leaves little room to draw around it. The ground to the right of the mouth has no hollow: bees that drop into one with a thrown line are stuck there and never sting. The second hive opens later, so its bees come when a wide lid has already been thrown and still find the mouth: with one hive such lids win too often.
  {
    petStarts: [{ x: 2.12, y: 9.3 }],
    terrainPolygons: [
      [{ x: 0, y: 4.6 }, { x: 0.4, y: 5.7 }, { x: 0.4, y: 8 }, { x: 0, y: 8 }],
      [{ x: 0.4, y: 5.7 }, { x: 1.25, y: 5.7 }, { x: 1.4, y: 5.85 }, { x: 1.4, y: 6.85 }, { x: 0.4, y: 6.8 }],
      [{ x: 0, y: 8 }, { x: 1.5, y: 8 }, { x: 1.5, y: 17 }, { x: 0, y: 17 }],
      [{ x: 1.5, y: 10 }, { x: 4.1, y: 9.7 }, { x: 4.1, y: 17 }, { x: 1.5, y: 17 }],
      [{ x: 4.4, y: 5.7 }, { x: 5.4, y: 5.96 }, { x: 5.4, y: 6.8 }, { x: 4.4, y: 6.85 }],
      [{ x: 5.4, y: 5.96 }, { x: 9, y: 6.9 }, { x: 9, y: 17 }, { x: 5.4, y: 17 }],
      [{ x: 4.1, y: 8 }, { x: 5.4, y: 8 }, { x: 5.4, y: 17 }, { x: 4.1, y: 17 }],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [],
    lavaDrippers: [],
    boulders: [],
    bombs: [],
    sawBlades: [],
    beeHives: [
      { x: 3.3, y: 2, beeCount: 5, releaseSeconds: 0.5 },
      { x: 0.8, y: 1.2, beeCount: 3, releaseSeconds: 1.5 },
    ],
    beesLiftDrawnLine: true,
    inkLimitMeters: 15.5,
  },
];
