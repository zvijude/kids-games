import { describe, expect, test } from 'vitest';
import {
  beeRouteCellsBlockedByTerrain,
  beeRouteFieldToPet,
  isSegmentBlockedByPath,
  nextBeeRoutePoint,
  type BeeRouteField,
} from './bee-route';
import type { TerrainPolygon, WorldPoint } from './level-definitions';
import { distanceBetweenPoints, distanceFromSegmentToConvexPolygon } from './plane-geometry';

const BEE_RADIUS_METERS = 0.24;
const PET_RADIUS_METERS = 0.6;
const LINE_HALF_THICKNESS_METERS = 0.1;
const PET_POSITION = { x: 4.5, y: 12 };
const BEE_ABOVE = { x: 4.5, y: 3 };

type Blockers = { drawnLinePoints?: WorldPoint[]; beesHoldingLinePositions?: WorldPoint[]; petPosition?: WorldPoint };

function routeField(terrainPolygons: TerrainPolygon[], blockers: Blockers = {}): BeeRouteField {
  return beeRouteFieldToPet(
    beeRouteCellsBlockedByTerrain(terrainPolygons, BEE_RADIUS_METERS),
    blockers.drawnLinePoints ?? [],
    LINE_HALF_THICKNESS_METERS,
    blockers.beesHoldingLinePositions ?? [],
    BEE_RADIUS_METERS,
    blockers.petPosition ?? PET_POSITION,
    PET_RADIUS_METERS,
  );
}

/**
 * A slab of rock from wall to wall between the bee above and the pet, with one passage through it. widthMeters is
 * measured across the passage, which leans slantDegrees from upright and is at middleX halfway down the slab.
 */
function slabWithPassage(widthMeters: number, slantDegrees: number, middleX: number): TerrainPolygon[] {
  const slantRadians = (slantDegrees * Math.PI) / 180;
  const halfWidthAlongX = widthMeters / Math.cos(slantRadians) / 2;
  const middleAtTop = middleX - Math.tan(slantRadians);
  const middleAtBottom = middleX + Math.tan(slantRadians);
  return [
    [{ x: -1, y: 7 }, { x: middleAtTop - halfWidthAlongX, y: 7 }, { x: middleAtBottom - halfWidthAlongX, y: 9 }, { x: -1, y: 9 }],
    [{ x: middleAtTop + halfWidthAlongX, y: 7 }, { x: 10, y: 7 }, { x: 10, y: 9 }, { x: middleAtBottom + halfWidthAlongX, y: 9 }],
  ];
}

describe('open and blocked ways', () => {
  test('in an empty world the bee is sent straight to the pet', () => {
    expect(nextBeeRoutePoint(routeField([]), { x: 2, y: 7 })).toEqual(PET_POSITION);
  });

  test('a bee farther from the pet than it looks ahead is sent a part of the way', () => {
    const routePoint = nextBeeRoutePoint(routeField([]), BEE_ABOVE);
    if (!routePoint) throw new Error('no route');
    expect(routePoint.x).toBeCloseTo(PET_POSITION.x, 1);
    expect(routePoint.y).toBeGreaterThan(BEE_ABOVE.y + 7);
    expect(routePoint.y).toBeLessThan(PET_POSITION.y);
  });

  test('a slab from wall to wall leaves no way', () => {
    const slab = [{ x: 0, y: 7 }, { x: 9, y: 7 }, { x: 9, y: 9 }, { x: 0, y: 9 }];
    expect(nextBeeRoutePoint(routeField([slab]), BEE_ABOVE)).toBeNull();
  });

  test('the walls of the world close a slab that ends a hair short of them', () => {
    // 0.4 m is narrower than a bee.
    const slab = [{ x: 0.4, y: 7 }, { x: 8.6, y: 7 }, { x: 8.6, y: 9 }, { x: 0.4, y: 9 }];
    expect(nextBeeRoutePoint(routeField([slab]), BEE_ABOVE)).toBeNull();
  });

  test.each([
    { slantDegrees: 0, middleX: 4.5 },
    { slantDegrees: 30, middleX: 3.13 },
    { slantDegrees: 45, middleX: 6.07 },
  ])('a passage of 0.65 m is open and one of 0.45 m is not, leaning $slantDegrees degrees', ({ slantDegrees, middleX }) => {
    expect(nextBeeRoutePoint(routeField(slabWithPassage(0.65, slantDegrees, middleX)), BEE_ABOVE)).not.toBeNull();
    expect(nextBeeRoutePoint(routeField(slabWithPassage(0.45, slantDegrees, middleX)), BEE_ABOVE)).toBeNull();
  });

  test('the drawn line shuts a passage it lies across, and opens it where it is lifted off one side', () => {
    const terrain = slabWithPassage(1.5, 0, 4.5);
    const lineAcrossPassage = [{ x: 3.2, y: 6.88 }, { x: 5.8, y: 6.88 }];
    expect(nextBeeRoutePoint(routeField(terrain, { drawnLinePoints: lineAcrossPassage }), BEE_ABOVE)).toBeNull();
    const lineLiftedOnTheRight = [{ x: 3.2, y: 6.88 }, { x: 5.8, y: 5.9 }];
    expect(nextBeeRoutePoint(routeField(terrain, { drawnLinePoints: lineLiftedOnTheRight }), BEE_ABOVE)).not.toBeNull();
  });

  test('a line of one point blocks like a dot of ink', () => {
    const terrain = slabWithPassage(0.9, 0, 4.5);
    expect(nextBeeRoutePoint(routeField(terrain, { drawnLinePoints: [{ x: 4.5, y: 8 }] }), BEE_ABOVE)).toBeNull();
  });

  test('a bee that holds the line shuts a passage it hangs in', () => {
    const terrain = slabWithPassage(1.1, 0, 4.5);
    expect(nextBeeRoutePoint(routeField(terrain), BEE_ABOVE)).not.toBeNull();
    const beeInPassage = [{ x: 4.5, y: 8 }];
    expect(nextBeeRoutePoint(routeField(terrain, { beesHoldingLinePositions: beeInPassage }), BEE_ABOVE)).toBeNull();
  });
});

describe('the point to fly at', () => {
  // The only way down is a passage at the far left of the slab.
  const terrain = slabWithPassage(1, 0, 1.2);

  test('is in straight sight of the bee, a bee wide', () => {
    const routePoint = nextBeeRoutePoint(routeField(terrain), BEE_ABOVE);
    if (!routePoint) throw new Error('no route');
    expect(routePoint.x).toBeLessThan(2);
    for (const polygon of terrain) {
      expect(distanceFromSegmentToConvexPolygon(polygon, BEE_ABOVE, routePoint)).toBeGreaterThanOrEqual(BEE_RADIUS_METERS);
    }
  });

  test('leads to the pet in a few straight flights, each clear of the terrain', () => {
    const beeRouteField = routeField(terrain);
    let position: WorldPoint = BEE_ABOVE;
    let flightCount = 0;
    while (distanceBetweenPoints(position, PET_POSITION) > 0 && flightCount < 10) {
      const routePoint = nextBeeRoutePoint(beeRouteField, position);
      if (!routePoint) throw new Error(`no route from ${position.x},${position.y}`);
      for (const polygon of terrain) {
        expect(distanceFromSegmentToConvexPolygon(polygon, position, routePoint)).toBeGreaterThanOrEqual(BEE_RADIUS_METERS);
      }
      position = routePoint;
      flightCount += 1;
    }
    expect(position).toEqual(PET_POSITION);
    expect(flightCount).toBeLessThanOrEqual(5);
  });

  test('is the pet itself for a bee beside it, and follows the pet when it has moved', () => {
    const movedPetPosition = { x: 2.2, y: 13.1 };
    const beeRouteField = routeField(terrain, { petPosition: movedPetPosition });
    expect(nextBeeRoutePoint(beeRouteField, { x: 3.2, y: 13.1 })).toEqual(movedPetPosition);
  });

  test('is found for a bee that touches the line, from the nearest place a bee can be', () => {
    const lineOnSlab = [{ x: 3, y: 6.88 }, { x: 7, y: 6.88 }];
    const beeOnLine = { x: 5, y: 6.88 - LINE_HALF_THICKNESS_METERS - BEE_RADIUS_METERS };
    const routePoint = nextBeeRoutePoint(routeField(terrain, { drawnLinePoints: lineOnSlab }), beeOnLine);
    if (!routePoint) throw new Error('no route');
    expect(routePoint.x).toBeLessThan(beeOnLine.x);
  });

  test('is not found for a bee closed in a pocket of the terrain', () => {
    const pocket = [
      [{ x: 5, y: 4 }, { x: 7, y: 4 }, { x: 7, y: 4.4 }, { x: 5, y: 4.4 }],
      [{ x: 5, y: 5.6 }, { x: 7, y: 5.6 }, { x: 7, y: 6 }, { x: 5, y: 6 }],
      [{ x: 5, y: 4 }, { x: 5.4, y: 4 }, { x: 5.4, y: 6 }, { x: 5, y: 6 }],
      [{ x: 6.6, y: 4 }, { x: 7, y: 4 }, { x: 7, y: 6 }, { x: 6.6, y: 6 }],
    ];
    expect(nextBeeRoutePoint(routeField(pocket), { x: 6, y: 5 })).toBeNull();
    expect(nextBeeRoutePoint(routeField(pocket), BEE_ABOVE)).not.toBeNull();
  });
});

describe('whether a path is in the way of a straight flight', () => {
  const path = [{ x: 2, y: 5 }, { x: 6, y: 5 }];
  const clearanceMeters = LINE_HALF_THICKNESS_METERS + BEE_RADIUS_METERS;

  test('a flight that crosses the path is blocked', () => {
    expect(isSegmentBlockedByPath({ x: 4, y: 3 }, { x: 4, y: 8 }, path, clearanceMeters)).toBe(true);
  });

  test('a flight that passes the end of the path is blocked within the clearance and free beyond it', () => {
    expect(isSegmentBlockedByPath({ x: 6.3, y: 3 }, { x: 6.3, y: 8 }, path, clearanceMeters)).toBe(true);
    expect(isSegmentBlockedByPath({ x: 6.4, y: 3 }, { x: 6.4, y: 8 }, path, clearanceMeters)).toBe(false);
  });

  test('a flight that ends before the path is free', () => {
    expect(isSegmentBlockedByPath({ x: 4, y: 3 }, { x: 4, y: 4.6 }, path, clearanceMeters)).toBe(false);
  });

  test('a path of one point blocks, and an empty path does not', () => {
    expect(isSegmentBlockedByPath({ x: 4, y: 3 }, { x: 4, y: 8 }, [{ x: 4.2, y: 5 }], clearanceMeters)).toBe(true);
    expect(isSegmentBlockedByPath({ x: 4, y: 3 }, { x: 4, y: 8 }, [], clearanceMeters)).toBe(false);
  });
});
