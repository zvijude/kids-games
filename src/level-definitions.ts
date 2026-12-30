export const WORLD_WIDTH_METERS = 9;
export const WORLD_HEIGHT_METERS = 16;

export type WorldPoint = { x: number; y: number };
export type TerrainBox = { centerX: number; centerY: number; width: number; height: number; angleRadians: number };
export type BeeHive = { x: number; y: number; beeCount: number };
export type LevelDefinition = {
  petStart: WorldPoint;
  terrainBoxes: TerrainBox[];
  beeHives: BeeHive[];
  inkLimitMeters: number;
  threeStarInkMeters: number;
  twoStarInkMeters: number;
};

// The ground reaches far outside the world so that a screen wider or taller than 9:16 shows ground, not void.
function groundBox(topY: number): TerrainBox {
  const bottomY = 40;
  return { centerX: 4.5, centerY: (topY + bottomY) / 2, width: 49, height: bottomY - topY, angleRadians: 0 };
}

// petStart must touch the terrain under it (pet radius 0.45): a pet that starts in the air drops onto it when the
// run begins, and one that starts inside it is pushed out.
export const LEVEL_DEFINITIONS: LevelDefinition[] = [
  // 1: flat ground, one hive. An arch over the pet.
  {
    petStart: { x: 4.5, y: 12.05 },
    terrainBoxes: [groundBox(12.5)],
    beeHives: [{ x: 7.3, y: 4.5, beeCount: 6 }],
    inkLimitMeters: 12,
    threeStarInkMeters: 5.5,
    twoStarInkMeters: 8,
  },
  // 2: flat ground, a hive on each side. An arch closed on both sides.
  {
    petStart: { x: 3.6, y: 12.55 },
    terrainBoxes: [groundBox(13)],
    beeHives: [
      { x: 1.4, y: 5, beeCount: 5 },
      { x: 7.6, y: 5, beeCount: 5 },
    ],
    inkLimitMeters: 11,
    threeStarInkMeters: 5,
    twoStarInkMeters: 7.5,
  },
  // 3: the top of a narrow pillar. An upside-down U that hangs on the pet with its legs beside the pillar.
  {
    petStart: { x: 4.5, y: 8.05 },
    terrainBoxes: [groundBox(14), { centerX: 4.5, centerY: 11.25, width: 1.1, height: 5.5, angleRadians: 0 }],
    beeHives: [{ x: 1.3, y: 6.5, beeCount: 7 }],
    inkLimitMeters: 13,
    threeStarInkMeters: 7,
    twoStarInkMeters: 9.5,
  },
  // 4: the bottom of a pit. A short lid across the two walls.
  {
    petStart: { x: 4.5, y: 13.55 },
    terrainBoxes: [
      groundBox(14),
      { centerX: 2.7, centerY: 11.5, width: 1.4, height: 5, angleRadians: 0 },
      { centerX: 6.3, centerY: 11.5, width: 1.4, height: 5, angleRadians: 0 },
    ],
    beeHives: [{ x: 4.5, y: 4, beeCount: 8 }],
    inkLimitMeters: 11,
    threeStarInkMeters: 3.7,
    twoStarInkMeters: 6,
  },
  // 5: a nook with a wall on the left and a roof. A plank that leans on the edge of the roof closes the open side.
  {
    petStart: { x: 3, y: 12.55 },
    terrainBoxes: [
      groundBox(13),
      { centerX: 1.8, centerY: 11.8, width: 0.6, height: 2.4, angleRadians: 0 },
      { centerX: 2.85, centerY: 10.4, width: 2.7, height: 0.4, angleRadians: 0 },
    ],
    beeHives: [{ x: 7.4, y: 8.5, beeCount: 9 }],
    inkLimitMeters: 11,
    threeStarInkMeters: 3.8,
    twoStarInkMeters: 6,
  },
  // 6: a slope, two full hives. An arch that stands square to the slope.
  {
    petStart: { x: 4.4867, y: 11.7988 },
    terrainBoxes: [groundBox(13), { centerX: 4, centerY: 14.2, width: 7, height: 4, angleRadians: 0.2 }],
    beeHives: [
      { x: 1.4, y: 5, beeCount: 8 },
      { x: 7.6, y: 5, beeCount: 8 },
    ],
    inkLimitMeters: 11,
    threeStarInkMeters: 5,
    twoStarInkMeters: 7.5,
  },
];
