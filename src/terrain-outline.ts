import type { LavaPool, TerrainPolygon, WorldPoint } from './level-definitions';

/** A piece of a straight edge; start is its left end. */
export type OutlineSegment = { start: WorldPoint; end: WorldPoint };
/** Positions along a segment: 0 is its start, 1 is its end. */
type SegmentRange = { from: number; to: number };

/** How far above an edge the terrain is checked. Tiny, so that segments of touching polygons end at the same point. */
const PROBE_HEIGHT_METERS = 0.0001;
/** The sine of the angle to the vertical: steeper edges than this are walls, not tops. */
const MIN_TOP_EDGE_FLATNESS = 0.2;
/** What the probe height leaves at the corners of polygons, and what rounded level coordinates leave between them. */
const JOIN_TOLERANCE_METERS = 0.02;
const MIN_SEGMENT_LENGTH_METERS = 0.001;
/** 0.7 meters, and a hair for the rounding of the subtraction between two coordinates. */
const MAX_PEG_SIZE_METERS = 0.7001;
/** Tops at the two sides of a step up to this height are one outline; the side of a higher step stays bare. */
const MAX_JOINED_STEP_METERS = 0.6;

/**
 * Clockwise as seen on the screen. Overlapping polygons of opposite directions in one canvas path would cancel
 * each other into a hole, and the direction is also what tells the outer side of an edge.
 */
export function toClockwisePolygon(terrainPolygon: TerrainPolygon): TerrainPolygon {
  let doubledArea = 0;
  for (const { start, end } of polygonEdges(terrainPolygon)) {
    doubledArea += start.x * end.y - end.x * start.y;
  }
  return doubledArea < 0 ? [...terrainPolygon].reverse() : terrainPolygon;
}

/** A piece too small to look like ground: it is drawn as a block of stone, without soil and grass. */
export function isPeg(terrainPolygon: TerrainPolygon): boolean {
  const xs = terrainPolygon.map((vertex) => vertex.x);
  const ys = terrainPolygon.map((vertex) => vertex.y);
  return (
    Math.max(...xs) - Math.min(...xs) <= MAX_PEG_SIZE_METERS && Math.max(...ys) - Math.min(...ys) <= MAX_PEG_SIZE_METERS
  );
}

/**
 * The parts of the top-facing edges that have no other terrain just above them.
 * A peg has no such parts of its own, but it covers the ground it stands on as any terrain does.
 */
export function findExposedTopSegments(terrainPolygons: TerrainPolygon[]): OutlineSegment[] {
  const clockwisePolygons = terrainPolygons.map(toClockwisePolygon);
  const groundPolygons = clockwisePolygons.filter((clockwisePolygon) => !isPeg(clockwisePolygon));
  return groundPolygons.flatMap((clockwisePolygon) =>
    polygonEdges(clockwisePolygon)
      .filter(isTopEdge)
      .flatMap((topEdge) => {
        let openRanges: SegmentRange[] = [{ from: 0, to: 1 }];
        for (const otherPolygon of clockwisePolygons) {
          if (otherPolygon === clockwisePolygon) continue;
          const coveredRange = findCoveredRange(topEdge, otherPolygon);
          if (coveredRange !== null) openRanges = subtractRange(openRanges, coveredRange);
        }
        return openRanges.map(({ from, to }) => ({
          start: pointAlongSegment(topEdge, from),
          end: pointAlongSegment(topEdge, to),
        }));
      })
      .filter(({ start, end }) => Math.hypot(end.x - start.x, end.y - start.y) > MIN_SEGMENT_LENGTH_METERS),
  );
}

/** Polylines from left to right: segments that meet, or are only a small step apart, become one line. */
export function joinSegmentsIntoOutlines(outlineSegments: OutlineSegment[]): WorldPoint[][] {
  const outlines: { points: WorldPoint[]; lastPoint: WorldPoint }[] = [];
  const segmentsFromLeft = [...outlineSegments].sort((first, second) => first.start.x - second.start.x);
  for (const { start, end } of segmentsFromLeft) {
    const nearestOutline = outlines
      .filter(
        ({ lastPoint }) =>
          Math.abs(lastPoint.x - start.x) <= JOIN_TOLERANCE_METERS &&
          Math.abs(lastPoint.y - start.y) <= MAX_JOINED_STEP_METERS,
      )
      .sort((first, second) => Math.abs(first.lastPoint.y - start.y) - Math.abs(second.lastPoint.y - start.y))[0];
    if (nearestOutline === undefined) {
      outlines.push({ points: [start, end], lastPoint: end });
      continue;
    }
    const isSamePoint = Math.abs(nearestOutline.lastPoint.y - start.y) <= JOIN_TOLERANCE_METERS;
    nearestOutline.points.push(...(isSamePoint ? [end] : [start, end]));
    nearestOutline.lastPoint = end;
  }
  return outlines.map(({ points }) => points);
}

/** The height of the nearest terrain surface straight above the point, or null when there is only air above it. */
export function findTerrainBottomAbove(terrainPolygons: TerrainPolygon[], point: WorldPoint): number | null {
  const bottomHeights = terrainPolygons.flatMap((terrainPolygon) => {
    const crossingHeights = polygonEdges(terrainPolygon).flatMap(({ start, end }) => {
      const isCrossed = Math.min(start.x, end.x) <= point.x && point.x <= Math.max(start.x, end.x);
      if (!isCrossed || start.x === end.x) return [];
      return [start.y + ((point.x - start.x) / (end.x - start.x)) * (end.y - start.y)];
    });
    return crossingHeights.length === 0 ? [] : [Math.max(...crossingHeights)];
  });
  const bottomHeightsAbove = bottomHeights.filter((bottomHeight) => bottomHeight <= point.y);
  return bottomHeightsAbove.length === 0 ? null : Math.max(...bottomHeightsAbove);
}

/** The nearest top of the terrain straight below the point and its slope, or null when there is only air below it. */
export function findTerrainTopBelow(
  terrainPolygons: TerrainPolygon[],
  point: WorldPoint,
): { y: number; angleRadians: number } | null {
  let nearestTop: { y: number; angleRadians: number } | null = null;
  for (const terrainPolygon of terrainPolygons) {
    for (const { start, end } of polygonEdges(toClockwisePolygon(terrainPolygon)).filter(isTopEdge)) {
      if (point.x < start.x || point.x > end.x) continue;
      const topY = start.y + ((point.x - start.x) / (end.x - start.x)) * (end.y - start.y);
      if (topY < point.y || (nearestTop !== null && nearestTop.y <= topY)) continue;
      nearestTop = { y: topY, angleRadians: Math.atan2(end.y - start.y, end.x - start.x) };
    }
  }
  return nearestTop;
}

/** The floor of a lava pool, where no grass grows. A pool may end exactly at its floor, or a hair above it. */
export function isUnderLava({ start, end }: OutlineSegment, lavaPools: LavaPool[]): boolean {
  const middleX = (start.x + end.x) / 2;
  const middleY = (start.y + end.y) / 2;
  return lavaPools.some(
    ({ centerX, centerY, width, height }) =>
      Math.abs(middleX - centerX) < width / 2 &&
      middleY > centerY - height / 2 + JOIN_TOLERANCE_METERS &&
      middleY < centerY + height / 2 + JOIN_TOLERANCE_METERS,
  );
}

/** Points at equal distances along the outline, without the sides of the steps in it: no grass grows on a wall. */
export function pointsAlongOutline(outline: WorldPoint[], spacingMeters: number): WorldPoint[] {
  return outline.slice(1).flatMap((end, previousPointIndex) => {
    const start = outline[previousPointIndex];
    if (start === undefined || !isTopEdge({ start, end })) return [];
    const spaceCount = Math.max(1, Math.round(Math.hypot(end.x - start.x, end.y - start.y) / spacingMeters));
    return Array.from({ length: spaceCount }, (_unusedValue, spaceIndex) =>
      pointAlongSegment({ start, end }, (spaceIndex + 0.5) / spaceCount),
    );
  });
}

function polygonEdges(polygon: TerrainPolygon): OutlineSegment[] {
  return polygon.flatMap((start, pointIndex) => {
    const end = polygon[(pointIndex + 1) % polygon.length];
    return end === undefined ? [] : [{ start, end }];
  });
}

/** In a clockwise polygon the top edges are the ones that go right. */
function isTopEdge({ start, end }: OutlineSegment): boolean {
  return end.x - start.x > MIN_TOP_EDGE_FLATNESS * Math.hypot(end.x - start.x, end.y - start.y);
}

/** The part of the edge that has the polygon just above it. It is a single range because the polygon is convex. */
function findCoveredRange(topEdge: OutlineSegment, clockwisePolygon: TerrainPolygon): SegmentRange | null {
  const raisedStart = { x: topEdge.start.x, y: topEdge.start.y - PROBE_HEIGHT_METERS };
  const raisedEnd = { x: topEdge.end.x, y: topEdge.end.y - PROBE_HEIGHT_METERS };
  let from = 0;
  let to = 1;
  for (const polygonEdge of polygonEdges(clockwisePolygon)) {
    const startDepth = depthInsideEdge(polygonEdge, raisedStart);
    const endDepth = depthInsideEdge(polygonEdge, raisedEnd);
    if (startDepth <= 0 && endDepth <= 0) return null;
    if (startDepth < 0) from = Math.max(from, startDepth / (startDepth - endDepth));
    if (endDepth < 0) to = Math.min(to, startDepth / (startDepth - endDepth));
  }
  return from < to ? { from, to } : null;
}

/** Positive on the inner side of an edge of a clockwise polygon; grows linearly with the distance from the edge. */
function depthInsideEdge({ start, end }: OutlineSegment, point: WorldPoint): number {
  return (end.x - start.x) * (point.y - start.y) - (end.y - start.y) * (point.x - start.x);
}

function subtractRange(openRanges: SegmentRange[], coveredRange: SegmentRange): SegmentRange[] {
  return openRanges
    .flatMap(({ from, to }) => [
      { from, to: Math.min(to, coveredRange.from) },
      { from: Math.max(from, coveredRange.to), to },
    ])
    .filter(({ from, to }) => from < to);
}

function pointAlongSegment({ start, end }: OutlineSegment, position: number): WorldPoint {
  return { x: start.x + (end.x - start.x) * position, y: start.y + (end.y - start.y) * position };
}
