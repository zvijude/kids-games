export const WORLD_WIDTH_METERS = 9;
export const WORLD_HEIGHT_METERS = 16;

// Every time in a level is counted from the release: the moment the finger is lifted and the run begins.

export type WorldPoint = { x: number; y: number };
// Convex, 3 to 8 vertices: the physics engine takes no other polygon.
export type TerrainPolygon = WorldPoint[];
// A static deadly box. The spikes point along its local "up": angle 0 is up on the screen.
export type SpikeStrip = { centerX: number; centerY: number; width: number; height: number; angleRadians: number };
// A dynamic wooden piece.
export type LooseBox = { centerX: number; centerY: number; width: number; height: number; angleRadians: number };
// An axis-aligned deadly zone that is not solid: bodies sink through it to the terrain below.
export type LavaPool = { centerX: number; centerY: number; width: number; height: number };
// The point must be clear of terrain by more than a drop's radius: a drop that appears touching something vanishes.
export type LavaDripper = { x: number; y: number; firstDropSeconds: number; intervalSeconds: number };
// A heavy rolling rock, deadly to pets.
export type Boulder = { x: number; y: number; radius: number };
export type Bomb = { x: number; y: number; fuseSeconds: number };
// Travels from -> to -> from at constant speed, one round trip per period. It passes through terrain.
export type SawBlade = {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  radius: number;
  periodSeconds: number;
};
export type BeeHive = { x: number; y: number; beeCount: number; releaseSeconds: number };
export type LevelDefinition = {
  petStarts: WorldPoint[];
  terrainPolygons: TerrainPolygon[];
  spikeStrips: SpikeStrip[];
  looseBoxes: LooseBox[];
  lavaPools: LavaPool[];
  lavaDrippers: LavaDripper[];
  boulders: Boulder[];
  bombs: Bomb[];
  sawBlades: SawBlade[];
  // May be empty: a level can have no bees at all.
  beeHives: BeeHive[];
  // How heavy this level's bees are, which is how hard they shove the drawn line. Left out in levels 1 to 20, whose
  // proofs hold only with the bees they were tuned with; from level 21 on it is set higher, so a line that only rests
  // on the ground is pushed aside and the shape of the terrain decides what holds.
  beeDensity?: number;
  // Whether the bees grab the drawn line, carry it up and throw it aside, so that only a line caught under terrain
  // stays. Left out in levels 1 to 40, whose proofs hold only with bees that bounce off the line; set from level 41 on.
  beesLiftDrawnLine?: boolean;
  // Whether a bee whose straight way to its pet is blocked by the drawn line flies around the line when an open way
  // exists, so that a passage the bees themselves open by lifting the line is entered. Left out in levels 1 to 60,
  // whose proofs hold only with bees that aim straight at the pet; set from level 61 on.
  beesFlyThroughOpenings?: boolean;
  // The longest line that can be drawn on this level, and what the stars are measured against. Without a limit every
  // level is won by a line so heavy that nothing moves it.
  inkLimitMeters: number;
};
