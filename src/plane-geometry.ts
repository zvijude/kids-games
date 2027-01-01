// Distances and crossings of points, segments and convex polygons in the plane of the world. No physics objects.
import type { WorldPoint } from './level-definitions';

export function distanceBetweenPoints(firstPoint: WorldPoint, secondPoint: WorldPoint): number {
  return Math.hypot(secondPoint.x - firstPoint.x, secondPoint.y - firstPoint.y);
}

function nearestPointOnSegment(point: WorldPoint, segmentStart: WorldPoint, segmentEnd: WorldPoint): WorldPoint {
  const segmentX = segmentEnd.x - segmentStart.x;
  const segmentY = segmentEnd.y - segmentStart.y;
  const squaredLength = segmentX * segmentX + segmentY * segmentY;
  if (squaredLength === 0) return segmentStart;
  const projection = ((point.x - segmentStart.x) * segmentX + (point.y - segmentStart.y) * segmentY) / squaredLength;
  const nearestFraction = Math.min(1, Math.max(0, projection));
  return {
    x: segmentStart.x + segmentX * nearestFraction,
    y: segmentStart.y + segmentY * nearestFraction,
  };
}

export function nearestPointOnPath(point: WorldPoint, pathPoints: WorldPoint[]): WorldPoint {
  let nearestPoint: WorldPoint = { x: Infinity, y: Infinity };
  let previousPathPoint: WorldPoint | null = null;
  for (const pathPoint of pathPoints) {
    const candidatePoint = nearestPointOnSegment(point, previousPathPoint ?? pathPoint, pathPoint);
    if (distanceBetweenPoints(point, candidatePoint) < distanceBetweenPoints(point, nearestPoint)) {
      nearestPoint = candidatePoint;
    }
    previousPathPoint = pathPoint;
  }
  return nearestPoint;
}

export function distanceFromPointToSegment(point: WorldPoint, segmentStart: WorldPoint, segmentEnd: WorldPoint): number {
  return distanceBetweenPoints(point, nearestPointOnSegment(point, segmentStart, segmentEnd));
}

export function distanceBetweenSegments(
  firstStart: WorldPoint,
  firstEnd: WorldPoint,
  secondStart: WorldPoint,
  secondEnd: WorldPoint,
): number {
  if (doSegmentsCross(firstStart, firstEnd, secondStart, secondEnd)) return 0;
  // Two segments that do not cross are nearest at an end of one of them.
  return Math.min(
    distanceFromPointToSegment(firstStart, secondStart, secondEnd),
    distanceFromPointToSegment(firstEnd, secondStart, secondEnd),
    distanceFromPointToSegment(secondStart, firstStart, firstEnd),
    distanceFromPointToSegment(secondEnd, firstStart, firstEnd),
  );
}

export function distanceFromPointToConvexPolygon(polygon: WorldPoint[], point: WorldPoint): number {
  if (isPointInsideConvexPolygon(polygon, point)) return 0;
  let shortestDistance = Infinity;
  let previousVertex = polygon.at(-1);
  for (const vertex of polygon) {
    if (previousVertex) {
      shortestDistance = Math.min(shortestDistance, distanceFromPointToSegment(point, previousVertex, vertex));
    }
    previousVertex = vertex;
  }
  return shortestDistance;
}

export function distanceFromSegmentToConvexPolygon(
  polygon: WorldPoint[],
  segmentStart: WorldPoint,
  segmentEnd: WorldPoint,
): number {
  if (isPointInsideConvexPolygon(polygon, segmentStart)) return 0;
  let shortestDistance = Infinity;
  let previousVertex = polygon.at(-1);
  for (const vertex of polygon) {
    if (previousVertex) {
      if (doSegmentsCross(previousVertex, vertex, segmentStart, segmentEnd)) return 0;
      // Two segments that do not cross are nearest at an end of one of them.
      shortestDistance = Math.min(
        shortestDistance,
        distanceFromPointToSegment(vertex, segmentStart, segmentEnd),
        distanceFromPointToSegment(segmentStart, previousVertex, vertex),
        distanceFromPointToSegment(segmentEnd, previousVertex, vertex),
      );
    }
    previousVertex = vertex;
  }
  return shortestDistance;
}

function isPointInsideConvexPolygon(polygon: WorldPoint[], point: WorldPoint): boolean {
  let hasEdgeWithPointOnOneSide = false;
  let hasEdgeWithPointOnOtherSide = false;
  let previousVertex = polygon.at(-1);
  for (const vertex of polygon) {
    if (previousVertex) {
      const side = sideOfLine(previousVertex, vertex, point);
      if (side < 0) hasEdgeWithPointOnOneSide = true;
      if (side > 0) hasEdgeWithPointOnOtherSide = true;
    }
    previousVertex = vertex;
  }
  return !(hasEdgeWithPointOnOneSide && hasEdgeWithPointOnOtherSide);
}

function doSegmentsCross(
  firstStart: WorldPoint,
  firstEnd: WorldPoint,
  secondStart: WorldPoint,
  secondEnd: WorldPoint,
): boolean {
  return (
    sideOfLine(firstStart, firstEnd, secondStart) * sideOfLine(firstStart, firstEnd, secondEnd) < 0 &&
    sideOfLine(secondStart, secondEnd, firstStart) * sideOfLine(secondStart, secondEnd, firstEnd) < 0
  );
}

// The sign tells the side of the line on which the point lies; 0 is on the line.
function sideOfLine(lineStart: WorldPoint, lineEnd: WorldPoint, point: WorldPoint): number {
  return (
    (lineEnd.x - lineStart.x) * (point.y - lineStart.y) - (lineEnd.y - lineStart.y) * (point.x - lineStart.x)
  );
}
