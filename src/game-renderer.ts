import {
  BEE_HIVE_RADIUS_METERS,
  BEE_RADIUS_METERS,
  DRAWN_LINE_THICKNESS_METERS,
  PET_RADIUS_METERS,
  type BeeSnapshot,
  type GameSimulation,
  type LooseBoxSnapshot,
  type PetSnapshot,
} from './game-simulation';
import {
  WORLD_HEIGHT_METERS,
  type BeeHive,
  type LevelDefinition,
  type SpikeStrip,
  type TerrainPolygon,
  type WorldPoint,
} from './level-definitions';
import { worldToScreen, type WorldView } from './world-view';

const GRID_CELL_METERS = 0.5;
const GRASS_STRIP_HEIGHT_METERS = 0.2;
const BRICK_WIDTH_METERS = 0.6;
const BRICK_HEIGHT_METERS = 0.3;
const MORTAR_THICKNESS_METERS = 0.04;
const SPIKE_WIDTH_METERS = 0.3;
/** Terrain closer than this above an edge covers it, so polygons that only nearly touch show no grass between them. */
const GRASS_COVER_DISTANCE_METERS = 0.05;
/** The sine of the angle to the vertical: steeper edges than this are walls and get no grass. */
const MIN_GRASS_EDGE_FLATNESS = 0.2;

type TerrainEdge = { start: WorldPoint; end: WorldPoint };
/** Positions along an edge: 0 is its start, 1 is its end. */
type EdgeRange = { from: number; to: number };
/** In world meters. */
type TerrainPaths = { groundPath: Path2D; brickPath: Path2D; grassPath: Path2D };

// The terrain never changes during a level, and building its bricks on every frame would waste battery.
const terrainPathsByLevelDefinition = new WeakMap<LevelDefinition, TerrainPaths>();

/** Draws in CSS pixels: the caller has already scaled the context by devicePixelRatio. */
export function renderGameFrame(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  gameSimulation: GameSimulation,
): void {
  const { levelDefinition } = gameSimulation;
  const petSnapshots = gameSimulation.petSnapshots();
  drawGridBackground(context, worldView);
  drawTerrain(context, worldView, levelDefinition);
  for (const spikeStrip of levelDefinition.spikeStrips) {
    drawSpikeStrip(context, worldView, spikeStrip);
  }
  for (const looseBoxSnapshot of gameSimulation.looseBoxSnapshots()) {
    drawLooseBox(context, worldView, looseBoxSnapshot);
  }
  for (const beeHive of levelDefinition.beeHives) {
    drawBeeHive(context, worldView, beeHive);
  }
  drawDrawnLine(context, worldView, gameSimulation.drawnLineWorldPoints());
  for (const petSnapshot of petSnapshots) {
    drawPet(context, worldView, petSnapshot);
  }
  for (const beeSnapshot of gameSimulation.beeSnapshots()) {
    drawBee(context, worldView, beeSnapshot);
  }
  // After the bees, which swarm over the hurt pet and would hide its mark.
  for (const petSnapshot of petSnapshots) {
    if (petSnapshot.isHurt) drawHurtCross(context, worldView, petSnapshot);
  }
}

function drawGridBackground(context: CanvasRenderingContext2D, worldView: WorldView): void {
  const { clientWidth, clientHeight } = context.canvas;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, clientWidth, clientHeight);
  const cellPixels = GRID_CELL_METERS * worldView.pixelsPerMeter;
  // A canvas that is not laid out yet has no size, and a zero step would never end the loops.
  if (cellPixels <= 0) return;
  context.beginPath();
  for (let x = worldView.offsetXPixels % cellPixels; x < clientWidth; x += cellPixels) {
    context.moveTo(x, 0);
    context.lineTo(x, clientHeight);
  }
  for (let y = worldView.offsetYPixels % cellPixels; y < clientHeight; y += cellPixels) {
    context.moveTo(0, y);
    context.lineTo(clientWidth, y);
  }
  context.lineWidth = 1;
  context.strokeStyle = '#e4e4e4';
  context.stroke();
}

function drawTerrain(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  levelDefinition: LevelDefinition,
): void {
  let terrainPaths = terrainPathsByLevelDefinition.get(levelDefinition);
  if (terrainPaths === undefined) {
    terrainPaths = createTerrainPaths(levelDefinition.terrainPolygons);
    terrainPathsByLevelDefinition.set(levelDefinition, terrainPaths);
  }
  context.save();
  context.translate(worldView.offsetXPixels, worldView.offsetYPixels);
  context.scale(worldView.pixelsPerMeter, worldView.pixelsPerMeter);
  context.fillStyle = '#eab788';
  context.fill(terrainPaths.groundPath);
  context.clip(terrainPaths.groundPath);
  context.fillStyle = '#c8703a';
  context.fill(terrainPaths.brickPath);
  context.fillStyle = '#5fb947';
  context.fill(terrainPaths.grassPath);
  context.restore();
}

function createTerrainPaths(terrainPolygons: TerrainPolygon[]): TerrainPaths {
  const clockwisePolygons = terrainPolygons.map(toClockwisePolygon);

  // One path for all the polygons: drawn one by one, a thin light seam would show where two of them touch.
  const groundPath = new Path2D();
  for (const clockwisePolygon of clockwisePolygons) {
    addPolygonToPath(groundPath, clockwisePolygon);
  }

  const grassPath = new Path2D();
  for (const { start, end } of findGrassEdges(clockwisePolygons)) {
    // Extended straight down and not along the edge's normal, so the strips of two slopes meet without a gap.
    addPolygonToPath(grassPath, [
      start,
      end,
      { x: end.x, y: end.y + GRASS_STRIP_HEIGHT_METERS },
      { x: start.x, y: start.y + GRASS_STRIP_HEIGHT_METERS },
    ]);
  }

  return { groundPath, brickPath: createBrickPath(clockwisePolygons.flat()), grassPath };
}

/** Covers the bounding rectangle of the points; the caller clips it to the ground. */
function createBrickPath(terrainPoints: WorldPoint[]): Path2D {
  const brickPath = new Path2D();
  const left = Math.min(...terrainPoints.map((terrainPoint) => terrainPoint.x));
  const right = Math.max(...terrainPoints.map((terrainPoint) => terrainPoint.x));
  const top = Math.min(...terrainPoints.map((terrainPoint) => terrainPoint.y));
  // The terrain goes on below the world, where nothing is visible.
  const bottom = Math.min(WORLD_HEIGHT_METERS, Math.max(...terrainPoints.map((terrainPoint) => terrainPoint.y)));
  for (let row = Math.floor(top / BRICK_HEIGHT_METERS); row * BRICK_HEIGHT_METERS < bottom; row += 1) {
    const rowShift = row % 2 === 0 ? 0 : BRICK_WIDTH_METERS / 2;
    const firstColumn = Math.floor((left - rowShift) / BRICK_WIDTH_METERS);
    for (let column = firstColumn; column * BRICK_WIDTH_METERS + rowShift < right; column += 1) {
      brickPath.rect(
        column * BRICK_WIDTH_METERS + rowShift,
        row * BRICK_HEIGHT_METERS,
        BRICK_WIDTH_METERS - MORTAR_THICKNESS_METERS,
        BRICK_HEIGHT_METERS - MORTAR_THICKNESS_METERS,
      );
    }
  }
  return brickPath;
}

function addPolygonToPath(path: Path2D, polygon: WorldPoint[]): void {
  for (const [pointIndex, point] of polygon.entries()) {
    if (pointIndex === 0) path.moveTo(point.x, point.y);
    else path.lineTo(point.x, point.y);
  }
  path.closePath();
}

/**
 * Clockwise as seen on the screen. Overlapping polygons of opposite directions in one path would cancel
 * each other into a hole, and the direction is also what tells the outer side of an edge.
 */
function toClockwisePolygon(terrainPolygon: TerrainPolygon): TerrainPolygon {
  let doubledArea = 0;
  for (const { start, end } of polygonEdges(terrainPolygon)) {
    doubledArea += start.x * end.y - end.x * start.y;
  }
  return doubledArea < 0 ? [...terrainPolygon].reverse() : terrainPolygon;
}

function polygonEdges(polygon: TerrainPolygon): TerrainEdge[] {
  return polygon.flatMap((start, pointIndex) => {
    const end = polygon[(pointIndex + 1) % polygon.length];
    return end === undefined ? [] : [{ start, end }];
  });
}

/** The parts of the top-facing edges that have no other terrain just above them. */
function findGrassEdges(clockwisePolygons: TerrainPolygon[]): TerrainEdge[] {
  const grassEdges: TerrainEdge[] = [];
  for (const clockwisePolygon of clockwisePolygons) {
    for (const terrainEdge of polygonEdges(clockwisePolygon)) {
      const { start, end } = terrainEdge;
      const edgeLength = Math.hypot(end.x - start.x, end.y - start.y);
      // In a clockwise polygon the top edges are the ones that go right.
      if (end.x - start.x <= MIN_GRASS_EDGE_FLATNESS * edgeLength) continue;
      let openRanges: EdgeRange[] = [{ from: 0, to: 1 }];
      for (const otherPolygon of clockwisePolygons) {
        if (otherPolygon === clockwisePolygon) continue;
        const coveredRange = findCoveredRange(terrainEdge, otherPolygon);
        if (coveredRange !== null) openRanges = subtractRange(openRanges, coveredRange);
      }
      for (const { from, to } of openRanges) {
        grassEdges.push({ start: pointAlongEdge(terrainEdge, from), end: pointAlongEdge(terrainEdge, to) });
      }
    }
  }
  return grassEdges;
}

/** The part of the edge that has the polygon just above it. It is a single range because the polygon is convex. */
function findCoveredRange(terrainEdge: TerrainEdge, clockwisePolygon: TerrainPolygon): EdgeRange | null {
  const raisedStart = { x: terrainEdge.start.x, y: terrainEdge.start.y - GRASS_COVER_DISTANCE_METERS };
  const raisedEnd = { x: terrainEdge.end.x, y: terrainEdge.end.y - GRASS_COVER_DISTANCE_METERS };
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
function depthInsideEdge(polygonEdge: TerrainEdge, point: WorldPoint): number {
  const { start, end } = polygonEdge;
  return (end.x - start.x) * (point.y - start.y) - (end.y - start.y) * (point.x - start.x);
}

function subtractRange(openRanges: EdgeRange[], coveredRange: EdgeRange): EdgeRange[] {
  return openRanges
    .flatMap(({ from, to }) => [
      { from, to: Math.min(to, coveredRange.from) },
      { from: Math.max(from, coveredRange.to), to },
    ])
    .filter(({ from, to }) => from < to);
}

function pointAlongEdge({ start, end }: TerrainEdge, position: number): WorldPoint {
  return { x: start.x + (end.x - start.x) * position, y: start.y + (end.y - start.y) * position };
}

function drawSpikeStrip(context: CanvasRenderingContext2D, worldView: WorldView, spikeStrip: SpikeStrip): void {
  const widthPixels = spikeStrip.width * worldView.pixelsPerMeter;
  const heightPixels = spikeStrip.height * worldView.pixelsPerMeter;
  const spikeCount = Math.max(1, Math.round(spikeStrip.width / SPIKE_WIDTH_METERS));
  const spikeWidthPixels = widthPixels / spikeCount;
  context.save();
  moveOriginToWorldPoint(context, worldView, { x: spikeStrip.centerX, y: spikeStrip.centerY });
  context.rotate(spikeStrip.angleRadians);
  context.beginPath();
  for (let spikeIndex = 0; spikeIndex < spikeCount; spikeIndex += 1) {
    const spikeLeft = -widthPixels / 2 + spikeIndex * spikeWidthPixels;
    context.moveTo(spikeLeft, heightPixels / 2);
    context.lineTo(spikeLeft + spikeWidthPixels / 2, -heightPixels / 2);
    context.lineTo(spikeLeft + spikeWidthPixels, heightPixels / 2);
    context.closePath();
  }
  context.fillStyle = '#cfd4d9';
  context.fill();
  context.lineWidth = 0.03 * worldView.pixelsPerMeter;
  context.lineJoin = 'round';
  context.strokeStyle = '#7f8890';
  context.stroke();
  context.restore();
}

function drawLooseBox(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  looseBoxSnapshot: LooseBoxSnapshot,
): void {
  const widthPixels = looseBoxSnapshot.width * worldView.pixelsPerMeter;
  const heightPixels = looseBoxSnapshot.height * worldView.pixelsPerMeter;
  const outlinePixels = 0.05 * worldView.pixelsPerMeter;
  context.save();
  moveOriginToWorldPoint(context, worldView, { x: looseBoxSnapshot.centerX, y: looseBoxSnapshot.centerY });
  context.rotate(looseBoxSnapshot.angleRadians);
  context.fillStyle = '#d9a866';
  context.fillRect(-widthPixels / 2, -heightPixels / 2, widthPixels, heightPixels);
  context.lineWidth = outlinePixels;
  context.lineJoin = 'miter';
  context.strokeStyle = '#8a5a2b';
  // Inside the box, so that two boxes resting on each other do not look overlapping.
  context.strokeRect(
    (outlinePixels - widthPixels) / 2,
    (outlinePixels - heightPixels) / 2,
    widthPixels - outlinePixels,
    heightPixels - outlinePixels,
  );
  // The wood grain runs along the plank.
  context.beginPath();
  for (const grainPosition of [-1 / 6, 1 / 6]) {
    if (widthPixels >= heightPixels) {
      context.moveTo(-widthPixels * 0.4, heightPixels * grainPosition);
      context.lineTo(widthPixels * 0.4, heightPixels * grainPosition);
    } else {
      context.moveTo(widthPixels * grainPosition, -heightPixels * 0.4);
      context.lineTo(widthPixels * grainPosition, heightPixels * 0.4);
    }
  }
  context.lineWidth = outlinePixels / 2;
  context.lineCap = 'round';
  context.strokeStyle = '#b98343';
  context.stroke();
  context.restore();
}

function drawBeeHive(context: CanvasRenderingContext2D, worldView: WorldView, beeHive: BeeHive): void {
  const radiusPixels = BEE_HIVE_RADIUS_METERS * worldView.pixelsPerMeter;
  context.save();
  moveOriginToWorldPoint(context, worldView, beeHive);
  context.beginPath();
  context.ellipse(0, 0, radiusPixels * 0.9, radiusPixels, 0, 0, Math.PI * 2);
  context.fillStyle = '#f4bd3a';
  context.fill();
  context.clip();
  context.fillStyle = '#d6931f';
  for (const stripeTop of [-0.7, -0.25, 0.2, 0.65]) {
    context.fillRect(-radiusPixels, stripeTop * radiusPixels, radiusPixels * 2, radiusPixels * 0.18);
  }
  context.beginPath();
  context.arc(0, radiusPixels * 0.3, radiusPixels * 0.26, 0, Math.PI * 2);
  context.fillStyle = '#3a2410';
  context.fill();
  context.restore();
}

function drawDrawnLine(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  drawnLineWorldPoints: WorldPoint[],
): void {
  context.beginPath();
  for (const worldPoint of drawnLineWorldPoints) {
    const screenPoint = worldToScreen(worldView, worldPoint);
    context.lineTo(screenPoint.x, screenPoint.y);
  }
  context.lineWidth = DRAWN_LINE_THICKNESS_METERS * worldView.pixelsPerMeter;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.strokeStyle = '#1c1c1c';
  context.stroke();
}

function drawPet(context: CanvasRenderingContext2D, worldView: WorldView, petSnapshot: PetSnapshot): void {
  const radiusPixels = PET_RADIUS_METERS * worldView.pixelsPerMeter;
  context.save();
  moveOriginToWorldPoint(context, worldView, petSnapshot);
  context.rotate(petSnapshot.angleRadians);
  drawEmojiAtOrigin(context, '🐶', 2.2 * radiusPixels);
  if (petSnapshot.isHurt) {
    drawTear(context, -0.42 * radiusPixels, radiusPixels);
    drawTear(context, 0.42 * radiusPixels, radiusPixels);
  }
  context.restore();
}

/** A drop that hangs from the eye: a point at its top and a round bottom. */
function drawTear(context: CanvasRenderingContext2D, tearX: number, petRadiusPixels: number): void {
  const dropRadius = 0.16 * petRadiusPixels;
  const dropCenterY = 0.5 * petRadiusPixels;
  context.beginPath();
  context.moveTo(tearX, 0);
  context.lineTo(tearX + dropRadius, dropCenterY);
  context.arc(tearX, dropCenterY, dropRadius, 0, Math.PI);
  context.closePath();
  context.fillStyle = '#3ba7f5';
  context.fill();
}

/** Not rotated with the pet: the mark is always above it on the screen. */
function drawHurtCross(context: CanvasRenderingContext2D, worldView: WorldView, petSnapshot: PetSnapshot): void {
  const radiusPixels = PET_RADIUS_METERS * worldView.pixelsPerMeter;
  const crossArmPixels = 0.35 * radiusPixels;
  context.save();
  moveOriginToWorldPoint(context, worldView, petSnapshot);
  context.translate(0, -1.7 * radiusPixels);
  context.beginPath();
  context.moveTo(-crossArmPixels, -crossArmPixels);
  context.lineTo(crossArmPixels, crossArmPixels);
  context.moveTo(crossArmPixels, -crossArmPixels);
  context.lineTo(-crossArmPixels, crossArmPixels);
  context.lineWidth = 0.22 * radiusPixels;
  context.lineCap = 'round';
  context.strokeStyle = '#e02b2b';
  context.stroke();
  context.restore();
}

function drawBee(context: CanvasRenderingContext2D, worldView: WorldView, beeSnapshot: BeeSnapshot): void {
  context.save();
  moveOriginToWorldPoint(context, worldView, beeSnapshot);
  // The bee glyph faces left.
  if (beeSnapshot.velocityX > 0) context.scale(-1, 1);
  drawEmojiAtOrigin(context, '🐝', 2.6 * BEE_RADIUS_METERS * worldView.pixelsPerMeter);
  context.restore();
}

function moveOriginToWorldPoint(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  worldPoint: WorldPoint,
): void {
  const screenPoint = worldToScreen(worldView, worldPoint);
  context.translate(screenPoint.x, screenPoint.y);
}

function drawEmojiAtOrigin(context: CanvasRenderingContext2D, emoji: string, fontSizePixels: number): void {
  context.font = `${fontSizePixels}px "Apple Color Emoji", "Noto Color Emoji", "Segoe UI Emoji", sans-serif`;
  context.fillStyle = '#000000';
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  // Centered by the measured glyph and not by textBaseline 'middle': emoji fonts sit off the middle
  // by a different amount on each phone, and the pet would wobble around its body when it rolls.
  const emojiMetrics = context.measureText(emoji);
  const baselineY = (emojiMetrics.actualBoundingBoxAscent - emojiMetrics.actualBoundingBoxDescent) / 2;
  context.fillText(emoji, 0, baselineY);
}
