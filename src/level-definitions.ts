export const WORLD_WIDTH_METERS = 9;
export const WORLD_HEIGHT_METERS = 16;

export type WorldPoint = { x: number; y: number };
// Convex, 3 to 8 vertices: the physics engine takes no other polygon.
export type TerrainPolygon = WorldPoint[];
// A static deadly box. The spikes point along its local "up": angle 0 is up on the screen.
export type SpikeStrip = { centerX: number; centerY: number; width: number; height: number; angleRadians: number };
// A dynamic wooden piece.
export type LooseBox = { centerX: number; centerY: number; width: number; height: number; angleRadians: number };
export type BeeHive = { x: number; y: number; beeCount: number };
export type LevelDefinition = {
  petStarts: WorldPoint[];
  terrainPolygons: TerrainPolygon[];
  spikeStrips: SpikeStrip[];
  looseBoxes: LooseBox[];
  beeHives: BeeHive[];
};

// Below the visible bottom, so no gap shows under the terrain.
const TERRAIN_BOTTOM_Y = 17;
const BEES_OF_SINGLE_HIVE = 8;
const BEES_OF_EACH_OF_TWO_HIVES = 5;

function rectanglePolygon(leftX: number, topY: number, rightX: number, bottomY: number): TerrainPolygon {
  return [
    { x: leftX, y: topY },
    { x: rightX, y: topY },
    { x: rightX, y: bottomY },
    { x: leftX, y: bottomY },
  ];
}

// A petStart touches the terrain under it (pet radius 0.6). On flat terrain the pet then stays put when the run
// begins; on a slope it starts to roll, which is what those levels are about.
export const LEVEL_DEFINITIONS: LevelDefinition[] = [
  // 1: flat ground. An arch over the pet.
  {
    petStarts: [{ x: 4.2, y: 12.2 }],
    terrainPolygons: [rectanglePolygon(0, 12.8, 9, TERRAIN_BOTTOM_Y)],
    spikeStrips: [],
    looseBoxes: [],
    beeHives: [{ x: 7.2, y: 6.2, beeCount: BEES_OF_SINGLE_HIVE }],
  },
  // 2: beside a tall block. One straight stroke that leans on the block, its foot held by the curb.
  {
    petStarts: [{ x: 5.7, y: 11.6 }],
    terrainPolygons: [
      rectanglePolygon(0, 12.2, 9, TERRAIN_BOTTOM_Y),
      rectanglePolygon(6.4, 9.4, 9, 12.2),
      rectanglePolygon(2.9, 11.8, 3.4, 12.2),
    ],
    spikeStrips: [],
    looseBoxes: [],
    beeHives: [{ x: 1.6, y: 6, beeCount: BEES_OF_SINGLE_HIVE }],
  },
  // 3: the top of a narrow pillar. A hood that hangs on the pet with its legs beside the pillar.
  {
    petStarts: [{ x: 3.8, y: 7.8 }],
    terrainPolygons: [rectanglePolygon(3.3, 8.4, 4.3, 13.6), rectanglePolygon(0, 13.6, 9, TERRAIN_BOTTOM_Y)],
    spikeStrips: [],
    looseBoxes: [],
    beeHives: [{ x: 7.2, y: 5, beeCount: BEES_OF_SINGLE_HIVE }],
  },
  // 4: a closed cave with the hive inside. A partition between the hanging rock and the curb on the floor. The low
  // ceiling over the pet leaves no room for a roof.
  {
    petStarts: [{ x: 7.4, y: 11.2 }],
    terrainPolygons: [
      rectanglePolygon(0, 5, 9, 6.6),
      rectanglePolygon(0, 6.6, 0.9, 11.8),
      rectanglePolygon(8.1, 6.6, 9, 11.8),
      rectanglePolygon(0, 11.8, 9, TERRAIN_BOTTOM_Y),
      [
        { x: 4.6, y: 6.6 },
        { x: 5.6, y: 6.6 },
        { x: 5.1, y: 9 },
      ],
      rectanglePolygon(5.1, 11.4, 5.5, 11.8),
      rectanglePolygon(6.5, 6.6, 8.1, 10.45),
    ],
    spikeStrips: [],
    looseBoxes: [],
    beeHives: [{ x: 2.3, y: 8.3, beeCount: BEES_OF_SINGLE_HIVE }],
  },
  // 5: under a low overhang. A stroke that hooks over its edge and hangs in front of the pet; a straight plank falls.
  {
    petStarts: [{ x: 5.3, y: 11.4 }],
    terrainPolygons: [
      [
        { x: 4.4, y: 8.6 },
        { x: 9, y: 9.4 },
        { x: 9, y: 10.65 },
        { x: 4.4, y: 10.65 },
      ],
      rectanglePolygon(6.5, 10.65, 9, 12),
      rectanglePolygon(4.4, 12, 9, TERRAIN_BOTTOM_Y),
      // Steeper than the friction holds, so the foot of a plank slides away from the overhang.
      [
        { x: 0, y: 14.2 },
        { x: 4.4, y: 12 },
        { x: 4.4, y: TERRAIN_BOTTOM_Y },
        { x: 0, y: TERRAIN_BOTTOM_Y },
      ],
    ],
    spikeStrips: [],
    looseBoxes: [],
    beeHives: [{ x: 1.5, y: 8, beeCount: BEES_OF_SINGLE_HIVE }],
  },
  // 6: a tilted ledge above a spiked floor. A stroke that hooks on the peg and closes the open end of the ledge.
  {
    petStarts: [{ x: 3.2455, y: 8.0929 }],
    terrainPolygons: [
      rectanglePolygon(0, 7.5, 1.6, 9.5),
      rectanglePolygon(0.9, 6.9, 1.3, 7.5),
      [
        { x: 1.6, y: 8.3 },
        { x: 4.2, y: 8.95 },
        { x: 4.2, y: 9.5 },
        { x: 1.6, y: 9.5 },
      ],
      rectanglePolygon(0, 14, 9, TERRAIN_BOTTOM_Y),
    ],
    spikeStrips: [{ centerX: 4.5, centerY: 13.75, width: 9, height: 0.5, angleRadians: 0 }],
    looseBoxes: [],
    beeHives: [{ x: 7, y: 10.6, beeCount: BEES_OF_SINGLE_HIVE }],
  },
  // 7: the pet rolls down a slope toward the hive. A shed that stands against the bump and stops it.
  {
    petStarts: [{ x: 1.5683, y: 7.7133 }],
    terrainPolygons: [
      [
        { x: 0, y: 7.6 },
        { x: 6, y: 10.6 },
        { x: 6, y: TERRAIN_BOTTOM_Y },
        { x: 0, y: TERRAIN_BOTTOM_Y },
      ],
      rectanglePolygon(6, 10.6, 9, TERRAIN_BOTTOM_Y),
      [
        { x: 3.8, y: 9.1 },
        { x: 4.4, y: 9.4 },
        { x: 4.4, y: 9.8 },
        { x: 3.8, y: 9.5 },
      ],
    ],
    spikeStrips: [],
    looseBoxes: [],
    beeHives: [{ x: 7.5, y: 8.3, beeCount: BEES_OF_SINGLE_HIVE }],
  },
  // 8: the hive is at the bottom of a shaft. A lid on the shaft, far from the pet: the pet stands in a low tunnel that
  // ends above spikes, so there is no room for a roof and a plug beside it is pushed out together with it.
  {
    petStarts: [{ x: 6.6, y: 9.4 }],
    terrainPolygons: [
      rectanglePolygon(0, 9.6, 1.6, 11.7),
      rectanglePolygon(2.9, 9.6, 5.1, 11.7),
      rectanglePolygon(5.1, 10, 7.5, 11.7),
      rectanglePolygon(4.8, 9.2, 5.1, 9.6),
      rectanglePolygon(5.6, 7.7, 7.7, 8.65),
      rectanglePolygon(0, 11.7, 9, TERRAIN_BOTTOM_Y),
    ],
    spikeStrips: [{ centerX: 8.25, centerY: 11.45, width: 1.5, height: 0.5, angleRadians: 0 }],
    looseBoxes: [],
    beeHives: [{ x: 2.25, y: 10.9, beeCount: BEES_OF_SINGLE_HIVE }],
  },
  // 9: two pets on shelves of different heights with a spike pit between them. One bridge over everything.
  {
    petStarts: [
      { x: 2.5, y: 9.6 },
      { x: 6.9, y: 10.6 },
    ],
    terrainPolygons: [
      rectanglePolygon(0, 10.2, 3.6, TERRAIN_BOTTOM_Y),
      rectanglePolygon(3.6, 13.6, 9, TERRAIN_BOTTOM_Y),
      rectanglePolygon(5.7, 11.2, 7.8, 13.6),
      rectanglePolygon(7.8, 12, 9, 13.6),
    ],
    spikeStrips: [{ centerX: 4.65, centerY: 13.35, width: 2.1, height: 0.5, angleRadians: 0 }],
    looseBoxes: [],
    beeHives: [
      { x: 1.3, y: 4.8, beeCount: BEES_OF_EACH_OF_TWO_HIVES },
      { x: 8.1, y: 7, beeCount: BEES_OF_EACH_OF_TWO_HIVES },
    ],
  },
  // 10: the pet stands on the heavy end of a seesaw above spikes. The weight of the line keeps the seesaw level.
  {
    petStarts: [{ x: 4.1, y: 8.65 }],
    terrainPolygons: [rectanglePolygon(1.7, 9.5, 3.1, 13.4), rectanglePolygon(0, 13.4, 9, TERRAIN_BOTTOM_Y)],
    spikeStrips: [
      { centerX: 0.85, centerY: 13.15, width: 1.7, height: 0.5, angleRadians: 0 },
      { centerX: 6.05, centerY: 13.15, width: 5.9, height: 0.5, angleRadians: 0 },
    ],
    looseBoxes: [{ centerX: 2.6, centerY: 9.375, width: 4.9, height: 0.25, angleRadians: 0 }],
    beeHives: [{ x: 7.4, y: 4.6, beeCount: BEES_OF_SINGLE_HIVE }],
  },
  // 11: a long slope with spikes at its foot. A hood whose tail runs down the slope and braces on the right wall.
  {
    petStarts: [{ x: 2.3487, y: 7.9404 }],
    terrainPolygons: [
      [
        { x: 0, y: 7 },
        { x: 7, y: 12 },
        { x: 7, y: TERRAIN_BOTTOM_Y },
        { x: 0, y: TERRAIN_BOTTOM_Y },
      ],
      rectanglePolygon(7, 12.6, 9, TERRAIN_BOTTOM_Y),
    ],
    spikeStrips: [{ centerX: 8, centerY: 12.35, width: 2, height: 0.5, angleRadians: 0 }],
    looseBoxes: [],
    beeHives: [{ x: 7.2, y: 6.4, beeCount: BEES_OF_SINGLE_HIVE }],
  },
  // 12: a pet that rolls toward a spike pit and a pet beside a block on a post. An M that holds one and covers both.
  {
    petStarts: [
      { x: 1.518, y: 8.6412 },
      { x: 6.2, y: 9.8 },
    ],
    terrainPolygons: [
      [
        { x: 0, y: 8.4 },
        { x: 3.2, y: 10.4 },
        { x: 3.2, y: TERRAIN_BOTTOM_Y },
        { x: 0, y: TERRAIN_BOTTOM_Y },
      ],
      rectanglePolygon(3.2, 10.4, 4, TERRAIN_BOTTOM_Y),
      rectanglePolygon(4, 12.6, 5.2, TERRAIN_BOTTOM_Y),
      rectanglePolygon(5.2, 10.4, 9, TERRAIN_BOTTOM_Y),
    ],
    spikeStrips: [{ centerX: 4.6, centerY: 12.35, width: 1.2, height: 0.5, angleRadians: 0 }],
    looseBoxes: [
      { centerX: 8, centerY: 9.5, width: 0.35, height: 1.8, angleRadians: 0 },
      { centerX: 8, centerY: 8.3, width: 1.4, height: 0.6, angleRadians: 0 },
    ],
    beeHives: [
      { x: 4.6, y: 4.4, beeCount: BEES_OF_EACH_OF_TWO_HIVES },
      { x: 8, y: 5.2, beeCount: BEES_OF_EACH_OF_TWO_HIVES },
    ],
  },
];
