import { LEFT_LANE, RIGHT_LANE, SQUAD_Z } from '../bridge-scene/bridge-layout';
import { SQUAD_CAPACITY } from '../bridge-scene/bridge-world-view';

/** The squad's centre left of this: the whole squad fights in the left lane. Right of it: it grows in the right lane. */
export const LANE_SWITCH_X = (LEFT_LANE.maxX + RIGHT_LANE.minX) / 2;
/** Between a soldier's feet and the edge of his lane. */
const LANE_EDGE_MARGIN = 0.4;
const SOLDIER_SPACING_X = 0.88;
const SOLDIER_SPACING_Z = 0.82;

type FormationPlace = { x: number; z: number };

/** Ordered from the middle outward, so that a squad of any size is one tight round group. */
const FORMATION_PLACES: readonly FormationPlace[] = createFormationPlaces();
/** By the number of soldiers: from the middle of the squad to its outermost soldier. */
const FORMATION_HALF_WIDTHS: readonly number[] = createFormationHalfWidths();

export function isFightingLane(squadCenterX: number): boolean {
  return squadCenterX < LANE_SWITCH_X;
}

/** The squad as it stands with its centre asked to be at `squadCenterX`: pushed and squeezed into one lane. */
export function placeFormation(squadCenterX: number, soldierCount: number): { centerX: number; squeeze: number } {
  const lane = isFightingLane(squadCenterX) ? LEFT_LANE : RIGHT_LANE;
  const halfWidth = formationHalfWidth(soldierCount);
  const halfRoom = Math.min(halfWidth, (lane.maxX - lane.minX) / 2 - LANE_EDGE_MARGIN);
  const lowestX = lane.minX + LANE_EDGE_MARGIN + halfRoom;
  const highestX = lane.maxX - LANE_EDGE_MARGIN - halfRoom;
  return {
    centerX: Math.min(highestX, Math.max(lowestX, squadCenterX)),
    squeeze: halfWidth === 0 ? 1 : halfRoom / halfWidth,
  };
}

export function formationHalfWidth(soldierCount: number): number {
  return FORMATION_HALF_WIDTHS[soldierCount] ?? 0;
}

export function formationOffsetX(soldier: number): number {
  return FORMATION_PLACES[soldier]!.x;
}

export function formationZ(soldier: number): number {
  return SQUAD_Z + FORMATION_PLACES[soldier]!.z;
}

function createFormationPlaces(): FormationPlace[] {
  const places: FormationPlace[] = [];
  for (let row = -5; row <= 5; row++) {
    for (let place = -5; place <= 5; place++) {
      places.push({
        x: (place + (row % 2 === 0 ? 0 : 0.5)) * SOLDIER_SPACING_X,
        z: row * SOLDIER_SPACING_Z,
      });
    }
  }
  places.sort((first, second) => first.x ** 2 + first.z ** 2 * 1.35 - second.x ** 2 - second.z ** 2 * 1.35);
  return places.slice(0, SQUAD_CAPACITY);
}

function createFormationHalfWidths(): number[] {
  const halfWidths = [0];
  for (const place of FORMATION_PLACES) {
    halfWidths.push(Math.max(halfWidths[halfWidths.length - 1]!, Math.abs(place.x)));
  }
  return halfWidths;
}
