import type { LevelDefinition } from './level-definitions';

// The opening-bee levels (61 and on): the bees lift the line as in levels 41 to 60 (see the top of
// levels-41-to-45.ts), and a bee whose straight way to the pet is blocked by the line now flies around it wherever a
// way as wide as a bee is open. A line that only lies on the terrain is lifted by the first bees and entered by the
// next ones, so the line of levels 41 to 60, which was safe while no bee looked for the opening, loses here. A line
// wins only when it leaves no opening while it is in the air: something has to stop the lift, and each end has to
// stay nearer than a bee's width to terrain all the way up. An opening lasts about a second, so the hives that lift
// open early and a hive that opens at 1.5 seconds keeps bees free to fly through.
export const LEVELS_61_TO_65: LevelDefinition[] = [
  // 61: the rule and nothing else. One pet on the floor of a cavern, a shaft in its roof, an island of rock hanging in the mouth of the shaft, and on each side a bank that rises from the mouth to an upright cliff at the edge of the world. The line of levels 41 to 60 is a sling: down one side of the island, under it and up the other side, with an arm lying on each bank. The island stops the sling after 0.9 m of lift, and an arm that ends half a meter from its cliff is shut there while it lies down: a bee does not fit between its end and the rock. In the air the sling slides and tilts toward the side that is pulled, and the other end comes away from its cliff and leaves a chimney along the rock, far from the pet and to the side of it. A bee that aims straight at the pet never goes down a chimney it would have to fly away from the pet to reach, so against those bees the sling holds; a bee that looks for the way flies down the chimney, under the arm and down the slot beside the island. The solution is the same sling with arms that touch both cliffs: it cannot move far enough to either side to open a chimney. The cliffs are upright and higher than the lift, so a line between them stays between them; a lid from cliff to cliff with no sling under the island goes up between them until the bees throw it. The banks rise toward the cliffs so that a lifted arm slopes up and away from the pet and straight bees slide down it toward the island, away from its end. The slots beside the island are 1.2 m wide, room for the side of the sling and for a bee. The shaft opens into a cavern as wide as the world: in a pit no wider than the shaft a dome or an arch drawn around the pet wedges between the walls when it is lifted and scoops the pet out of reach. The two hives over the banks open first and lift; the hive high over the island opens at 1.5 seconds, and its bees are the ones still free when a chimney opens on either side.
  {
    petStarts: [{ x: 4.5, y: 10 }],
    terrainPolygons: [
      [{ x: 0, y: 3.2 }, { x: 0.9, y: 3.4 }, { x: 0.9, y: 5.7 }, { x: 0, y: 5.7 }],
      [{ x: 0, y: 5.7 }, { x: 0.9, y: 5.7 }, { x: 2.5, y: 6.6 }, { x: 2.5, y: 8.4 }, { x: 0, y: 8.4 }],
      [{ x: 8.1, y: 3.4 }, { x: 9, y: 3.2 }, { x: 9, y: 5.7 }, { x: 8.1, y: 5.7 }],
      [{ x: 6.5, y: 6.6 }, { x: 8.1, y: 5.7 }, { x: 9, y: 5.7 }, { x: 9, y: 8.4 }, { x: 6.5, y: 8.4 }],
      [{ x: 0, y: 10 }, { x: 4.5, y: 10.6 }, { x: 4.5, y: 17 }, { x: 0, y: 17 }],
      [{ x: 4.5, y: 10.6 }, { x: 9, y: 10 }, { x: 9, y: 17 }, { x: 4.5, y: 17 }],
      [{ x: 3.8, y: 7.3 }, { x: 3.7, y: 6.2 }, { x: 4.1, y: 5.6 }, { x: 4.9, y: 5.6 }, { x: 5.3, y: 6.2 }, { x: 5.2, y: 7.3 }],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [],
    lavaDrippers: [],
    boulders: [],
    bombs: [],
    sawBlades: [],
    beeHives: [
      { x: 2.9, y: 2, beeCount: 6, releaseSeconds: 0.3 },
      { x: 6.1, y: 2, beeCount: 6, releaseSeconds: 0.3 },
      { x: 4.5, y: 1.2, beeCount: 6, releaseSeconds: 1.5 },
    ],
    beesLiftDrawnLine: true,
    beesFlyThroughOpenings: true,
    inkLimitMeters: 32,
  },
];
