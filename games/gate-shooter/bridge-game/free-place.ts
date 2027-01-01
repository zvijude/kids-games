/** Nobody may stand nearer than `halfWidth` to this x. */
export type BlockedPlace = { x: number; halfWidth: number };

/** So that a place that was worked out to touch a blocked one is not refused by the rounding of its numbers. */
const ROUNDING = 1e-6;

/** The x nearest to `wantedX` from `minX` to `maxX` that is not blocked, or null when there is none. */
export function nearestFreeX(
  wantedX: number,
  minX: number,
  maxX: number,
  blockedPlaces: readonly BlockedPlace[],
): number | null {
  let nearestX: number | null = null;
  const consider = (x: number): void => {
    if (x < minX || x > maxX || isBlocked(x, blockedPlaces)) return;
    if (nearestX === null || Math.abs(x - wantedX) < Math.abs(nearestX - wantedX)) nearestX = x;
  };
  consider(Math.min(maxX, Math.max(minX, wantedX)));
  for (const { x, halfWidth } of blockedPlaces) {
    consider(x - halfWidth);
    consider(x + halfWidth);
  }
  return nearestX;
}

export function isBlocked(x: number, blockedPlaces: readonly BlockedPlace[]): boolean {
  return blockedPlaces.some((blocked) => Math.abs(x - blocked.x) < blocked.halfWidth - ROUNDING);
}
