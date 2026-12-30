import type { LevelDefinition } from './level-definitions';

// The solution stroke of every level is in levels-1-to-10.test.ts: a change to a layout is checked against it there.
export const LEVELS_1_TO_10: LevelDefinition[] = [
  // 1: flat ground and one hive. Solution: an arch over the dog.
  {
    petStarts: [{ x: 4.2, y: 11.4 }],
    terrainPolygons: [
      [
        { x: 0, y: 12 },
        { x: 9, y: 12 },
        { x: 9, y: 17 },
        { x: 0, y: 17 },
      ],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [],
    lavaDrippers: [],
    boulders: [],
    bombs: [],
    sawBlades: [],
    beeHives: [{ x: 7.2, y: 5.6, beeCount: 6, releaseSeconds: 0.3 }],
    inkLimitMeters: 13,
  },
  // 2: the dog stands beside a step. Solution: one plank leaning from the step to the small block that holds its foot.
  {
    petStarts: [{ x: 3.05, y: 11.4 }],
    terrainPolygons: [
      [
        { x: 0, y: 12 },
        { x: 9, y: 12 },
        { x: 9, y: 17 },
        { x: 0, y: 17 },
      ],
      [
        { x: 0, y: 9.8 },
        { x: 2.4, y: 9.8 },
        { x: 2.4, y: 12 },
        { x: 0, y: 12 },
      ],
      [
        { x: 4.6, y: 11.6 },
        { x: 5.2, y: 11.6 },
        { x: 5.2, y: 12 },
        { x: 4.6, y: 12 },
      ],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [],
    lavaDrippers: [],
    boulders: [],
    bombs: [],
    sawBlades: [],
    beeHives: [{ x: 6.8, y: 5.4, beeCount: 5, releaseSeconds: 0.3 }],
    inkLimitMeters: 9.8,
  },
  // 3: the dog rolls down to a gap over a lava lake, which burns it inside a cage too. Solution: a bridge over the gap, on which it rolls to the wall.
  {
    petStarts: [{ x: 1.7, y: 7.56 }],
    terrainPolygons: [
      [
        { x: 0, y: 7.6 },
        { x: 3.6, y: 8.9 },
        { x: 3.6, y: 9.6 },
        { x: 0, y: 9.6 },
      ],
      [
        { x: 6, y: 9.4 },
        { x: 6.7, y: 9.4 },
        { x: 6.7, y: 10.6 },
        { x: 6, y: 10.6 },
      ],
      // The nook before the wall: here the dog comes to rest at once, and the level ends without a wait.
      [
        { x: 6.7, y: 9.9 },
        { x: 8, y: 9.9 },
        { x: 8, y: 10.6 },
        { x: 6.7, y: 10.6 },
      ],
      [
        { x: 8, y: 7.8 },
        { x: 9, y: 7.8 },
        { x: 9, y: 10.6 },
        { x: 8, y: 10.6 },
      ],
      [
        { x: 0, y: 14.6 },
        { x: 9, y: 14.6 },
        { x: 9, y: 17 },
        { x: 0, y: 17 },
      ],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [{ centerX: 4.5, centerY: 13.6, width: 9, height: 2 }],
    lavaDrippers: [],
    boulders: [],
    bombs: [],
    sawBlades: [],
    beeHives: [],
    inkLimitMeters: 13.2,
  },
  // 4: the dog rolls out of a tunnel into a pit under dripping lava, and a loose roof slides away downhill. Solution: a roof with a leg hooked into the crack above the pit.
  {
    petStarts: [{ x: 1.65, y: 10.6 }],
    // The tunnel is too tight to draw in: a cap drawn on the dog itself would win.
    terrainPolygons: [
      [
        { x: 0, y: 6.9 },
        { x: 1.8, y: 7.8 },
        { x: 1.8, y: 9.875 },
        { x: 0, y: 9.245 },
      ],
      [
        { x: 1.8, y: 9.3 },
        { x: 2.8, y: 9.3 },
        { x: 2.8, y: 10.225 },
        { x: 1.8, y: 9.875 },
      ],
      [
        { x: 2.8, y: 8.3 },
        { x: 3.4, y: 8.6 },
        { x: 3.4, y: 10.435 },
        { x: 2.8, y: 10.225 },
      ],
      [
        { x: 0, y: 9.245 },
        { x: 0.9, y: 9.56 },
        { x: 0.9, y: 17 },
        { x: 0, y: 17 },
      ],
      [
        { x: 0.9, y: 11 },
        { x: 3.4, y: 11.875 },
        { x: 3.4, y: 17 },
        { x: 0.9, y: 17 },
      ],
      [
        { x: 5, y: 9.4 },
        { x: 9, y: 11.4 },
        { x: 9, y: 17 },
        { x: 5, y: 17 },
      ],
      // Lower than the tunnel: on one level, a line lying in the pit keeps the dog inside the tunnel.
      [
        { x: 3.4, y: 13.1 },
        { x: 5, y: 13.1 },
        { x: 5, y: 17 },
        { x: 3.4, y: 17 },
      ],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [],
    lavaDrippers: [
      { x: 3.75, y: 4, firstDropSeconds: 0.6, intervalSeconds: 1.1 },
      { x: 4.65, y: 4, firstDropSeconds: 1.1, intervalSeconds: 1.1 },
    ],
    boulders: [],
    bombs: [],
    sawBlades: [],
    beeHives: [],
    inkLimitMeters: 16,
  },
  // 5: a boulder rolls at the dog and shoves any loose line. Solution: a post planted in the narrow slot of the slope.
  {
    petStarts: [{ x: 5.8, y: 9.4 }],
    terrainPolygons: [
      [
        { x: 0, y: 7 },
        { x: 2.8, y: 8.68 },
        { x: 2.8, y: 17 },
        { x: 0, y: 17 },
      ],
      [
        { x: 3.6, y: 9.16 },
        { x: 5, y: 10 },
        { x: 5, y: 17 },
        { x: 3.6, y: 17 },
      ],
      [
        { x: 5, y: 10 },
        { x: 6.6, y: 10 },
        { x: 6.6, y: 17 },
        { x: 5, y: 17 },
      ],
      [
        { x: 2.8, y: 10.3 },
        { x: 3.6, y: 10.3 },
        { x: 3.6, y: 17 },
        { x: 2.8, y: 17 },
      ],
      [
        { x: 6.6, y: 13 },
        { x: 9, y: 13 },
        { x: 9, y: 17 },
        { x: 6.6, y: 17 },
      ],
      // The rock over the dog leaves no room for an awning on which the boulder would roll over it. It is this tall so that
      // a pile of line cannot lie on it and hang down in the boulder's way.
      [
        { x: 4.9, y: 5.4 },
        { x: 6.6, y: 5.4 },
        { x: 6.6, y: 8.55 },
        { x: 4.9, y: 8.55 },
      ],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [{ centerX: 7.8, centerY: 12, width: 2.4, height: 2 }],
    lavaDrippers: [],
    boulders: [{ x: 1, y: 6.95, radius: 0.55 }],
    bombs: [],
    sawBlades: [],
    beeHives: [],
    inkLimitMeters: 8.1,
  },
  // 6: bees push every shelter off the island into the lava. Solution: a tall tent hung over the floating rock, which holds it in place.
  {
    petStarts: [{ x: 4.4, y: 9.4 }],
    terrainPolygons: [
      [
        { x: 2.2, y: 10 },
        { x: 6.6, y: 10 },
        { x: 6.6, y: 10.6 },
        { x: 2.2, y: 10.6 },
      ],
      [
        { x: 3.9, y: 10.6 },
        { x: 4.9, y: 10.6 },
        { x: 4.9, y: 17 },
        { x: 3.9, y: 17 },
      ],
      [
        { x: 0, y: 14 },
        { x: 9, y: 14 },
        { x: 9, y: 17 },
        { x: 0, y: 17 },
      ],
      // Narrower than the dog: a wider rock leaves no room for a wobbling finger between it and the tent.
      [
        { x: 3.95, y: 7.4 },
        { x: 4.85, y: 7.4 },
        { x: 4.85, y: 8.65 },
        { x: 3.95, y: 8.65 },
      ],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [{ centerX: 4.5, centerY: 12.9, width: 9, height: 2.2 }],
    lavaDrippers: [],
    boulders: [],
    bombs: [],
    sawBlades: [],
    beeHives: [
      { x: 7.9, y: 5.8, beeCount: 3, releaseSeconds: 0.5 },
      { x: 0.9, y: 5.8, beeCount: 3, releaseSeconds: 0.5 },
    ],
    inkLimitMeters: 21.2,
  },
  // 7: a bomb rolls down and falls into the shaft of the dog's cave, where the blast throws the dog into lava. Solution: a bridge over the shaft, so the bomb rolls on and blows up the bees.
  {
    petStarts: [{ x: 5.65, y: 12.4 }],
    terrainPolygons: [
      [
        { x: 0, y: 7.6 },
        { x: 3.4, y: 9.2 },
        { x: 3.4, y: 17 },
        { x: 0, y: 17 },
      ],
      [
        { x: 4.5, y: 9.2 },
        { x: 6.2, y: 9.8 },
        { x: 6.2, y: 11.55 },
        { x: 4.5, y: 11.55 },
      ],
      [
        { x: 6.2, y: 9.8 },
        { x: 9, y: 8.9 },
        { x: 9, y: 11.55 },
        { x: 6.2, y: 11.55 },
      ],
      [
        { x: 8, y: 11.55 },
        { x: 9, y: 11.55 },
        { x: 9, y: 17 },
        { x: 8, y: 17 },
      ],
      // The dog stands at the end of this floor: a line that shields it from the blast still pushes it over the edge.
      [
        { x: 3.4, y: 13 },
        { x: 6.4, y: 13 },
        { x: 6.4, y: 17 },
        { x: 3.4, y: 17 },
      ],
      [
        { x: 6.4, y: 15 },
        { x: 8, y: 15 },
        { x: 8, y: 17 },
        { x: 6.4, y: 17 },
      ],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [{ centerX: 7.2, centerY: 14.1, width: 1.6, height: 1.8 }],
    lavaDrippers: [],
    boulders: [],
    // The bees cannot reach the dog and crowd in the hollow above it. The fuse lets the bomb roll in among them first.
    bombs: [{ x: 0.9, y: 7.55, fuseSeconds: 4 }],
    sawBlades: [],
    beeHives: [{ x: 7.6, y: 7.3, beeCount: 5, releaseSeconds: 0.6 }],
    inkLimitMeters: 9.1,
  },
  // 8: a saw chases the rolling dog into a dead end below a ledge. Solution: a ramp that lets the dog roll up onto the ledge.
  {
    petStarts: [{ x: 1, y: 6.85 }],
    // The slope flattens in stages: at one sharp bend the dog loses the speed it needs for the ramp.
    terrainPolygons: [
      [
        { x: 0, y: 6.8 },
        { x: 1.9, y: 8.5 },
        { x: 1.9, y: 17 },
        { x: 0, y: 17 },
      ],
      [
        { x: 1.9, y: 8.5 },
        { x: 3.2, y: 9.4 },
        { x: 3.2, y: 17 },
        { x: 1.9, y: 17 },
      ],
      [
        { x: 3.2, y: 9.4 },
        { x: 4.4, y: 9.85 },
        { x: 4.4, y: 17 },
        { x: 3.2, y: 17 },
      ],
      [
        { x: 4.4, y: 9.85 },
        { x: 6.2, y: 10 },
        { x: 6.2, y: 17 },
        { x: 4.4, y: 17 },
      ],
      [
        { x: 6.2, y: 9.2 },
        { x: 9, y: 9.7 },
        { x: 9, y: 17 },
        { x: 6.2, y: 17 },
      ],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [],
    lavaDrippers: [],
    boulders: [],
    bombs: [],
    sawBlades: [{ fromX: 0.6, fromY: 4.6, toX: 5.6, toY: 9.45, radius: 0.5, periodSeconds: 9 }],
    beeHives: [],
    inkLimitMeters: 8.8,
  },
  // 9: a cave with the hive in the next chamber, and a drip and lava where the bees push a shelter. Solution: a curtain on the bees' side of the doorway, which they push shut.
  {
    petStarts: [{ x: 4.2, y: 11.4 }],
    terrainPolygons: [
      [
        { x: 0, y: 4.2 },
        { x: 9, y: 4.2 },
        { x: 9, y: 6 },
        { x: 0, y: 6 },
      ],
      [
        { x: 5, y: 6 },
        { x: 5.4, y: 6 },
        { x: 5.4, y: 10.35 },
        { x: 5, y: 10.35 },
      ],
      // The shelf from which the curtain hangs.
      [
        { x: 5.4, y: 9.3 },
        { x: 6.25, y: 9.3 },
        { x: 6.25, y: 10.35 },
        { x: 5.4, y: 10.35 },
      ],
      [
        { x: 3.1, y: 12 },
        { x: 9, y: 12 },
        { x: 9, y: 17 },
        { x: 3.1, y: 17 },
      ],
      // The doorstep that stops the foot of the curtain.
      [
        { x: 5.3, y: 11.4 },
        { x: 6.25, y: 11.4 },
        { x: 6.25, y: 12 },
        { x: 5.3, y: 12 },
      ],
      [
        { x: 0, y: 14 },
        { x: 3.1, y: 14 },
        { x: 3.1, y: 17 },
        { x: 0, y: 17 },
      ],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [{ centerX: 1.55, centerY: 13, width: 3.1, height: 2 }],
    lavaDrippers: [{ x: 3, y: 6.4, firstDropSeconds: 1, intervalSeconds: 1.2 }],
    boulders: [],
    bombs: [],
    sawBlades: [],
    // Not above the shelf: bees that dive onto the shelf pack behind the curtain's hook and pry it off.
    // Eight bees: fewer do not push a heavy cap off the dog and into the lava.
    beeHives: [{ x: 8.1, y: 9.2, beeCount: 8, releaseSeconds: 0.6 }],
    inkLimitMeters: 10.6,
  },
  // 10: lava drips on one dog in a slot, a boulder rolls at the other. Solution: a post in the slot stops the boulder on top of it, and the boulder becomes the roof.
  {
    petStarts: [
      { x: 3.25, y: 11.4 },
      { x: 7.15, y: 10.45 },
    ],
    terrainPolygons: [
      [
        { x: 0, y: 7.05 },
        { x: 2.55, y: 8.2 },
        { x: 2.55, y: 17 },
        { x: 0, y: 17 },
      ],
      // This steep, or a wide roof over the second dog stays up and stops the boulder on top of the slot.
      [
        { x: 3.95, y: 8.83 },
        { x: 6.1, y: 11.05 },
        { x: 6.1, y: 17 },
        { x: 3.95, y: 17 },
      ],
      [
        { x: 2.55, y: 12 },
        { x: 3.95, y: 12 },
        { x: 3.95, y: 17 },
        { x: 2.55, y: 17 },
      ],
      [
        { x: 6.1, y: 11.05 },
        { x: 7.85, y: 11.05 },
        { x: 7.85, y: 17 },
        { x: 6.1, y: 17 },
      ],
      [
        { x: 7.85, y: 13.6 },
        { x: 9, y: 13.6 },
        { x: 9, y: 17 },
        { x: 7.85, y: 17 },
      ],
    ],
    spikeStrips: [],
    looseBoxes: [],
    lavaPools: [{ centerX: 8.425, centerY: 12.6, width: 1.15, height: 2 }],
    // The first drop lands after the boulder has reached the slot, so the boulder is in time to cover it.
    lavaDrippers: [
      { x: 2.8, y: 3.6, firstDropSeconds: 2, intervalSeconds: 1.2 },
      { x: 3.6, y: 3.6, firstDropSeconds: 2.6, intervalSeconds: 1.2 },
    ],
    // Wider than the slot, so it rests on the slot's edges instead of falling on the dog.
    boulders: [{ x: 0.9, y: 6.56, radius: 0.8 }],
    bombs: [],
    sawBlades: [],
    beeHives: [],
    inkLimitMeters: 11,
  },
];
