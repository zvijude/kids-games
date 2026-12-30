import { addCircleToPath, addColorStops, addLineToPath } from './canvas-drawing';
import { createSeededRandom } from './game-simulation';
import {
  WORLD_HEIGHT_METERS,
  WORLD_WIDTH_METERS,
  type LevelDefinition,
  type TerrainPolygon,
  type WorldPoint,
} from './level-definitions';
import {
  findExposedTopSegments,
  isPeg,
  isUnderLava,
  joinSegmentsIntoOutlines,
  pointsAlongOutline,
  toClockwisePolygon,
} from './terrain-outline';

/** Every cell of the soil holds its own specks and at most one pebble. */
const SOIL_CELL_METERS = 0.5;
const PEBBLE_CHANCE = 0.45;
const SPECKS_PER_CELL = 4;
const GRASS_EDGE_SPACING_METERS = 0.16;
const GRASS_TUFT_SPACING_METERS = 0.19;
const TOP_BLADE_COLORS = ['#3c8f2f', '#58b83f', '#8fd957'];

/** One path for all the polygons: drawn one by one, a thin light seam would show where two of them touch. */
export function createTerrainPath(terrainPolygons: TerrainPolygon[]): Path2D {
  const terrainPath = new Path2D();
  for (const clockwisePolygon of terrainPolygons.map(toClockwisePolygon)) {
    addLineToPath(terrainPath, clockwisePolygon);
    terrainPath.closePath();
  }
  return terrainPath;
}

/** The context is scaled to world meters. Too heavy for every frame: it is drawn once for each level. */
export function drawTerrain(
  context: CanvasRenderingContext2D,
  { terrainPolygons, lavaPools }: LevelDefinition,
): void {
  const groundPath = createTerrainPath(terrainPolygons.filter((terrainPolygon) => !isPeg(terrainPolygon)));
  const grassOutlines = joinSegmentsIntoOutlines(
    findExposedTopSegments(terrainPolygons).filter((topSegment) => !isUnderLava(topSegment, lavaPools)),
  );
  const grassLinePath = new Path2D();
  for (const grassOutline of grassOutlines) addLineToPath(grassLinePath, grassOutline);

  drawSoil(context, groundPath, grassLinePath);
  const edgePoints = grassOutlines.flatMap((outline) => pointsAlongOutline(outline, GRASS_EDGE_SPACING_METERS));
  drawGrassLayer(context, groundPath, grassLinePath, edgePoints);
  const tuftPoints = grassOutlines.flatMap((outline) => pointsAlongOutline(outline, GRASS_TUFT_SPACING_METERS));
  drawGrassTufts(context, tuftPoints);
  for (const pegPolygon of terrainPolygons.filter(isPeg)) drawPeg(context, pegPolygon);
}

function drawSoil(context: CanvasRenderingContext2D, groundPath: Path2D, grassLinePath: Path2D): void {
  context.save();
  context.lineJoin = 'round';
  // Before the fill, which covers the inner half of the lines: what is left is only the outline of all the ground
  // together, without the edges between polygons that touch.
  context.lineWidth = 0.16;
  context.strokeStyle = 'rgb(62 36 16 / 22%)';
  context.stroke(groundPath);
  context.lineWidth = 0.07;
  context.strokeStyle = '#4a2c14';
  context.stroke(groundPath);

  context.fillStyle = addColorStops(context.createLinearGradient(0, 3, 0, WORLD_HEIGHT_METERS), [
    [0, '#b07a48'],
    [0.6, '#96622f'],
    [1, '#5d3a1c'],
  ]);
  context.fill(groundPath);
  context.clip(groundPath);
  // Many faint lines on top of each other make the soil lighter towards the surface, without a visible step.
  context.lineCap = 'round';
  context.strokeStyle = 'rgb(236 184 120 / 4%)';
  for (let lightWidth = 0.5; lightWidth <= 2.9; lightWidth += 0.15) {
    context.lineWidth = lightWidth;
    context.stroke(grassLinePath);
  }
  drawPebblesAndSpecks(context);
  context.restore();
}

/** Covers the whole world, a little beyond its sides too; the caller has clipped it to the ground. */
function drawPebblesAndSpecks(context: CanvasRenderingContext2D): void {
  const darkSpeckPath = new Path2D();
  const lightSpeckPath = new Path2D();
  const pebbleShadowPath = new Path2D();
  const pebblePath = new Path2D();
  const pebbleHighlightPath = new Path2D();
  for (let cellLeft = -1; cellLeft < WORLD_WIDTH_METERS + 1; cellLeft += SOIL_CELL_METERS) {
    for (let cellTop = 0; cellTop < WORLD_HEIGHT_METERS; cellTop += SOIL_CELL_METERS) {
      const nextRandom = createRandomAt({ x: cellLeft, y: cellTop });
      for (let speckIndex = 0; speckIndex < SPECKS_PER_CELL; speckIndex += 1) {
        const speckCenter = {
          x: cellLeft + nextRandom() * SOIL_CELL_METERS,
          y: cellTop + nextRandom() * SOIL_CELL_METERS,
        };
        addCircleToPath(speckIndex % 3 === 0 ? lightSpeckPath : darkSpeckPath, speckCenter, 0.012 + nextRandom() * 0.02);
      }
      if (nextRandom() > PEBBLE_CHANCE) continue;
      const radius = 0.05 + nextRandom() * 0.06;
      const center = {
        x: cellLeft + (0.2 + nextRandom() * 0.6) * SOIL_CELL_METERS,
        y: cellTop + (0.2 + nextRandom() * 0.6) * SOIL_CELL_METERS,
      };
      const tilt = nextRandom() - 0.5;
      addPebbleToPath(pebbleShadowPath, { x: center.x + 0.015, y: center.y + 0.025 }, radius * 1.12, tilt);
      addPebbleToPath(pebblePath, center, radius, tilt);
      addPebbleToPath(
        pebbleHighlightPath,
        { x: center.x - radius * 0.3, y: center.y - radius * 0.25 },
        radius * 0.45,
        tilt,
      );
    }
  }
  context.fillStyle = 'rgb(58 32 12 / 45%)';
  context.fill(darkSpeckPath);
  context.fillStyle = 'rgb(240 200 146 / 40%)';
  context.fill(lightSpeckPath);
  context.fillStyle = 'rgb(50 28 10 / 55%)';
  context.fill(pebbleShadowPath);
  context.fillStyle = '#a89780';
  context.fill(pebblePath);
  context.fillStyle = '#d9cbb4';
  context.fill(pebbleHighlightPath);
}

function addPebbleToPath(path: Path2D, center: WorldPoint, radius: number, tiltRadians: number): void {
  // An ellipse starts at the end of its long axis. Without the move, a line would lead there from the last pebble.
  path.moveTo(center.x + radius * Math.cos(tiltRadians), center.y + radius * Math.sin(tiltRadians));
  path.ellipse(center.x, center.y, radius, radius * 0.7, tiltRadians, 0, Math.PI * 2);
}

function drawGrassLayer(
  context: CanvasRenderingContext2D,
  groundPath: Path2D,
  grassLinePath: Path2D,
  edgePoints: WorldPoint[],
): void {
  context.save();
  // Over the brown outline of the soil, which would show between the tufts.
  context.lineJoin = 'round';
  context.lineWidth = 0.08;
  context.strokeStyle = '#3c8f2f';
  context.stroke(grassLinePath);
  // Only the half of each line that is inside the ground is seen, so every width here is twice the visible one.
  context.clip(groundPath);
  for (const { depth, color } of [
    { depth: 0.2, color: '#29691f' },
    { depth: 0.14, color: '#45a032' },
  ]) {
    context.lineWidth = depth * 2;
    context.strokeStyle = color;
    context.stroke(grassLinePath);
    // Uneven round ends that hang over the soil.
    const hangingGrassPath = new Path2D();
    for (const edgePoint of edgePoints) {
      const nextRandom = createRandomAt(edgePoint);
      addCircleToPath(hangingGrassPath, { x: edgePoint.x, y: edgePoint.y + depth }, 0.05 + nextRandom() * 0.06);
    }
    context.fillStyle = color;
    context.fill(hangingGrassPath);
  }
  context.lineWidth = 0.13;
  context.strokeStyle = '#8fd957';
  context.stroke(grassLinePath);
  context.restore();
}

function drawGrassTufts(context: CanvasRenderingContext2D, tuftPoints: WorldPoint[]): void {
  for (const [colorIndex, bladeColor] of TOP_BLADE_COLORS.entries()) {
    const bladePath = new Path2D();
    for (const tuftPoint of tuftPoints) {
      const nextRandom = createRandomAt({ x: tuftPoint.x + colorIndex, y: tuftPoint.y });
      const rootX = tuftPoint.x + (nextRandom() - 0.5) * GRASS_TUFT_SPACING_METERS;
      const height = 0.07 + nextRandom() * 0.11;
      const lean = (nextRandom() - 0.5) * 0.14;
      bladePath.moveTo(rootX - 0.028, tuftPoint.y + 0.05);
      bladePath.quadraticCurveTo(rootX - 0.02, tuftPoint.y - height * 0.5, rootX + lean, tuftPoint.y - height);
      bladePath.quadraticCurveTo(rootX + 0.03, tuftPoint.y - height * 0.4, rootX + 0.028, tuftPoint.y + 0.05);
      bladePath.closePath();
    }
    context.fillStyle = bladeColor;
    context.fill(bladePath);
  }
}

function drawPeg(context: CanvasRenderingContext2D, pegPolygon: TerrainPolygon): void {
  const left = Math.min(...pegPolygon.map((vertex) => vertex.x));
  const right = Math.max(...pegPolygon.map((vertex) => vertex.x));
  const top = Math.min(...pegPolygon.map((vertex) => vertex.y));
  const bottom = Math.max(...pegPolygon.map((vertex) => vertex.y));
  const pegPath = createTerrainPath([pegPolygon]);
  context.save();
  context.clip(pegPath);
  context.fillStyle = addColorStops(context.createLinearGradient(left, top, right, bottom), [
    [0, '#dfe5ea'],
    [0.45, '#a3afba'],
    [1, '#5f6b77'],
  ]);
  context.fill(pegPath);

  const grainPath = new Path2D();
  const nextRandom = createRandomAt({ x: left, y: top });
  for (let grainIndex = 0; grainIndex < 9; grainIndex += 1) {
    const grainCenter = { x: left + nextRandom() * (right - left), y: top + nextRandom() * (bottom - top) };
    addCircleToPath(grainPath, grainCenter, 0.012 + nextRandom() * 0.02);
  }
  context.fillStyle = 'rgb(52 62 72 / 35%)';
  context.fill(grainPath);

  // The outline moved inwards from one side falls outside the clip on the other side: a bevel.
  context.lineJoin = 'miter';
  context.lineWidth = 0.07;
  for (const { shift, bevelColor } of [
    { shift: -0.05, bevelColor: 'rgb(40 48 56 / 45%)' },
    { shift: 0.05, bevelColor: 'rgb(255 255 255 / 65%)' },
  ]) {
    context.save();
    context.translate(shift, shift);
    context.strokeStyle = bevelColor;
    context.stroke(pegPath);
    context.restore();
  }
  context.lineWidth = 0.08;
  context.strokeStyle = '#36414b';
  context.stroke(pegPath);
  context.restore();
}

/** The same place always looks the same, also after the phone is turned and the level is drawn again. */
function createRandomAt(point: WorldPoint): () => number {
  return createSeededRandom((Math.round(point.x * 100) * 73856093) ^ (Math.round(point.y * 100) * 19349663));
}
