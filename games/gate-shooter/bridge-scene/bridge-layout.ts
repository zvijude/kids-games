/**
 * The fixed shape of the bridge. One unit is about one metre: x goes right, y goes up, and the road runs along -z away
 * from the player. The soldier stands at z = 0 and everything he fights comes from the far end toward him. The two lanes
 * together are centred on x = 0, where the camera stands; their width and bridge-camera.ts are changed together.
 */
/** The fight lane: zombies, bosses and containers come here. */
export const LEFT_LANE = { minX: -7.8, maxX: 4.2 };
/** The gate lane: only the panels come here, and bullets that are fired from here hurt nothing but a shootable panel. */
export const RIGHT_LANE = { minX: 4.9, maxX: 7.8 };

/** From here on the lanes are two separate decks with water between them; nearer than this it is one open deck. */
export const DIVIDER_NEAR_Z = -6.5;
export const BRIDGE_NEAR_Z = 14;
export const BRIDGE_FAR_Z = -100;
/** The top edge of the screen meets the road nearer than this, so whatever appears here is never seen appearing. */
export const HIDDEN_FAR_Z = -52;
export const WATER_Y = -13;

export const SOLDIER_Z = 0;
/** From the middle of the soldier's body to its side, the same at every power. */
export const SOLDIER_HALF_WIDTH = 0.6;
/** The whole deck, up to where his body touches the rails: the same at every power, so that growing never moves him. */
export const LEFTMOST_SOLDIER_X = LEFT_LANE.minX + SOLDIER_HALF_WIDTH;
export const RIGHTMOST_SOLDIER_X = RIGHT_LANE.maxX - SOLDIER_HALF_WIDTH;
/** The middle of the barrier that stands before the soldier. */
export const BARRIER_Z = SOLDIER_Z - 1.2;

export const CONTAINER_SIZE = { width: 4.3, height: 2.8, length: 8.8 };
/** Width is across the lane, height is up. The rails of the panel stick out 0.15 more at each side. */
export const PANEL_SIZE = { width: 2.5, height: 1.42 };
export const PANEL_X = (RIGHT_LANE.minX + RIGHT_LANE.maxX) / 2;
/** Of the two halves that stand in one row: `asideX` is from PANEL_X to the middle of each. Their rails meet there. */
export const HALF_PANEL = { width: 1.05, asideX: 0.675 };
/** From the outer edge of a lane to the far side of the rail that stands along it. */
export const RAIL_REACH = 0.24;

/** Unit vector from the scene toward the sun: from the left and a little behind the camera, so shadows fall right. */
export const SUN_DIRECTION = { x: -0.53, y: 0.8, z: 0.28 };
