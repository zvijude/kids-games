/** Where the camera stands over the bridge and how much of it a screen shows. Plain numbers, so that a test checks them. */
export const CAMERA_HEIGHT = 30;
export const CAMERA_Z = 13;
/** Half the width of the picture at a distance of one unit. It is fixed, so the bridge fills every phone's width. */
const HALF_WIDTH_TANGENT = 0.285;
/** On a screen wider than a phone's, the height is what is kept instead. */
const MIN_VERTICAL_VIEW_RADIANS = (50 * Math.PI) / 180;
/** The top edge of the screen looks this far below the horizon on every screen, so the end of the road never shows. */
const TOP_EDGE_BELOW_HORIZON_RADIANS = (18.5 * Math.PI) / 180;

export type BridgeCameraAim = {
  /** The angle between the top and the bottom edge of the screen. */
  verticalViewRadians: number;
  /** How far below the horizon the middle of the screen looks. */
  downwardRadians: number;
};

/** `aspect` is the width of the screen divided by its height. */
export function bridgeCameraAim(aspect: number): BridgeCameraAim {
  const verticalViewRadians = Math.max(MIN_VERTICAL_VIEW_RADIANS, 2 * Math.atan(HALF_WIDTH_TANGENT / aspect));
  return { verticalViewRadians, downwardRadians: TOP_EDGE_BELOW_HORIZON_RADIANS + verticalViewRadians / 2 };
}

/** From the middle of the screen to its side edge, in units of the bridge, for things at this height and place. */
export function visibleHalfWidth(aspect: number, y: number, z: number): number {
  const { verticalViewRadians, downwardRadians } = bridgeCameraAim(aspect);
  const depth = (CAMERA_HEIGHT - y) * Math.sin(downwardRadians) + (CAMERA_Z - z) * Math.cos(downwardRadians);
  return depth * Math.tan(verticalViewRadians / 2) * aspect;
}

/** Where the top edge of every screen meets the road: nothing that stands on the road beyond it is seen. */
export const SEEN_FAR_Z = CAMERA_Z - CAMERA_HEIGHT / Math.tan(TOP_EDGE_BELOW_HORIZON_RADIANS);
