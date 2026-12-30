import {
  BEE_HIVE_RADIUS_METERS,
  BEE_RADIUS_METERS,
  BOMB_BLAST_RADIUS_METERS,
  BOMB_RADIUS_METERS,
  DRAWN_LINE_THICKNESS_METERS,
  LAVA_DROP_RADIUS_METERS,
  PET_RADIUS_METERS,
  type BeeSnapshot,
  type BombSnapshot,
  type BoulderSnapshot,
  type ExplosionSnapshot,
  type GameSimulation,
  type LavaDropSnapshot,
  type LooseBoxSnapshot,
  type PetSnapshot,
  type SawBladeSnapshot,
} from './game-simulation';
import {
  WORLD_HEIGHT_METERS,
  type BeeHive,
  type LavaDripper,
  type LavaPool,
  type LevelDefinition,
  type SawBlade,
  type SpikeStrip,
  type TerrainPolygon,
  type WorldPoint,
} from './level-definitions';
import {
  findExposedTopSegments,
  findTerrainBottomAbove,
  isPeg,
  joinSegmentsIntoOutlines,
  toClockwisePolygon,
} from './terrain-outline';
import { worldToScreen, type WorldView } from './world-view';

const GRID_CELL_METERS = 0.5;
const GRASS_THICKNESS_METERS = 0.2;
const BRICK_WIDTH_METERS = 0.6;
const BRICK_HEIGHT_METERS = 0.3;
const MORTAR_THICKNESS_METERS = 0.04;
const LAVA_WAVE_HEIGHT_METERS = 0.12;
const LAVA_WAVE_LENGTH_METERS = 1.2;
const LAVA_WAVE_POINT_DISTANCE_METERS = 0.1;
/** The simulation lists an explosion for this long; the burst reaches its full size at the end of it. */
const EXPLOSION_VISIBLE_SECONDS = 0.4;
const EXPLOSION_SPIKE_COUNT = 14;
const SAW_TOOTH_COUNT = 14;
/** A hive farther than this below the terrain hangs from a twig of its own: a longer rope would cross the level. */
const MAX_BEE_HIVE_ROPE_METERS = 3;
const TWIG_HEIGHT_ABOVE_BEE_HIVE_METERS = 0.45;
/** A swarm that comes sooner than this is as good as immediate, and a label for it would only be noise. */
const MIN_LABELED_RELEASE_SECONDS = 1;
/** Polylines inside a boulder of radius 1. Uneven on purpose, so that its rolling is visible. */
const BOULDER_CRACKS: WorldPoint[][] = [
  [
    { x: -0.65, y: -0.45 },
    { x: -0.25, y: -0.3 },
    { x: -0.1, y: 0.1 },
    { x: 0.2, y: 0.2 },
  ],
  [
    { x: -0.25, y: -0.3 },
    { x: 0.05, y: -0.65 },
  ],
  [
    { x: 0.35, y: 0.75 },
    { x: 0.5, y: 0.4 },
    { x: 0.8, y: 0.25 },
  ],
];
/** The grain of a plank whose length and thickness are 1, from its center. Uneven, as wood is. */
const WOOD_GRAIN_LINES = [
  { fromX: -0.38, toX: 0.1, y: -0.24 },
  { fromX: 0.18, toX: 0.38, y: -0.2 },
  { fromX: -0.3, toX: 0.36, y: 0.04 },
  { fromX: -0.38, toX: -0.05, y: 0.26 },
  { fromX: 0.04, toX: 0.32, y: 0.28 },
];

/** In world meters. grassLinePath runs along the outline itself. */
type TerrainPaths = { groundPath: Path2D; brickPath: Path2D; grassLinePath: Path2D; pegPaths: Path2D[] };

// The terrain never changes during a level, and building its bricks on every frame would waste battery.
const terrainPathsByLevelDefinition = new WeakMap<LevelDefinition, TerrainPaths>();

/**
 * Draws in CSS pixels: the caller has already scaled the context by devicePixelRatio.
 * blockedFingerPoint is where the finger is while the line cannot follow it, or null.
 * animationSeconds is any clock that keeps going: the lava and the fuses move before the run begins too.
 */
export function renderGameFrame(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  gameSimulation: GameSimulation,
  blockedFingerPoint: WorldPoint | null,
  animationSeconds: number,
): void {
  const { levelDefinition } = gameSimulation;
  const isDrawingPhase = gameSimulation.phase === 'drawing';
  const drawnLineWorldPoints = gameSimulation.drawnLineWorldPoints();
  const petSnapshots = gameSimulation.petSnapshots();
  drawGridBackground(context, worldView);
  for (const lavaPool of levelDefinition.lavaPools) {
    drawLavaPool(context, worldView, lavaPool, animationSeconds);
  }
  drawTerrain(context, worldView, levelDefinition);
  for (const spikeStrip of levelDefinition.spikeStrips) {
    drawSpikeStrip(context, worldView, spikeStrip);
  }
  for (const lavaDripper of levelDefinition.lavaDrippers) {
    drawLavaDripper(context, worldView, lavaDripper, levelDefinition.terrainPolygons);
    // Shows what the pipe does before the run begins, when the real drops are not there yet.
    if (isDrawingPhase) {
      drawLavaDrop(context, worldView, { x: lavaDripper.x, y: lavaDripper.y + 2 * LAVA_DROP_RADIUS_METERS });
    }
  }
  for (const sawBlade of levelDefinition.sawBlades) {
    drawSawBladePath(context, worldView, sawBlade);
  }
  for (const looseBoxSnapshot of gameSimulation.looseBoxSnapshots()) {
    drawLooseBox(context, worldView, looseBoxSnapshot);
  }
  for (const boulderSnapshot of gameSimulation.boulderSnapshots()) {
    drawBoulder(context, worldView, boulderSnapshot);
  }
  for (const bombSnapshot of gameSimulation.bombSnapshots()) {
    drawBomb(context, worldView, bombSnapshot, animationSeconds);
  }
  for (const beeHive of levelDefinition.beeHives) {
    drawBeeHiveRope(context, worldView, beeHive, levelDefinition.terrainPolygons);
    drawBeeHive(context, worldView, beeHive);
    if (isDrawingPhase && beeHive.releaseSeconds >= MIN_LABELED_RELEASE_SECONDS) {
      drawBeeHiveReleaseLabel(context, worldView, beeHive);
    }
  }
  drawDrawnLine(context, worldView, drawnLineWorldPoints);
  for (const petSnapshot of petSnapshots) {
    drawPet(context, worldView, petSnapshot);
  }
  for (const sawBladeSnapshot of gameSimulation.sawBladeSnapshots()) {
    drawSawBlade(context, worldView, sawBladeSnapshot);
  }
  for (const beeSnapshot of gameSimulation.beeSnapshots()) {
    drawBee(context, worldView, beeSnapshot);
  }
  for (const lavaDropSnapshot of gameSimulation.lavaDropSnapshots()) {
    drawLavaDrop(context, worldView, lavaDropSnapshot);
  }
  for (const explosionSnapshot of gameSimulation.explosionSnapshots()) {
    drawExplosion(context, worldView, explosionSnapshot);
  }
  // Last of all, because what hurt the pet is on top of it and would hide its mark.
  for (const petSnapshot of petSnapshots) {
    if (petSnapshot.hurtCause === null) continue;
    // Above the pet on the screen, however the pet itself is turned.
    drawRedCross(context, worldView, { x: petSnapshot.x, y: petSnapshot.y - 1.7 * PET_RADIUS_METERS }, 0.21, 0.13);
  }
  if (blockedFingerPoint !== null) {
    drawBlockedStroke(context, worldView, drawnLineWorldPoints.at(-1), blockedFingerPoint);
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

function drawLavaPool(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  lavaPool: LavaPool,
  animationSeconds: number,
): void {
  const { pixelsPerMeter } = worldView;
  const widthPixels = lavaPool.width * pixelsPerMeter;
  const heightPixels = lavaPool.height * pixelsPerMeter;
  const pointCount = Math.max(1, Math.ceil(lavaPool.width / LAVA_WAVE_POINT_DISTANCE_METERS)) + 1;
  const surfacePoints = Array.from({ length: pointCount }, (_unusedValue, pointIndex) => {
    const metersFromLeft = (lavaPool.width * pointIndex) / (pointCount - 1);
    const wavePhase = (metersFromLeft / LAVA_WAVE_LENGTH_METERS) * 2 * Math.PI + animationSeconds * 2;
    return {
      x: metersFromLeft * pixelsPerMeter,
      // The waves only dip below the top of the deadly zone: lava that is drawn is always lava that hurts.
      y: ((1 + Math.sin(wavePhase)) / 2) * LAVA_WAVE_HEIGHT_METERS * pixelsPerMeter,
    };
  });
  context.save();
  moveOriginToWorldPoint(context, worldView, {
    x: lavaPool.centerX - lavaPool.width / 2,
    y: lavaPool.centerY - lavaPool.height / 2,
  });
  const lavaGradient = context.createLinearGradient(0, 0, 0, heightPixels);
  lavaGradient.addColorStop(0, '#ff9a1f');
  lavaGradient.addColorStop(0.4, '#f4511e');
  lavaGradient.addColorStop(1, '#c81e0a');
  context.beginPath();
  for (const surfacePoint of surfacePoints) context.lineTo(surfacePoint.x, surfacePoint.y);
  context.lineTo(widthPixels, heightPixels);
  context.lineTo(0, heightPixels);
  context.closePath();
  context.fillStyle = lavaGradient;
  context.fill();
  context.beginPath();
  for (const surfacePoint of surfacePoints) context.lineTo(surfacePoint.x, surfacePoint.y);
  context.lineWidth = 0.09 * pixelsPerMeter;
  context.lineJoin = 'round';
  context.strokeStyle = '#ffe04a';
  context.stroke();
  context.restore();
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

  context.save();
  context.fillStyle = '#eab788';
  context.fill(terrainPaths.groundPath);
  context.clip(terrainPaths.groundPath);
  context.fillStyle = '#c8703a';
  context.fill(terrainPaths.brickPath);
  // The outer half of the line falls outside the clip, and the round joins leave no gap where the angle changes.
  context.lineWidth = GRASS_THICKNESS_METERS * 2;
  context.lineCap = 'butt';
  context.lineJoin = 'round';
  context.strokeStyle = '#5fb947';
  context.stroke(terrainPaths.grassLinePath);
  context.restore();

  for (const pegPath of terrainPaths.pegPaths) drawPeg(context, pegPath);
  context.restore();
}

/** The context is already scaled to world meters, as the path is. */
function drawPeg(context: CanvasRenderingContext2D, pegPath: Path2D): void {
  context.save();
  context.clip(pegPath);
  context.fillStyle = '#a9b8c6';
  context.fill(pegPath);
  // The same shape moved down and to the right leaves the lighter color only along the top and left edges.
  context.save();
  context.translate(0.1, 0.1);
  context.fillStyle = '#5d6d7c';
  context.fill(pegPath);
  context.restore();
  // Twice the visible width: the outer half falls outside the clip.
  context.lineWidth = 0.09;
  context.lineJoin = 'miter';
  context.strokeStyle = '#2e3943';
  context.stroke(pegPath);
  context.restore();
}

function createTerrainPaths(terrainPolygons: TerrainPolygon[]): TerrainPaths {
  const groundPolygons = terrainPolygons.filter((terrainPolygon) => !isPeg(terrainPolygon));
  // One path for all the polygons: drawn one by one, a thin light seam would show where two of them touch.
  const groundPath = new Path2D();
  for (const clockwisePolygon of groundPolygons.map(toClockwisePolygon)) {
    addLineToPath(groundPath, clockwisePolygon);
    groundPath.closePath();
  }
  const pegPaths = terrainPolygons.filter(isPeg).map((pegPolygon) => {
    const pegPath = new Path2D();
    addLineToPath(pegPath, pegPolygon);
    pegPath.closePath();
    return pegPath;
  });
  const grassLinePath = new Path2D();
  for (const outline of joinSegmentsIntoOutlines(findExposedTopSegments(terrainPolygons))) {
    addLineToPath(grassLinePath, outline);
  }
  return { groundPath, brickPath: createBrickPath(groundPolygons.flat()), grassLinePath, pegPaths };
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

function addLineToPath(path: Path2D | CanvasRenderingContext2D, linePoints: WorldPoint[]): void {
  for (const [pointIndex, linePoint] of linePoints.entries()) {
    if (pointIndex === 0) path.moveTo(linePoint.x, linePoint.y);
    else path.lineTo(linePoint.x, linePoint.y);
  }
}

function drawSpikeStrip(context: CanvasRenderingContext2D, worldView: WorldView, spikeStrip: SpikeStrip): void {
  const widthPixels = spikeStrip.width * worldView.pixelsPerMeter;
  const heightPixels = spikeStrip.height * worldView.pixelsPerMeter;
  // Half as wide as they are high, whatever the size of the strip: wider ones look blunt and harmless.
  const spikeCount = Math.max(1, Math.round(widthPixels / (heightPixels * 0.5)));
  const spikeWidth = widthPixels / spikeCount;
  const tipY = -heightPixels / 2;
  const baseY = heightPixels / 2;
  const tipHeight = heightPixels * 0.3;
  context.save();
  moveOriginToWorldPoint(context, worldView, { x: spikeStrip.centerX, y: spikeStrip.centerY });
  context.rotate(spikeStrip.angleRadians);
  const steelPath = new Path2D();
  const highlightPath = new Path2D();
  const redTipPath = new Path2D();
  for (let spikeIndex = 0; spikeIndex < spikeCount; spikeIndex += 1) {
    const spikeLeft = -widthPixels / 2 + spikeIndex * spikeWidth;
    const tipX = spikeLeft + spikeWidth / 2;
    addLineToPath(steelPath, [
      { x: spikeLeft, y: baseY },
      { x: tipX, y: tipY },
      { x: spikeLeft + spikeWidth, y: baseY },
    ]);
    addLineToPath(highlightPath, [
      { x: spikeLeft, y: baseY },
      { x: tipX, y: tipY },
      { x: spikeLeft + spikeWidth * 0.28, y: baseY },
    ]);
    const tipHalfWidth = (spikeWidth / 2) * (tipHeight / heightPixels);
    addLineToPath(redTipPath, [
      { x: tipX - tipHalfWidth, y: tipY + tipHeight },
      { x: tipX, y: tipY },
      { x: tipX + tipHalfWidth, y: tipY + tipHeight },
    ]);
  }
  context.fillStyle = '#4d565f';
  context.fill(steelPath);
  context.fillStyle = '#c9d1d8';
  context.fill(highlightPath);
  context.fillStyle = '#d62f2f';
  context.fill(redTipPath);
  context.fillStyle = '#23282d';
  context.fillRect(-widthPixels / 2, baseY - heightPixels * 0.18, widthPixels, heightPixels * 0.18);
  context.restore();
}

/**
 * A pipe that comes down from the terrain above, or from beyond the top of the screen when there is none.
 * The point of the dripper, where its drops appear, is at the mouth.
 */
function drawLavaDripper(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  lavaDripper: LavaDripper,
  terrainPolygons: TerrainPolygon[],
): void {
  const { pixelsPerMeter } = worldView;
  const mouth = worldToScreen(worldView, lavaDripper);
  const terrainBottom = findTerrainBottomAbove(terrainPolygons, lavaDripper);
  const pipeTopY = terrainBottom === null ? 0 : worldToScreen(worldView, { x: lavaDripper.x, y: terrainBottom }).y;
  const pipeWidth = 0.22 * pixelsPerMeter;
  const mouthWidth = 0.45 * pixelsPerMeter;
  const mouthHeight = 0.24 * pixelsPerMeter;
  const rimHeight = 0.09 * pixelsPerMeter;
  context.fillStyle = '#3d444b';
  context.fillRect(mouth.x - pipeWidth / 2, pipeTopY, pipeWidth, mouth.y - pipeTopY);
  context.fillStyle = '#7b868f';
  context.fillRect(mouth.x - pipeWidth * 0.3, pipeTopY, pipeWidth * 0.2, mouth.y - pipeTopY);
  context.fillStyle = '#23282d';
  context.fillRect(mouth.x - mouthWidth / 2, mouth.y - mouthHeight, mouthWidth, mouthHeight);
  context.fillStyle = '#ff7a1a';
  context.fillRect(mouth.x - mouthWidth / 2, mouth.y - rimHeight, mouthWidth, rimHeight);
  context.fillStyle = '#ffd23f';
  context.fillRect(mouth.x - mouthWidth * 0.3, mouth.y - rimHeight * 0.6, mouthWidth * 0.6, rimHeight * 0.6);
}

/** Drawn in every phase, so that the player can plan the line around the whole sweep of the blade. */
function drawSawBladePath(context: CanvasRenderingContext2D, worldView: WorldView, sawBlade: SawBlade): void {
  context.save();
  context.beginPath();
  addLineToPath(context, [
    worldToScreen(worldView, { x: sawBlade.fromX, y: sawBlade.fromY }),
    worldToScreen(worldView, { x: sawBlade.toX, y: sawBlade.toY }),
  ]);
  context.setLineDash([0.2 * worldView.pixelsPerMeter, 0.15 * worldView.pixelsPerMeter]);
  context.lineWidth = 0.05 * worldView.pixelsPerMeter;
  context.lineCap = 'butt';
  context.strokeStyle = '#8c8c8c';
  context.stroke();
  context.restore();
}

function drawLooseBox(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  looseBoxSnapshot: LooseBoxSnapshot,
): void {
  const { width, height, angleRadians } = looseBoxSnapshot;
  // Always drawn lying along its longer side, where the grain runs, and turned a quarter when it stands.
  const lengthPixels = Math.max(width, height) * worldView.pixelsPerMeter;
  const thicknessPixels = Math.min(width, height) * worldView.pixelsPerMeter;
  const outlinePixels = 0.05 * worldView.pixelsPerMeter;
  const endCapPixels = Math.min(0.14 * worldView.pixelsPerMeter, lengthPixels * 0.15);
  context.save();
  moveOriginToWorldPoint(context, worldView, { x: looseBoxSnapshot.centerX, y: looseBoxSnapshot.centerY });
  context.rotate(width >= height ? angleRadians : angleRadians + Math.PI / 2);
  context.fillStyle = '#d9a866';
  context.fillRect(-lengthPixels / 2, -thicknessPixels / 2, lengthPixels, thicknessPixels);
  context.fillStyle = '#a8713a';
  context.fillRect(-lengthPixels / 2, -thicknessPixels / 2, endCapPixels, thicknessPixels);
  context.fillRect(lengthPixels / 2 - endCapPixels, -thicknessPixels / 2, endCapPixels, thicknessPixels);
  context.beginPath();
  for (const { fromX, toX, y } of WOOD_GRAIN_LINES) {
    context.moveTo(fromX * lengthPixels, y * thicknessPixels);
    context.lineTo(toX * lengthPixels, y * thicknessPixels);
  }
  context.lineWidth = outlinePixels * 0.6;
  context.lineCap = 'round';
  context.strokeStyle = '#ab7638';
  context.stroke();
  context.lineWidth = outlinePixels;
  context.lineJoin = 'miter';
  context.strokeStyle = '#7a4c20';
  // Inside the box, so that two boxes resting on each other do not look overlapping.
  context.strokeRect(
    (outlinePixels - lengthPixels) / 2,
    (outlinePixels - thicknessPixels) / 2,
    lengthPixels - outlinePixels,
    thicknessPixels - outlinePixels,
  );
  context.restore();
}

function drawBoulder(context: CanvasRenderingContext2D, worldView: WorldView, boulderSnapshot: BoulderSnapshot): void {
  const radiusPixels = boulderSnapshot.radius * worldView.pixelsPerMeter;
  const outlinePixels = 0.07 * worldView.pixelsPerMeter;
  context.save();
  moveOriginToWorldPoint(context, worldView, boulderSnapshot);
  context.rotate(boulderSnapshot.angleRadians);
  drawOutlinedCircle(context, radiusPixels, outlinePixels, '#9b9b98', '#55554f');
  context.beginPath();
  for (const boulderCrack of BOULDER_CRACKS) {
    addLineToPath(
      context,
      boulderCrack.map((crackPoint) => ({ x: crackPoint.x * radiusPixels, y: crackPoint.y * radiusPixels })),
    );
  }
  context.lineWidth = outlinePixels * 0.7;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.stroke();
  context.restore();
}

function drawBomb(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  bombSnapshot: BombSnapshot,
  animationSeconds: number,
): void {
  const { secondsUntilExplosion } = bombSnapshot;
  const radiusPixels = BOMB_RADIUS_METERS * worldView.pixelsPerMeter;
  const isFlashingRed = secondsUntilExplosion <= 1 && Math.floor(secondsUntilExplosion * 8) % 2 === 0;
  context.save();
  moveOriginToWorldPoint(context, worldView, bombSnapshot);

  context.save();
  context.rotate(bombSnapshot.angleRadians);
  const fuseEnd = { x: 0.5 * radiusPixels, y: -1.5 * radiusPixels };
  context.beginPath();
  context.moveTo(0, -radiusPixels);
  context.quadraticCurveTo(0, fuseEnd.y, fuseEnd.x, fuseEnd.y);
  context.lineWidth = 0.14 * radiusPixels;
  context.lineCap = 'round';
  context.strokeStyle = '#a07a4a';
  context.stroke();
  const sparkRadiusPixels = (0.32 + 0.08 * Math.sin(animationSeconds * 25)) * radiusPixels;
  drawBurst(context, fuseEnd, sparkRadiusPixels, 6, '#ff9a1f');
  context.fillStyle = '#3a3a3a';
  context.fillRect(-0.25 * radiusPixels, -1.12 * radiusPixels, 0.5 * radiusPixels, 0.3 * radiusPixels);
  context.beginPath();
  context.arc(0, 0, radiusPixels, 0, Math.PI * 2);
  context.fillStyle = isFlashingRed ? '#e02b2b' : '#1c1c1c';
  context.fill();
  context.restore();

  // Outside the rotation: the number stays upright while the bomb rolls.
  setTextStyle(context, 1.2 * radiusPixels);
  context.fillStyle = '#ffffff';
  context.fillText(String(Math.ceil(secondsUntilExplosion)), 0, 0);
  context.restore();
}

/** Hangs the hive from the terrain close above it, or from a twig of its own when there is none. */
function drawBeeHiveRope(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  beeHive: BeeHive,
  terrainPolygons: TerrainPolygon[],
): void {
  const terrainBottom = findTerrainBottomAbove(terrainPolygons, beeHive);
  const hangsFromTerrain = terrainBottom !== null && beeHive.y - terrainBottom <= MAX_BEE_HIVE_ROPE_METERS;
  const ropeTop = {
    x: beeHive.x,
    y: hangsFromTerrain ? terrainBottom : beeHive.y - BEE_HIVE_RADIUS_METERS - TWIG_HEIGHT_ABOVE_BEE_HIVE_METERS,
  };
  context.beginPath();
  addLineToPath(context, [worldToScreen(worldView, ropeTop), worldToScreen(worldView, beeHive)]);
  context.lineWidth = 0.1 * worldView.pixelsPerMeter;
  context.lineCap = 'butt';
  context.strokeStyle = '#7a5230';
  context.stroke();
  if (!hangsFromTerrain) drawTwig(context, worldView, ropeTop);
}

function drawTwig(context: CanvasRenderingContext2D, worldView: WorldView, twigCenter: WorldPoint): void {
  const { pixelsPerMeter } = worldView;
  context.save();
  moveOriginToWorldPoint(context, worldView, twigCenter);
  context.beginPath();
  context.moveTo(-0.5 * pixelsPerMeter, 0.05 * pixelsPerMeter);
  context.lineTo(0.5 * pixelsPerMeter, -0.05 * pixelsPerMeter);
  context.lineWidth = 0.16 * pixelsPerMeter;
  context.lineCap = 'round';
  context.strokeStyle = '#6b4423';
  context.stroke();
  context.fillStyle = '#4fa83d';
  for (const { leafX, leafY, leafAngle } of [
    { leafX: -0.3, leafY: -0.14, leafAngle: -0.7 },
    { leafX: 0.42, leafY: -0.22, leafAngle: -0.5 },
  ]) {
    context.beginPath();
    context.ellipse(
      leafX * pixelsPerMeter,
      leafY * pixelsPerMeter,
      0.2 * pixelsPerMeter,
      0.09 * pixelsPerMeter,
      leafAngle,
      0,
      Math.PI * 2,
    );
    context.fill();
  }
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

/** Tells the player that this swarm comes only some seconds after the run begins. */
function drawBeeHiveReleaseLabel(context: CanvasRenderingContext2D, worldView: WorldView, beeHive: BeeHive): void {
  const { pixelsPerMeter } = worldView;
  const labelText = `⏱ ${Math.round(beeHive.releaseSeconds)}`;
  context.save();
  moveOriginToWorldPoint(context, worldView, { x: beeHive.x, y: beeHive.y + BEE_HIVE_RADIUS_METERS + 0.35 });
  setTextStyle(context, 0.4 * pixelsPerMeter);
  const halfTextWidth = context.measureText(labelText).width / 2;
  // A thick line with round ends is the pill, and a slightly thicker one under it is its border.
  context.beginPath();
  context.moveTo(-halfTextWidth, 0);
  context.lineTo(halfTextWidth, 0);
  context.lineCap = 'round';
  context.lineWidth = 0.54 * pixelsPerMeter + 2;
  context.strokeStyle = '#9a9a9a';
  context.stroke();
  context.lineWidth = 0.54 * pixelsPerMeter;
  context.strokeStyle = '#ffffff';
  context.stroke();
  context.fillStyle = '#1c1c1c';
  context.fillText(labelText, 0, 0);
  context.restore();
}

function drawDrawnLine(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  drawnLineWorldPoints: WorldPoint[],
): void {
  context.beginPath();
  addLineToPath(
    context,
    drawnLineWorldPoints.map((worldPoint) => worldToScreen(worldView, worldPoint)),
  );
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
  // The body fills the circle of the physics, so the pet is seen touching whatever it rests on.
  drawOutlinedCircle(context, radiusPixels, 0.1 * radiusPixels, '#e8b877', '#a8763e');
  drawEmojiAtOrigin(context, '🐶', 1.5 * radiusPixels);
  if (petSnapshot.hurtCause !== null) {
    for (const eyeX of [-0.3 * radiusPixels, 0.3 * radiusPixels]) {
      drawTeardrop(context, { x: eyeX, y: 0.45 * radiusPixels }, 0.15 * radiusPixels, 0, '#3ba7f5');
    }
  }
  context.restore();
}

/** Tells the player that the line has stopped, and from where it will go on. */
function drawBlockedStroke(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  lastDrawnPoint: WorldPoint | undefined,
  blockedFingerPoint: WorldPoint,
): void {
  if (lastDrawnPoint !== undefined) {
    context.save();
    context.beginPath();
    addLineToPath(context, [worldToScreen(worldView, lastDrawnPoint), worldToScreen(worldView, blockedFingerPoint)]);
    context.setLineDash([0.16 * worldView.pixelsPerMeter, 0.12 * worldView.pixelsPerMeter]);
    context.lineWidth = 0.07 * worldView.pixelsPerMeter;
    context.lineCap = 'butt';
    context.strokeStyle = '#e02b2b';
    context.stroke();
    context.restore();
  }
  drawRedCross(context, worldView, blockedFingerPoint, 0.18, 0.1);
}

function drawRedCross(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  crossCenter: WorldPoint,
  armMeters: number,
  lineWidthMeters: number,
): void {
  const crossArmPixels = armMeters * worldView.pixelsPerMeter;
  context.save();
  moveOriginToWorldPoint(context, worldView, crossCenter);
  context.beginPath();
  context.moveTo(-crossArmPixels, -crossArmPixels);
  context.lineTo(crossArmPixels, crossArmPixels);
  context.moveTo(crossArmPixels, -crossArmPixels);
  context.lineTo(-crossArmPixels, crossArmPixels);
  context.lineWidth = lineWidthMeters * worldView.pixelsPerMeter;
  context.lineCap = 'round';
  context.strokeStyle = '#e02b2b';
  context.stroke();
  context.restore();
}

function drawSawBlade(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  sawBladeSnapshot: SawBladeSnapshot,
): void {
  const radiusPixels = sawBladeSnapshot.radius * worldView.pixelsPerMeter;
  const outlinePixels = 0.04 * worldView.pixelsPerMeter;
  context.save();
  moveOriginToWorldPoint(context, worldView, sawBladeSnapshot);
  context.rotate(sawBladeSnapshot.angleRadians);
  context.beginPath();
  for (let toothIndex = 0; toothIndex < SAW_TOOTH_COUNT; toothIndex += 1) {
    // The tip is right over the root of the next tooth, which leans every tooth to the direction of the spin.
    const rootAngle = (toothIndex * 2 * Math.PI) / SAW_TOOTH_COUNT;
    const tipAngle = ((toothIndex + 1) * 2 * Math.PI) / SAW_TOOTH_COUNT;
    context.lineTo(Math.cos(rootAngle) * radiusPixels * 0.78, Math.sin(rootAngle) * radiusPixels * 0.78);
    context.lineTo(Math.cos(tipAngle) * radiusPixels, Math.sin(tipAngle) * radiusPixels);
  }
  context.closePath();
  context.fillStyle = '#c3cad1';
  context.fill();
  context.lineWidth = outlinePixels;
  context.lineJoin = 'round';
  context.strokeStyle = '#59626b';
  context.stroke();
  drawOutlinedCircle(context, radiusPixels * 0.5, outlinePixels, '#dde2e7', '#59626b');
  drawOutlinedCircle(context, radiusPixels * 0.2, outlinePixels, '#59626b', '#59626b');
  context.restore();
}

function drawBee(context: CanvasRenderingContext2D, worldView: WorldView, beeSnapshot: BeeSnapshot): void {
  context.save();
  moveOriginToWorldPoint(context, worldView, beeSnapshot);
  // The bee glyph faces left.
  if (beeSnapshot.velocityX > 0) context.scale(-1, 1);
  drawEmojiAtOrigin(context, '🐝', 3.4 * BEE_RADIUS_METERS * worldView.pixelsPerMeter);
  context.restore();
}

function drawLavaDrop(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  lavaDropSnapshot: LavaDropSnapshot,
): void {
  const radiusPixels = LAVA_DROP_RADIUS_METERS * worldView.pixelsPerMeter;
  context.save();
  moveOriginToWorldPoint(context, worldView, lavaDropSnapshot);
  drawTeardrop(context, { x: 0, y: 0 }, radiusPixels, -2.2 * radiusPixels, '#ff6a00');
  drawTeardrop(context, { x: 0, y: 0.2 * radiusPixels }, 0.5 * radiusPixels, -0.9 * radiusPixels, '#ffd23f');
  context.restore();
}

function drawExplosion(
  context: CanvasRenderingContext2D,
  worldView: WorldView,
  explosionSnapshot: ExplosionSnapshot,
): void {
  const progress = Math.min(1, explosionSnapshot.ageSeconds / EXPLOSION_VISIBLE_SECONDS);
  // The square root makes it jump out at once and slow down towards its full size.
  const radiusPixels = BOMB_BLAST_RADIUS_METERS * Math.sqrt(progress) * worldView.pixelsPerMeter;
  const burstCenter = { x: 0, y: 0 };
  context.save();
  moveOriginToWorldPoint(context, worldView, explosionSnapshot);
  context.globalAlpha = 1 - progress * progress;
  drawBurst(context, burstCenter, radiusPixels, EXPLOSION_SPIKE_COUNT, '#ff7a1a');
  drawBurst(context, burstCenter, radiusPixels * 0.7, EXPLOSION_SPIKE_COUNT, '#ffc12e');
  drawBurst(context, burstCenter, radiusPixels * 0.35, EXPLOSION_SPIKE_COUNT, '#fff3b0');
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

/** The outline is inside the radius, so the circle is exactly as big as the body it shows. */
function drawOutlinedCircle(
  context: CanvasRenderingContext2D,
  radiusPixels: number,
  outlinePixels: number,
  fillColor: string,
  outlineColor: string,
): void {
  context.beginPath();
  context.arc(0, 0, radiusPixels - outlinePixels / 2, 0, Math.PI * 2);
  context.fillStyle = fillColor;
  context.fill();
  context.lineWidth = outlinePixels;
  context.strokeStyle = outlineColor;
  context.stroke();
}

function drawBurst(
  context: CanvasRenderingContext2D,
  burstCenter: WorldPoint,
  radiusPixels: number,
  spikeCount: number,
  fillColor: string,
): void {
  context.beginPath();
  for (let pointIndex = 0; pointIndex < spikeCount * 2; pointIndex += 1) {
    const pointAngle = (pointIndex * Math.PI) / spikeCount;
    const pointRadius = pointIndex % 2 === 0 ? radiusPixels : radiusPixels * 0.7;
    context.lineTo(
      burstCenter.x + Math.cos(pointAngle) * pointRadius,
      burstCenter.y + Math.sin(pointAngle) * pointRadius,
    );
  }
  context.closePath();
  context.fillStyle = fillColor;
  context.fill();
}

/** A round bottom around the center, and a point at tipY above it. */
function drawTeardrop(
  context: CanvasRenderingContext2D,
  dropCenter: WorldPoint,
  radiusPixels: number,
  tipY: number,
  fillColor: string,
): void {
  context.beginPath();
  context.moveTo(dropCenter.x, tipY);
  context.lineTo(dropCenter.x + radiusPixels, dropCenter.y);
  context.arc(dropCenter.x, dropCenter.y, radiusPixels, 0, Math.PI);
  context.closePath();
  context.fillStyle = fillColor;
  context.fill();
}

/** Text centered on the point it is drawn at. The fonts are those of the page, from style.css. */
function setTextStyle(context: CanvasRenderingContext2D, fontSizePixels: number): void {
  context.font = `700 ${fontSizePixels}px "Segoe UI", Roboto, "Noto Sans Hebrew", "Heebo", "Arial Hebrew", Arial, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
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
