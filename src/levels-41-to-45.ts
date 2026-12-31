import type { LevelDefinition } from './level-definitions';

// The lifting-bee levels: no bombs, saws or lava, and light bees. The bees grab the line, carry it up and throw it
// aside, and ink never makes it too heavy for them, so a line that only rests on the terrain is lost and the one that
// holds is the one whose shape is caught under terrain when it is pulled up.
export const LEVELS_41_TO_45: LevelDefinition[] = [
  // 41: both rims of the mouth are undercut, so a bar that reaches under both is caught when it is pulled up; a lid, a plug or a cap on the rims has nothing over it and is carried away. The pockets are less than a meter deep, because a bar can slide by the depth of one pocket before it leaves the other rim: the deeper they are, the longer the range of bars that win only by luck. The pit is narrower than the mouth, so an arch or a loop around the pet comes out between the rims. The floor falls to its middle and keeps the pet under the middle of the mouth, with the first hive right above, so the bees pull the bar up and not aside. The ground to the right of the mouth has no hollow: bees that drop into one with a thrown line are stuck there and never sting. The second hive opens later, so its bees come when a wide lid has already been thrown, and it is on the left because the long lids are thrown to the right.
  {
    petStarts: [{ x: 2.9, y: 9.35 }],
    terrainPolygons: [
      [{ x: 0, y: 4.6 }, { x: 0.7, y: 5.7 }, { x: 0.7, y: 7.9 }, { x: 0, y: 7.9 }],
      [{ x: 0.7, y: 5.7 }, { x: 1.25, y: 5.7 }, { x: 1.4, y: 5.85 }, { x: 1.4, y: 6.85 }, { x: 0.7, y: 6.85 }],
      [{ x: 0, y: 7.9 }, { x: 1.5, y: 7.9 }, { x: 1.5, y: 17 }, { x: 0, y: 17 }],
      [{ x: 1.5, y: 9.6 }, { x: 2.9, y: 10 }, { x: 2.9, y: 17 }, { x: 1.5, y: 17 }],
      [{ x: 2.9, y: 10 }, { x: 4.3, y: 9.6 }, { x: 4.3, y: 17 }, { x: 2.9, y: 17 }],
      [{ x: 4.4, y: 5.75 }, { x: 5.1, y: 5.9 }, { x: 5.1, y: 6.85 }, { x: 4.4, y: 6.85 }],
      [{ x: 5.1, y: 5.9 }, { x: 9, y: 6.9 }, { x: 9, y: 17 }, { x: 5.1, y: 17 }],
      [{ x: 4.3, y: 7.9 }, { x: 5.1, y: 7.9 }, { x: 5.1, y: 17 }, { x: 4.3, y: 17 }],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [],
    lavaDrippers: [],
    boulders: [],
    bombs: [],
    sawBlades: [],
    beeHives: [
      { x: 2.9, y: 2, beeCount: 5, releaseSeconds: 0.5 },
      { x: 1.4, y: 1.2, beeCount: 3, releaseSeconds: 1.5 },
    ],
    beesLiftDrawnLine: true,
    inkLimitMeters: 12.2,
  },
  // 42: only the left rim is undercut and the right one is a plain wall, so a bar under the left rim turns around it and swings out. A foot at the other end, down into the pit, is what stops the turn: the tip of the foot is below the rim, so turning up drives it into the right wall. The wall is straight for its whole height, because the foot holds only while it has a wall beside it. The floor has a ridge right of the pet, which keeps the pet at the left wall and leaves the place of the foot free.
  {
    petStarts: [{ x: 2.45, y: 8.85 }],
    terrainPolygons: [
      [{ x: 0, y: 4.4 }, { x: 0.5, y: 5.4 }, { x: 0.5, y: 7.6 }, { x: 0, y: 7.6 }],
      [{ x: 0.5, y: 5.4 }, { x: 1.5, y: 5.5 }, { x: 1.7, y: 5.7 }, { x: 1.7, y: 6.6 }, { x: 0.5, y: 6.6 }],
      [{ x: 0, y: 7.6 }, { x: 1.7, y: 7.6 }, { x: 1.7, y: 17 }, { x: 0, y: 17 }],
      [{ x: 1.7, y: 9.65 }, { x: 2.9, y: 9.4 }, { x: 2.9, y: 17 }, { x: 1.7, y: 17 }],
      [{ x: 2.9, y: 9.4 }, { x: 4, y: 9.95 }, { x: 4, y: 17 }, { x: 2.9, y: 17 }],
      [{ x: 4, y: 5.9 }, { x: 5, y: 5.9 }, { x: 9, y: 6.8 }, { x: 9, y: 17 }, { x: 4, y: 17 }],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [],
    lavaDrippers: [],
    boulders: [],
    bombs: [],
    sawBlades: [],
    beeHives: [
      { x: 2.9, y: 1.9, beeCount: 5, releaseSeconds: 0.5 },
      { x: 1.2, y: 1.2, beeCount: 3, releaseSeconds: 1.5 },
    ],
    beesLiftDrawnLine: true,
    inkLimitMeters: 15.3,
  },
  // 43: the pet stands on a pillar as high as the rims, so no straight bar passes under both of them. The line is a hat: it goes over the pet and its brim reaches under the two undercut rims. The mouth is less than half a meter wider than the hat on each side, so the hat cannot slide far enough to free one brim. It is also wider than a dome drawn around the pet: in a mouth as wide as the dome, the dome jams between the rims and wins without a brim. The pillar is narrow, so there is room to draw the sides of the hat between it and the rims. The ground falls steeply to the right, so a thrown lid slides away and does not come to rest over the pet.
  {
    petStarts: [{ x: 3.7, y: 6.3 }],
    terrainPolygons: [
      [{ x: 0, y: 3.7 }, { x: 0.9, y: 4.55 }, { x: 0.9, y: 7.9 }, { x: 0, y: 7.9 }],
      [{ x: 0.9, y: 4.55 }, { x: 1.75, y: 4.8 }, { x: 1.9, y: 4.95 }, { x: 1.9, y: 6.8 }, { x: 0.9, y: 6.8 }],
      [{ x: 0, y: 7.9 }, { x: 3.2, y: 7.9 }, { x: 3.2, y: 17 }, { x: 0, y: 17 }],
      [{ x: 3.2, y: 6.75 }, { x: 3.7, y: 6.85 }, { x: 3.7, y: 17 }, { x: 3.2, y: 17 }],
      [{ x: 3.7, y: 6.85 }, { x: 4.2, y: 6.75 }, { x: 4.2, y: 17 }, { x: 3.7, y: 17 }],
      [{ x: 4.2, y: 7.9 }, { x: 6.5, y: 7.9 }, { x: 6.5, y: 17 }, { x: 4.2, y: 17 }],
      [{ x: 5.5, y: 6.25 }, { x: 5.65, y: 6.1 }, { x: 6.5, y: 6.45 }, { x: 6.5, y: 6.8 }, { x: 5.5, y: 6.8 }],
      [{ x: 6.5, y: 6.45 }, { x: 9, y: 9.5 }, { x: 9, y: 17 }, { x: 6.5, y: 17 }],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [],
    lavaDrippers: [],
    boulders: [],
    bombs: [],
    sawBlades: [],
    beeHives: [
      { x: 3.7, y: 1.9, beeCount: 5, releaseSeconds: 0.5 },
      { x: 1, y: 1.2, beeCount: 3, releaseSeconds: 1.5 },
    ],
    beesLiftDrawnLine: true,
    inkLimitMeters: 25.5,
  },
  // 44: a pit on a hillside with an overhang on its uphill side only. A slanted bar starts deep under the overhang and ends low at the downhill wall: when it is pulled up it is caught under the overhang, and its other end is wedged against the wall, because the bar is longer than the way from the overhang to the top of that wall. The overhang ends in a tooth that hangs down, so the bar is caught at one place and the length that holds is nearly the same wherever the bees pull. The pet lies in the low corner on the uphill side, under the high end of the bar, and the ridge beside it keeps it there. The hillside goes on falling after the pit, so a thrown lid slides away from it.
  {
    petStarts: [{ x: 2.65, y: 9.25 }],
    terrainPolygons: [
      [{ x: 0, y: 4.1 }, { x: 0.45, y: 4.33 }, { x: 0.45, y: 7.4 }, { x: 0, y: 7.4 }],
      [{ x: 0.45, y: 4.33 }, { x: 2.05, y: 5.13 }, { x: 2.2, y: 5.35 }, { x: 2.2, y: 5.6 }, { x: 0.45, y: 5.6 }],
      [{ x: 1.5, y: 5.6 }, { x: 2.2, y: 5.6 }, { x: 2.2, y: 6.8 }, { x: 1.5, y: 6.8 }],
      [{ x: 0, y: 7.4 }, { x: 0.45, y: 7.4 }, { x: 2, y: 8.2 }, { x: 2, y: 17 }, { x: 0, y: 17 }],
      [{ x: 2, y: 10.15 }, { x: 3.4, y: 9.55 }, { x: 3.4, y: 17 }, { x: 2, y: 17 }],
      [{ x: 3.4, y: 9.55 }, { x: 4.8, y: 9.75 }, { x: 4.8, y: 17 }, { x: 3.4, y: 17 }],
      [{ x: 4.8, y: 6.7 }, { x: 9, y: 9.1 }, { x: 9, y: 17 }, { x: 4.8, y: 17 }],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [],
    lavaDrippers: [],
    boulders: [],
    bombs: [],
    sawBlades: [],
    beeHives: [
      { x: 3.8, y: 1.9, beeCount: 5, releaseSeconds: 0.5 },
      { x: 2.3, y: 1.2, beeCount: 3, releaseSeconds: 1.5 },
    ],
    beesLiftDrawnLine: true,
    inkLimitMeters: 12.6,
  },
  // 45: the pet is in a cave in a cliff and the hives hang to the side, so what has to be closed is an opening in a wall. A curtain on the ground outside is carried away. The one that holds stands inside, like a sliding door: its top is behind the lip of the roof and its bottom is in the ditch behind the edge of the ground, and pulling it up only pushes it into the roof. The tooth on the inner side of the roof stops the top of the curtain from falling into the cave. The outer face of the lip slants, so a plug whose stem lies under it slides out instead of being caught. The cave is deep and its roof is high over the pet, so a dome or an arch around the pet does not reach the ditch and is lifted off. The ground outside falls away from the cave, so a thrown curtain does not come to rest in front of the opening, and the hives hang low, or the bees gather on the cliff and do not find the way in.
  {
    petStarts: [{ x: 1.75, y: 8.95 }],
    terrainPolygons: [
      [{ x: 0, y: 4.4 }, { x: 3.6, y: 4.6 }, { x: 5.3, y: 5.6 }, { x: 5.3, y: 6.7 }, { x: 0, y: 6.7 }],
      [{ x: 3.15, y: 6.7 }, { x: 3.6, y: 6.7 }, { x: 3.6, y: 7.8 }, { x: 3.3, y: 7.8 }],
      [{ x: 0, y: 6.7 }, { x: 0.9, y: 6.7 }, { x: 1.1, y: 7.2 }, { x: 1.1, y: 9.7 }, { x: 0, y: 9.7 }],
      [{ x: 0, y: 9.7 }, { x: 1.1, y: 9.7 }, { x: 1.1, y: 17 }, { x: 0, y: 17 }],
      [{ x: 1.1, y: 9.7 }, { x: 3.6, y: 9.55 }, { x: 3.6, y: 17 }, { x: 1.1, y: 17 }],
      [{ x: 4.7, y: 6.7 }, { x: 5.3, y: 6.7 }, { x: 5.3, y: 6.9 }, { x: 4.85, y: 7.95 }, { x: 4.7, y: 7.95 }],
      [{ x: 3.6, y: 10.7 }, { x: 4.7, y: 10.7 }, { x: 4.7, y: 17 }, { x: 3.6, y: 17 }],
      [{ x: 4.7, y: 9.35 }, { x: 9, y: 11.15 }, { x: 9, y: 17 }, { x: 4.7, y: 17 }],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [],
    lavaDrippers: [],
    boulders: [],
    bombs: [],
    sawBlades: [],
    beeHives: [
      { x: 7.4, y: 5.4, beeCount: 5, releaseSeconds: 0.5 },
      { x: 7.6, y: 7.2, beeCount: 3, releaseSeconds: 1.5 },
    ],
    beesLiftDrawnLine: true,
    inkLimitMeters: 9.3,
  },
];
