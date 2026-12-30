import { describe, expect, it } from 'vitest';
import type { TerrainPolygon, WorldPoint } from './level-definitions';
import {
  findExposedTopSegments,
  findTerrainBottomAbove,
  findTerrainTopBelow,
  isPeg,
  isUnderLava,
  joinSegmentsIntoOutlines,
  pointsAlongOutline,
  toClockwisePolygon,
} from './terrain-outline';

function boxPolygon(left: number, top: number, right: number, bottom: number): TerrainPolygon {
  return [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ];
}

// Rounded, because a segment ends up to a fraction of a millimeter away from the corner that covers it.
function roundedCoordinates(points: WorldPoint[]): number[][] {
  return points.map(({ x, y }) => [Number(x.toFixed(2)), Number(y.toFixed(2))]);
}

function exposedSegmentsOf(terrainPolygons: TerrainPolygon[]): number[][][] {
  return findExposedTopSegments(terrainPolygons).map(({ start, end }) => roundedCoordinates([start, end]));
}

function outlinesOf(terrainPolygons: TerrainPolygon[]): number[][][] {
  return joinSegmentsIntoOutlines(findExposedTopSegments(terrainPolygons)).map(roundedCoordinates);
}

const RISING_SLOPE: TerrainPolygon = [
  { x: 4, y: 12 },
  { x: 7, y: 10 },
  { x: 7, y: 12 },
];

describe('isPeg', () => {
  it('is a piece that is small in both directions', () => {
    expect(isPeg(boxPolygon(3.4, 11.3, 4.1, 12))).toBe(true);
  });

  it('is not a piece that is long in one direction', () => {
    expect(isPeg(boxPolygon(3, 11.5, 3.8, 12))).toBe(false);
    expect(isPeg(boxPolygon(3, 11.2, 3.5, 12))).toBe(false);
  });
});

describe('findExposedTopSegments', () => {
  it('leaves out a peg and the part of the ground under it', () => {
    expect(exposedSegmentsOf([boxPolygon(0, 12, 9, 17), boxPolygon(3, 11.6, 3.5, 12)])).toEqual([
      [[0, 12], [3, 12]],
      [[3.5, 12], [9, 12]],
    ]);
  });

  it('exposes only the top of a box, whatever the direction of its points', () => {
    const box = boxPolygon(1, 10, 3, 12);
    expect(exposedSegmentsOf([box])).toEqual([[[1, 10], [3, 10]]]);
    expect(exposedSegmentsOf([[...box].reverse()])).toEqual([[[1, 10], [3, 10]]]);
  });

  it('exposes the whole tops of touching boxes at the same height', () => {
    expect(exposedSegmentsOf([boxPolygon(0, 12, 4, 17), boxPolygon(4, 12, 9, 17)])).toEqual([
      [[0, 12], [4, 12]],
      [[4, 12], [9, 12]],
    ]);
  });

  it('leaves out the part of the ground under a box that stands on it', () => {
    expect(exposedSegmentsOf([boxPolygon(0, 12, 9, 17), boxPolygon(3, 11, 5, 12)])).toEqual([
      [[0, 12], [3, 12]],
      [[5, 12], [9, 12]],
      [[3, 11], [5, 11]],
    ]);
  });

  it('ends the flat ground where a slope starts to rise from it', () => {
    expect(exposedSegmentsOf([boxPolygon(0, 12, 9, 17), RISING_SLOPE])).toEqual([
      [[0, 12], [4, 12]],
      [[7, 12], [9, 12]],
      [[4, 12], [7, 10]],
    ]);
  });

  it('exposes nothing of a polygon fully covered by another', () => {
    expect(exposedSegmentsOf([boxPolygon(0, 10, 9, 17), boxPolygon(3, 12, 5, 14)])).toEqual([[[0, 10], [9, 10]]]);
  });

  it('exposes nothing under a wall that is almost vertical', () => {
    const leaningWall = [
      { x: 1, y: 12 },
      { x: 1.1, y: 8 },
      { x: 1.1, y: 12 },
    ];
    expect(exposedSegmentsOf([leaningWall])).toEqual([]);
  });
});

describe('joinSegmentsIntoOutlines', () => {
  it('joins touching boxes at the same height into one line', () => {
    expect(outlinesOf([boxPolygon(0, 12, 4, 17), boxPolygon(4, 12, 9, 17)])).toEqual([[[0, 12], [4, 12], [9, 12]]]);
  });

  it('goes up and down along the sides of small steps', () => {
    expect(outlinesOf([boxPolygon(0, 12, 3, 17), boxPolygon(3, 11.8, 6, 17), boxPolygon(6, 12, 9, 17)])).toEqual([
      [[0, 12], [3, 12], [3, 11.8], [6, 11.8], [6, 12], [9, 12]],
    ]);
  });

  it('keeps the two sides of a high step apart', () => {
    expect(outlinesOf([boxPolygon(0, 12, 4, 17), boxPolygon(4, 10, 9, 17)])).toEqual([
      [[0, 12], [4, 12]],
      [[4, 10], [9, 10]],
    ]);
  });

  it('continues from the flat ground up a slope', () => {
    expect(outlinesOf([boxPolygon(0, 12, 9, 17), RISING_SLOPE])).toEqual([
      [[0, 12], [4, 12], [7, 10]],
      [[7, 12], [9, 12]],
    ]);
  });
});

describe('toClockwisePolygon', () => {
  it('reverses only a counter-clockwise polygon', () => {
    const clockwiseBox = boxPolygon(0, 0, 2, 1);
    expect(toClockwisePolygon(clockwiseBox)).toEqual(clockwiseBox);
    expect(toClockwisePolygon([...clockwiseBox].reverse())).toEqual(clockwiseBox);
  });
});

describe('findTerrainBottomAbove', () => {
  const ceilingAndGround = [boxPolygon(0, 0, 4, 2), boxPolygon(2, 3, 4, 4), boxPolygon(0, 12, 9, 17)];

  it('finds the nearest terrain above the point', () => {
    expect(findTerrainBottomAbove(ceilingAndGround, { x: 1, y: 6 })).toBe(2);
    expect(findTerrainBottomAbove(ceilingAndGround, { x: 3, y: 6 })).toBe(4);
  });

  it('returns null when there is only air above the point', () => {
    expect(findTerrainBottomAbove(ceilingAndGround, { x: 6, y: 6 })).toBeNull();
  });
});

describe('findTerrainTopBelow', () => {
  it('finds the nearest top below the point', () => {
    const ledgeAndGround = [boxPolygon(0, 12, 9, 17), boxPolygon(2, 8, 4, 8.5)];
    expect(findTerrainTopBelow(ledgeAndGround, { x: 3, y: 6 })).toEqual({ y: 8, angleRadians: 0 });
    expect(findTerrainTopBelow(ledgeAndGround, { x: 3, y: 10 })).toEqual({ y: 12, angleRadians: 0 });
  });

  it('gives the slope under the point', () => {
    const terrainTop = findTerrainTopBelow([RISING_SLOPE], { x: 5.5, y: 6 });
    expect(terrainTop?.y).toBeCloseTo(11);
    expect(terrainTop?.angleRadians).toBeCloseTo(Math.atan2(-2, 3));
  });

  it('returns null when there is only air below the point', () => {
    expect(findTerrainTopBelow([boxPolygon(0, 12, 4, 17)], { x: 6, y: 6 })).toBeNull();
  });
});

describe('isUnderLava', () => {
  const lavaPool = { centerX: 4, centerY: 13, width: 2, height: 2 };

  it('is the floor of the pool', () => {
    expect(isUnderLava({ start: { x: 3, y: 14 }, end: { x: 5, y: 14 } }, [lavaPool])).toBe(true);
  });

  it('is not the ground beside the pool or at the height of its surface', () => {
    expect(isUnderLava({ start: { x: 5, y: 12 }, end: { x: 9, y: 12 } }, [lavaPool])).toBe(false);
    expect(isUnderLava({ start: { x: 3, y: 12 }, end: { x: 5, y: 12 } }, [lavaPool])).toBe(false);
  });
});

describe('pointsAlongOutline', () => {
  it('spreads the points evenly and skips the side of a step', () => {
    const outlineWithStep = [
      { x: 0, y: 12 },
      { x: 1, y: 12 },
      { x: 1, y: 11.6 },
      { x: 1.5, y: 11.6 },
    ];
    expect(roundedCoordinates(pointsAlongOutline(outlineWithStep, 0.5))).toEqual([
      [0.25, 12],
      [0.75, 12],
      [1.25, 11.6],
    ]);
  });
});
