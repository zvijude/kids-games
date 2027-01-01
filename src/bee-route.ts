// Where a bee can fly. The world is a grid of cells; a cell is blocked when the middle of a bee cannot be at its
// middle, and every open cell knows how many cells away the pet is along the shortest open way. No physics objects:
// the simulation hands in positions and gets back a point to fly at.
import { WORLD_HEIGHT_METERS, WORLD_WIDTH_METERS, type TerrainPolygon, type WorldPoint } from './level-definitions';
import {
  distanceBetweenPoints,
  distanceBetweenSegments,
  distanceFromPointToConvexPolygon,
  distanceFromPointToSegment,
} from './plane-geometry';

// Measured on a passage between two rocks: with this cell every passage of 0.65 m and wider is seen as open at any
// place and slant, and none narrower than 0.5 m is. A smaller cell sees a few centimeters more and costs its square.
export const BEE_ROUTE_CELL_METERS = 0.1;
// Added to the bee's radius around everything that blocks. On the straight step between the middles of two open cells
// a bee comes nearer to a blocker than at either middle, by half a centimeter with this cell; without the margin a
// route could lead through a place that is a hair too narrow, where the bee would push forever.
export const BEE_ROUTE_CLEARANCE_MARGIN_METERS = 0.01;
// A bee that touches the line or the terrain is inside the margin, in a blocked cell: its route starts at the nearest
// open cell. Less than the distance from such a bee to the open cells on the other side of the line (0.7 m).
const FARTHEST_ROUTE_START_METERS = 0.45;
// How far along the route a bee looks for the farthest point it can fly at in a straight line.
const LONGEST_ROUTE_LOOK_AHEAD_CELLS = 80;

const COLUMN_COUNT = Math.round(WORLD_WIDTH_METERS / BEE_ROUTE_CELL_METERS);
const ROW_COUNT = Math.round(WORLD_HEIGHT_METERS / BEE_ROUTE_CELL_METERS);
const CELL_COUNT = COLUMN_COUNT * ROW_COUNT;
const UNREACHABLE = -1;
// Straight neighbors first, so of two equally short ways the one with fewer corners is taken.
const NEIGHBOR_STEPS: { columnStep: number; rowStep: number }[] = [
  { columnStep: 1, rowStep: 0 },
  { columnStep: -1, rowStep: 0 },
  { columnStep: 0, rowStep: 1 },
  { columnStep: 0, rowStep: -1 },
  { columnStep: 1, rowStep: 1 },
  { columnStep: 1, rowStep: -1 },
  { columnStep: -1, rowStep: 1 },
  { columnStep: -1, rowStep: -1 },
];

// Both arrays have one entry per cell, row after row. cellsToPet is -1 where no open way leads to the pet, and 0 in
// the cells from which a bee touches it.
export type BeeRouteField = { isCellBlocked: Uint8Array; cellsToPet: Int16Array; petPosition: WorldPoint };

/**
 * The cells a bee cannot be in because of what never moves: the terrain and the left, right and top walls of the
 * world. Computed once per level. The bottom of the world is open, as in the physics.
 */
export function beeRouteCellsBlockedByTerrain(terrainPolygons: TerrainPolygon[], beeRadiusMeters: number): Uint8Array {
  const clearanceMeters = beeRadiusMeters + BEE_ROUTE_CLEARANCE_MARGIN_METERS;
  const isCellBlocked = new Uint8Array(CELL_COUNT);
  for (let row = 0; row < ROW_COUNT; row += 1) {
    for (let column = 0; column < COLUMN_COUNT; column += 1) {
      const cellMiddle = middleOfCell(column, row);
      const isBesideWall =
        cellMiddle.x < clearanceMeters || cellMiddle.x > WORLD_WIDTH_METERS - clearanceMeters || cellMiddle.y < clearanceMeters;
      if (
        isBesideWall ||
        terrainPolygons.some((polygon) => distanceFromPointToConvexPolygon(polygon, cellMiddle) < clearanceMeters)
      ) {
        isCellBlocked[cellIndex(column, row)] = 1;
      }
    }
  }
  return isCellBlocked;
}

/**
 * The open and blocked cells with the drawn line where it is now, and the way from every open cell to the pet.
 * drawnLinePoints are the line's points in the world, joined by segments; an empty list is no line.
 */
export function beeRouteFieldToPet(
  cellsBlockedByTerrain: Uint8Array,
  drawnLinePoints: WorldPoint[],
  drawnLineHalfThicknessMeters: number,
  // The bees that hold the line: they hang on it and are in the way like the line itself.
  beesHoldingLinePositions: WorldPoint[],
  beeRadiusMeters: number,
  petPosition: WorldPoint,
  petRadiusMeters: number,
): BeeRouteField {
  const isCellBlocked = cellsBlockedByTerrain.slice();
  const lineClearanceMeters = drawnLineHalfThicknessMeters + beeRadiusMeters + BEE_ROUTE_CLEARANCE_MARGIN_METERS;
  let previousLinePoint: WorldPoint | undefined;
  for (const linePoint of drawnLinePoints) {
    blockCellsNearSegment(isCellBlocked, previousLinePoint ?? linePoint, linePoint, lineClearanceMeters);
    previousLinePoint = linePoint;
  }
  for (const beePosition of beesHoldingLinePositions) {
    blockCellsNearSegment(isCellBlocked, beePosition, beePosition, 2 * beeRadiusMeters + BEE_ROUTE_CLEARANCE_MARGIN_METERS);
  }

  const cellsToPet = new Int16Array(CELL_COUNT).fill(UNREACHABLE);
  const cellQueue = new Int32Array(CELL_COUNT);
  let queuedCount = 0;
  // A bee whose middle is this near the pet's middle touches it.
  const stingDistanceMeters = petRadiusMeters + beeRadiusMeters + BEE_ROUTE_CLEARANCE_MARGIN_METERS;
  const firstColumn = Math.max(0, columnOfX(petPosition.x - stingDistanceMeters));
  const lastColumn = Math.min(COLUMN_COUNT - 1, columnOfX(petPosition.x + stingDistanceMeters));
  const firstRow = Math.max(0, rowOfY(petPosition.y - stingDistanceMeters));
  const lastRow = Math.min(ROW_COUNT - 1, rowOfY(petPosition.y + stingDistanceMeters));
  for (let row = firstRow; row <= lastRow; row += 1) {
    for (let column = firstColumn; column <= lastColumn; column += 1) {
      const cell = cellIndex(column, row);
      if (isCellBlocked[cell] || distanceBetweenPoints(middleOfCell(column, row), petPosition) > stingDistanceMeters) continue;
      cellsToPet[cell] = 0;
      cellQueue[queuedCount] = cell;
      queuedCount += 1;
    }
  }
  for (let queueIndex = 0; queueIndex < queuedCount; queueIndex += 1) {
    const cell = cellQueue[queueIndex] ?? 0;
    const column = cell % COLUMN_COUNT;
    const row = (cell - column) / COLUMN_COUNT;
    const cellsFromHere = (cellsToPet[cell] ?? 0) + 1;
    for (const { columnStep, rowStep } of NEIGHBOR_STEPS) {
      if (!isStepOpen(isCellBlocked, column, row, columnStep, rowStep)) continue;
      const neighborCell = cellIndex(column + columnStep, row + rowStep);
      if (cellsToPet[neighborCell] !== UNREACHABLE) continue;
      cellsToPet[neighborCell] = cellsFromHere;
      cellQueue[queuedCount] = neighborCell;
      queuedCount += 1;
    }
  }
  return { isCellBlocked, cellsToPet, petPosition: { x: petPosition.x, y: petPosition.y } };
}

/**
 * The point a bee at beePosition flies at to follow the shortest open way to the pet: the farthest point of that way
 * it can reach in a straight line, and the pet itself once the end of the way is in sight (a bee at the middle of the
 * last cell may still be a hair away from the pet). null when no open way leads from the bee to the pet.
 */
export function nextBeeRoutePoint(beeRouteField: BeeRouteField, beePosition: WorldPoint): WorldPoint | null {
  const startCell = routeStartCell(beeRouteField, beePosition);
  if (startCell === null) return null;
  const startMiddle = middleOfCellIndex(startCell);
  let routeCell = startCell;
  let farthestSeenCell = startCell;
  for (let lookAheadIndex = 0; lookAheadIndex < LONGEST_ROUTE_LOOK_AHEAD_CELLS; lookAheadIndex += 1) {
    const nextCell = neighborNearerToPet(beeRouteField, routeCell);
    if (nextCell === routeCell) break;
    routeCell = nextCell;
    if (!isStraightWayOpen(beeRouteField.isCellBlocked, startMiddle, middleOfCellIndex(routeCell))) break;
    farthestSeenCell = routeCell;
  }
  return beeRouteField.cellsToPet[farthestSeenCell] === 0 ? beeRouteField.petPosition : middleOfCellIndex(farthestSeenCell);
}

/** Whether something as wide as twice the clearance, moved along the segment, would touch the path. */
export function isSegmentBlockedByPath(
  segmentStart: WorldPoint,
  segmentEnd: WorldPoint,
  pathPoints: WorldPoint[],
  clearanceMeters: number,
): boolean {
  let previousPathPoint: WorldPoint | undefined;
  for (const pathPoint of pathPoints) {
    const distance = previousPathPoint
      ? distanceBetweenSegments(segmentStart, segmentEnd, previousPathPoint, pathPoint)
      : distanceFromPointToSegment(pathPoint, segmentStart, segmentEnd);
    if (distance < clearanceMeters) return true;
    previousPathPoint = pathPoint;
  }
  return false;
}

function blockCellsNearSegment(
  isCellBlocked: Uint8Array,
  segmentStart: WorldPoint,
  segmentEnd: WorldPoint,
  clearanceMeters: number,
): void {
  const firstColumn = Math.max(0, columnOfX(Math.min(segmentStart.x, segmentEnd.x) - clearanceMeters));
  const lastColumn = Math.min(COLUMN_COUNT - 1, columnOfX(Math.max(segmentStart.x, segmentEnd.x) + clearanceMeters));
  const firstRow = Math.max(0, rowOfY(Math.min(segmentStart.y, segmentEnd.y) - clearanceMeters));
  const lastRow = Math.min(ROW_COUNT - 1, rowOfY(Math.max(segmentStart.y, segmentEnd.y) + clearanceMeters));
  for (let row = firstRow; row <= lastRow; row += 1) {
    for (let column = firstColumn; column <= lastColumn; column += 1) {
      const cell = cellIndex(column, row);
      if (isCellBlocked[cell]) continue;
      if (distanceFromPointToSegment(middleOfCell(column, row), segmentStart, segmentEnd) < clearanceMeters) {
        isCellBlocked[cell] = 1;
      }
    }
  }
}

// A step to a corner neighbor is open only when both cells beside it are: a bee does not cut a corner.
function isStepOpen(isCellBlocked: Uint8Array, column: number, row: number, columnStep: number, rowStep: number): boolean {
  const nextColumn = column + columnStep;
  const nextRow = row + rowStep;
  if (nextColumn < 0 || nextColumn >= COLUMN_COUNT || nextRow < 0 || nextRow >= ROW_COUNT) return false;
  if (isCellBlocked[cellIndex(nextColumn, nextRow)]) return false;
  if (columnStep === 0 || rowStep === 0) return true;
  return !isCellBlocked[cellIndex(nextColumn, row)] && !isCellBlocked[cellIndex(column, nextRow)];
}

function routeStartCell(beeRouteField: BeeRouteField, beePosition: WorldPoint): number | null {
  const beeColumn = columnOfX(beePosition.x);
  const beeRow = rowOfY(beePosition.y);
  if (beeColumn >= 0 && beeColumn < COLUMN_COUNT && beeRow >= 0 && beeRow < ROW_COUNT) {
    const beeCell = cellIndex(beeColumn, beeRow);
    if (beeRouteField.cellsToPet[beeCell] !== UNREACHABLE) return beeCell;
  }
  const searchCells = Math.ceil(FARTHEST_ROUTE_START_METERS / BEE_ROUTE_CELL_METERS);
  let nearestCell: number | null = null;
  let nearestDistance = FARTHEST_ROUTE_START_METERS;
  for (let row = Math.max(0, beeRow - searchCells); row <= Math.min(ROW_COUNT - 1, beeRow + searchCells); row += 1) {
    for (
      let column = Math.max(0, beeColumn - searchCells);
      column <= Math.min(COLUMN_COUNT - 1, beeColumn + searchCells);
      column += 1
    ) {
      const cell = cellIndex(column, row);
      if (beeRouteField.cellsToPet[cell] === UNREACHABLE) continue;
      const distance = distanceBetweenPoints(middleOfCell(column, row), beePosition);
      if (distance >= nearestDistance) continue;
      nearestDistance = distance;
      nearestCell = cell;
    }
  }
  return nearestCell;
}

function neighborNearerToPet(beeRouteField: BeeRouteField, cell: number): number {
  const column = cell % COLUMN_COUNT;
  const row = (cell - column) / COLUMN_COUNT;
  let nearestCell = cell;
  let fewestCellsToPet = beeRouteField.cellsToPet[cell] ?? UNREACHABLE;
  for (const { columnStep, rowStep } of NEIGHBOR_STEPS) {
    if (!isStepOpen(beeRouteField.isCellBlocked, column, row, columnStep, rowStep)) continue;
    const neighborCell = cellIndex(column + columnStep, row + rowStep);
    const neighborCellsToPet = beeRouteField.cellsToPet[neighborCell] ?? UNREACHABLE;
    if (neighborCellsToPet === UNREACHABLE || neighborCellsToPet >= fewestCellsToPet) continue;
    fewestCellsToPet = neighborCellsToPet;
    nearestCell = neighborCell;
  }
  return nearestCell;
}

// Sampled every half cell, so no blocked cell on the way is skipped.
function isStraightWayOpen(isCellBlocked: Uint8Array, wayStart: WorldPoint, wayEnd: WorldPoint): boolean {
  const sampleCount = Math.ceil(distanceBetweenPoints(wayStart, wayEnd) / (BEE_ROUTE_CELL_METERS / 2));
  for (let sampleIndex = 1; sampleIndex < sampleCount; sampleIndex += 1) {
    const fraction = sampleIndex / sampleCount;
    const column = columnOfX(wayStart.x + (wayEnd.x - wayStart.x) * fraction);
    const row = rowOfY(wayStart.y + (wayEnd.y - wayStart.y) * fraction);
    if (isCellBlocked[cellIndex(column, row)]) return false;
  }
  return true;
}

function cellIndex(column: number, row: number): number {
  return row * COLUMN_COUNT + column;
}

function columnOfX(x: number): number {
  return Math.floor(x / BEE_ROUTE_CELL_METERS);
}

function rowOfY(y: number): number {
  return Math.floor(y / BEE_ROUTE_CELL_METERS);
}

function middleOfCell(column: number, row: number): WorldPoint {
  return { x: (column + 0.5) * BEE_ROUTE_CELL_METERS, y: (row + 0.5) * BEE_ROUTE_CELL_METERS };
}

function middleOfCellIndex(cell: number): WorldPoint {
  const column = cell % COLUMN_COUNT;
  return middleOfCell(column, (cell - column) / COLUMN_COUNT);
}
