/**
 * The fixed shape of the bridge. One unit is about one metre: x goes right, y goes up, and the road runs along -z away
 * from the player. The squad stands around z = 0 and everything it fights comes from the far end toward it.
 */
export const LEFT_LANE = { minX: -6.3, maxX: 2.35 };
export const RIGHT_LANE = { minX: 3.05, maxX: 6.35 };

/** From here on the lanes are two separate decks with water between them; nearer than this the squad changes lanes. */
export const DIVIDER_NEAR_Z = -6.5;
export const BRIDGE_NEAR_Z = 14;
export const BRIDGE_FAR_Z = -100;
/** The top edge of the screen meets the road at about -75, so whatever appears beyond this is never seen appearing. */
export const HIDDEN_FAR_Z = -80;
export const WATER_Y = -13;

export const SQUAD_Z = 0;

export const CONTAINER_SIZE = { width: 4.3, height: 2.8, length: 8.8 };
/** Width is across the lane, height is up. */
export const PANEL_SIZE = { width: 2.95, height: 1.42 };
export const BRUTE_HEIGHT = 5;

/** Unit vector from the scene toward the sun: from the left and a little behind the camera, so shadows fall right. */
export const SUN_DIRECTION = { x: -0.53, y: 0.8, z: 0.28 };
