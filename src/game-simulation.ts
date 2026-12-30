import { World, Vec2, Circle, Box, Polygon, type Body } from 'planck';
import {
  WORLD_HEIGHT_METERS,
  WORLD_WIDTH_METERS,
  type BeeHive,
  type LevelDefinition,
  type LooseBox,
  type SpikeStrip,
  type WorldPoint,
} from './level-definitions';

export const PET_RADIUS_METERS = 0.6;
export const BEE_RADIUS_METERS = 0.24;
export const BEE_HIVE_RADIUS_METERS = 0.55;
export const DRAWN_LINE_THICKNESS_METERS = 0.2;
export const INK_LIMIT_METERS = 45;
export const SURVIVE_SECONDS = 7;

const STEPS_PER_SECOND = 60;
const FIXED_STEP_SECONDS = 1 / STEPS_PER_SECOND;
const STEPS_TO_SURVIVE = SURVIVE_SECONDS * STEPS_PER_SECOND;
// A longer frame (the phone switched apps) is cut to this, so the run does not jump ahead while nobody watches.
const LONGEST_FRAME_SECONDS = 0.1;

// Measured from the real game.
const GRAVITY_METERS_PER_SECOND_SQUARED = 4;
const DRAWN_LINE_GRAVITY_SCALE = 2;
const STEPS_FROM_HURT_TO_LOSS = 2.5 * STEPS_PER_SECOND;
const PET_DENSITY = 1;
const PET_FRICTION = 0.2;
const DRAWN_LINE_DENSITY = 1;
const DRAWN_LINE_FRICTION = 0.2;
const MINIMUM_DRAWN_POINT_DISTANCE_METERS = 0.25;
const LOOSE_BOX_DENSITY = 0.6;
const LOOSE_BOX_FRICTION = 0.4;
const BEE_RESTITUTION = 0.3;
const BEE_SPAWN_SECONDS = 1;
const STEPS_BETWEEN_BEE_AIMS = 20;
const SLOWEST_BEE_METERS_PER_SECOND = 1.25;
const FASTEST_BEE_METERS_PER_SECOND = 12.5;

// Not measured: tuned so that a well supported line holds and an undefended pet is always stung in time.
const TERRAIN_FRICTION = 0.2;
const BEE_DENSITY = 0.4;
const BEE_FRICTION = 0.2;
const BEE_AIM_JITTER_RADIANS = 0.8;
const BEE_SPAWN_DISTANCE_FROM_HIVE_CENTER_METERS = 0.25;

const BOUNDARY_WALL_THICKNESS_METERS = 2;

export type GamePhase = 'drawing' | 'running' | 'won' | 'lost';
export type PetSnapshot = { x: number; y: number; angleRadians: number; isHurt: boolean };
export type BeeSnapshot = { x: number; y: number; velocityX: number; velocityY: number };
export type LooseBoxSnapshot = {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  angleRadians: number;
};

type Pet = { body: Body; isHurt: boolean };
type Bee = { body: Body; targetPet: Pet; spawnedAtStep: number };
type LooseBoxPiece = { body: Body; width: number; height: number };

export class GameSimulation {
  readonly levelDefinition: LevelDefinition;
  private readonly nextRandom: () => number;
  private readonly world: World;
  private readonly pets: Pet[];
  private readonly looseBoxPieces: LooseBoxPiece[];
  private readonly spikeBodies: Body[];
  private readonly polygonsThatBlockDrawing: WorldPoint[][];
  private readonly bees: Bee[] = [];
  private drawnPoints: WorldPoint[] = [];
  private drawnLineBody: Body | null = null;
  private currentPhase: GamePhase = 'drawing';
  private drawnLengthMeters = 0;
  private completedSteps = 0;
  private unsteppedSeconds = 0;
  private firstHurtAtStep: number | null = null;

  constructor(levelDefinition: LevelDefinition, randomSeed: number) {
    this.levelDefinition = levelDefinition;
    this.nextRandom = createSeededRandom(randomSeed);
    this.world = new World({ gravity: new Vec2(0, GRAVITY_METERS_PER_SECOND_SQUARED) });

    this.createBoundaryWalls();
    for (const terrainPolygon of levelDefinition.terrainPolygons) {
      this.world.createBody({ type: 'static' }).createFixture({
        shape: new Polygon(terrainPolygon.map((vertex) => new Vec2(vertex.x, vertex.y))),
        friction: TERRAIN_FRICTION,
      });
    }
    this.spikeBodies = levelDefinition.spikeStrips.map((spikeStrip) => {
      const body = this.world.createBody({
        type: 'static',
        position: new Vec2(spikeStrip.centerX, spikeStrip.centerY),
        angle: spikeStrip.angleRadians,
      });
      body.createFixture({
        shape: new Box(spikeStrip.width / 2, spikeStrip.height / 2),
        friction: TERRAIN_FRICTION,
      });
      return body;
    });
    this.looseBoxPieces = levelDefinition.looseBoxes.map((looseBox) => {
      const body = this.world.createBody({
        type: 'dynamic',
        position: new Vec2(looseBox.centerX, looseBox.centerY),
        angle: looseBox.angleRadians,
      });
      body.createFixture({
        shape: new Box(looseBox.width / 2, looseBox.height / 2),
        density: LOOSE_BOX_DENSITY,
        friction: LOOSE_BOX_FRICTION,
      });
      return { body, width: looseBox.width, height: looseBox.height };
    });
    this.pets = levelDefinition.petStarts.map((petStart) => {
      const body = this.world.createBody({ type: 'dynamic', position: new Vec2(petStart.x, petStart.y) });
      body.createFixture({
        shape: new Circle(PET_RADIUS_METERS),
        density: PET_DENSITY,
        friction: PET_FRICTION,
      });
      return { body, isHurt: false };
    });
    this.polygonsThatBlockDrawing = [
      ...levelDefinition.terrainPolygons,
      ...levelDefinition.spikeStrips.map(cornersOfBox),
      ...levelDefinition.looseBoxes.map(cornersOfBox),
    ];

    this.world.on('begin-contact', (contact) => {
      const bodyA = contact.getFixtureA().getBody();
      const bodyB = contact.getFixtureB().getBody();
      this.hurtPetIfTouchedByDeadlyBody(bodyA, bodyB);
      this.hurtPetIfTouchedByDeadlyBody(bodyB, bodyA);
    });
  }

  get phase(): GamePhase {
    return this.currentPhase;
  }

  get secondsRemaining(): number {
    return (STEPS_TO_SURVIVE - this.completedSteps) / STEPS_PER_SECOND;
  }

  get inkUsedMeters(): number {
    return this.drawnLengthMeters;
  }

  tryAddDrawnPoint(point: WorldPoint): boolean {
    if (this.currentPhase !== 'drawing') return false;
    if (point.x < 0 || point.x > WORLD_WIDTH_METERS || point.y < 0 || point.y > WORLD_HEIGHT_METERS) return false;

    const previousPoint = this.drawnPoints.at(-1);
    const addedMeters = previousPoint ? distanceBetweenPoints(previousPoint, point) : 0;
    if (previousPoint && addedMeters < MINIMUM_DRAWN_POINT_DISTANCE_METERS) return false;
    if (this.drawnLengthMeters + addedMeters > INK_LIMIT_METERS) return false;
    if (this.isSegmentBlocked(previousPoint ?? point, point)) return false;

    this.drawnPoints.push({ x: point.x, y: point.y });
    this.drawnLengthMeters += addedMeters;
    return true;
  }

  // Runs even with no line: in the real game, lifting the finger always releases the bees.
  finishDrawing(): void {
    if (this.currentPhase !== 'drawing') return;
    if (this.drawnPoints.length >= 2) this.drawnLineBody = this.createDrawnLineBody();
    else this.drawnPoints = [];
    this.currentPhase = 'running';
  }

  step(deltaSeconds: number): void {
    if (this.currentPhase !== 'running') return;
    this.unsteppedSeconds += Math.min(deltaSeconds, LONGEST_FRAME_SECONDS);
    while (this.phase === 'running' && this.unsteppedSeconds >= FIXED_STEP_SECONDS) {
      this.unsteppedSeconds -= FIXED_STEP_SECONDS;
      this.advanceOneFixedStep();
    }
  }

  petSnapshots(): PetSnapshot[] {
    return this.pets.map((pet) => {
      const position = pet.body.getPosition();
      return { x: position.x, y: position.y, angleRadians: pet.body.getAngle(), isHurt: pet.isHurt };
    });
  }

  beeSnapshots(): BeeSnapshot[] {
    return this.bees.map((bee) => {
      const position = bee.body.getPosition();
      const velocity = bee.body.getLinearVelocity();
      return { x: position.x, y: position.y, velocityX: velocity.x, velocityY: velocity.y };
    });
  }

  looseBoxSnapshots(): LooseBoxSnapshot[] {
    return this.looseBoxPieces.map(({ body, width, height }) => {
      const position = body.getPosition();
      return { centerX: position.x, centerY: position.y, width, height, angleRadians: body.getAngle() };
    });
  }

  drawnLineWorldPoints(): WorldPoint[] {
    const drawnLineBody = this.drawnLineBody;
    return this.drawnPoints.map((drawnPoint) => {
      if (!drawnLineBody) return { x: drawnPoint.x, y: drawnPoint.y };
      const worldPoint = drawnLineBody.getWorldPoint(drawnPoint);
      return { x: worldPoint.x, y: worldPoint.y };
    });
  }

  private advanceOneFixedStep(): void {
    this.spawnDueBees();
    this.aimDueBees();
    this.world.step(FIXED_STEP_SECONDS);
    this.completedSteps += 1;

    if (this.pets.some((pet) => pet.body.getPosition().y > WORLD_HEIGHT_METERS + 1)) {
      this.currentPhase = 'lost';
    } else if (this.completedSteps >= STEPS_TO_SURVIVE) {
      // Checked before the hurt: in the real game a stung pet wins when the timer runs out first.
      this.currentPhase = 'won';
    } else if (
      this.firstHurtAtStep !== null &&
      this.completedSteps - this.firstHurtAtStep >= STEPS_FROM_HURT_TO_LOSS
    ) {
      this.currentPhase = 'lost';
    }
  }

  private hurtPetIfTouchedByDeadlyBody(petBody: Body, deadlyBody: Body): void {
    const touchedPet = this.pets.find((pet) => pet.body === petBody);
    if (!touchedPet) return;
    if (!this.spikeBodies.includes(deadlyBody) && !this.bees.some((bee) => bee.body === deadlyBody)) return;
    touchedPet.isHurt = true;
    this.firstHurtAtStep ??= this.completedSteps;
  }

  private createBoundaryWalls(): void {
    const halfThickness = BOUNDARY_WALL_THICKNESS_METERS / 2;
    // Longer than the world, so nothing slips out over the top corners or below the visible bottom.
    const sideWallShape = new Box(halfThickness, WORLD_HEIGHT_METERS);
    const middleY = WORLD_HEIGHT_METERS / 2;
    const boundaryWalls = [
      { shape: sideWallShape, position: new Vec2(-halfThickness, middleY) },
      { shape: sideWallShape, position: new Vec2(WORLD_WIDTH_METERS + halfThickness, middleY) },
      {
        shape: new Box(WORLD_WIDTH_METERS / 2, halfThickness),
        position: new Vec2(WORLD_WIDTH_METERS / 2, -halfThickness),
      },
    ];
    for (const { shape, position } of boundaryWalls) {
      this.world.createBody({ type: 'static', position }).createFixture({ shape, friction: TERRAIN_FRICTION });
    }
  }

  // The body sits at the world origin, so the drawn points are also its local points: drawnLineWorldPoints relies on it.
  private createDrawnLineBody(): Body {
    const drawnLineBody = this.world.createBody({ type: 'dynamic', gravityScale: DRAWN_LINE_GRAVITY_SCALE });
    const halfThickness = DRAWN_LINE_THICKNESS_METERS / 2;
    let previousPoint: WorldPoint | null = null;
    for (const drawnPoint of this.drawnPoints) {
      // The round joints overlap the segments: with a density, a stroke with more points would weigh more per meter.
      drawnLineBody.createFixture({
        shape: new Circle(new Vec2(drawnPoint.x, drawnPoint.y), halfThickness),
        density: 0,
        friction: DRAWN_LINE_FRICTION,
      });
      if (previousPoint) {
        const segmentCenter = new Vec2((previousPoint.x + drawnPoint.x) / 2, (previousPoint.y + drawnPoint.y) / 2);
        const segmentAngle = Math.atan2(drawnPoint.y - previousPoint.y, drawnPoint.x - previousPoint.x);
        const halfLength = distanceBetweenPoints(previousPoint, drawnPoint) / 2;
        drawnLineBody.createFixture({
          shape: new Box(halfLength, halfThickness, segmentCenter, segmentAngle),
          density: DRAWN_LINE_DENSITY,
          friction: DRAWN_LINE_FRICTION,
        });
      }
      previousPoint = drawnPoint;
    }
    return drawnLineBody;
  }

  private spawnDueBees(): void {
    for (const beeHive of this.levelDefinition.beeHives) {
      const stepsBetweenSpawns = (BEE_SPAWN_SECONDS * STEPS_PER_SECOND) / beeHive.beeCount;
      for (let beeIndex = 0; beeIndex < beeHive.beeCount; beeIndex += 1) {
        if (Math.floor(beeIndex * stepsBetweenSpawns) === this.completedSteps) this.spawnBee(beeHive);
      }
    }
  }

  private spawnBee(beeHive: BeeHive): void {
    const targetPet = this.pets[Math.floor(this.nextRandom() * this.pets.length)];
    if (!targetPet) return;
    const spawnAngle = this.nextRandom() * 2 * Math.PI;
    const body = this.world.createBody({
      type: 'dynamic',
      position: new Vec2(
        beeHive.x + Math.cos(spawnAngle) * BEE_SPAWN_DISTANCE_FROM_HIVE_CENTER_METERS,
        beeHive.y + Math.sin(spawnAngle) * BEE_SPAWN_DISTANCE_FROM_HIVE_CENTER_METERS,
      ),
      gravityScale: 0,
      // The fastest bee moves about its own radius in a step, so without this it can pass through the drawn line.
      bullet: true,
    });
    body.createFixture({
      shape: new Circle(BEE_RADIUS_METERS),
      density: BEE_DENSITY,
      friction: BEE_FRICTION,
      restitution: BEE_RESTITUTION,
    });
    this.bees.push({ body, targetPet, spawnedAtStep: this.completedSteps });
  }

  private aimDueBees(): void {
    for (const bee of this.bees) {
      if ((this.completedSteps - bee.spawnedAtStep) % STEPS_BETWEEN_BEE_AIMS !== 0) continue;
      const beePosition = bee.body.getPosition();
      const petPosition = bee.targetPet.body.getPosition();
      const aimAngle =
        Math.atan2(petPosition.y - beePosition.y, petPosition.x - beePosition.x) +
        (this.nextRandom() * 2 - 1) * BEE_AIM_JITTER_RADIANS;
      const speed =
        SLOWEST_BEE_METERS_PER_SECOND +
        this.nextRandom() * (FASTEST_BEE_METERS_PER_SECOND - SLOWEST_BEE_METERS_PER_SECOND);
      bee.body.setLinearVelocity(new Vec2(Math.cos(aimAngle) * speed, Math.sin(aimAngle) * speed));
    }
  }

  // A line that starts out overlapping a body is thrown away from it by the physics when the run begins.
  private isSegmentBlocked(segmentStart: WorldPoint, segmentEnd: WorldPoint): boolean {
    const halfThickness = DRAWN_LINE_THICKNESS_METERS / 2;
    return (
      this.levelDefinition.petStarts.some(
        (petStart) =>
          distanceFromPointToSegment(petStart, segmentStart, segmentEnd) < PET_RADIUS_METERS + halfThickness,
      ) ||
      this.levelDefinition.beeHives.some(
        (beeHive) =>
          distanceFromPointToSegment(beeHive, segmentStart, segmentEnd) < BEE_HIVE_RADIUS_METERS + halfThickness,
      ) ||
      this.polygonsThatBlockDrawing.some(
        (polygon) => distanceFromSegmentToConvexPolygon(polygon, segmentStart, segmentEnd) < halfThickness,
      )
    );
  }
}

// mulberry32: Math.random has no seed, and a run must repeat exactly for the same seed.
function createSeededRandom(randomSeed: number): () => number {
  let state = randomSeed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function cornersOfBox(box: SpikeStrip | LooseBox): WorldPoint[] {
  const cosine = Math.cos(box.angleRadians);
  const sine = Math.sin(box.angleRadians);
  const halfWidth = box.width / 2;
  const halfHeight = box.height / 2;
  const localCorners: WorldPoint[] = [
    { x: -halfWidth, y: -halfHeight },
    { x: halfWidth, y: -halfHeight },
    { x: halfWidth, y: halfHeight },
    { x: -halfWidth, y: halfHeight },
  ];
  return localCorners.map((corner) => ({
    x: box.centerX + corner.x * cosine - corner.y * sine,
    y: box.centerY + corner.x * sine + corner.y * cosine,
  }));
}

function distanceBetweenPoints(firstPoint: WorldPoint, secondPoint: WorldPoint): number {
  return Math.hypot(secondPoint.x - firstPoint.x, secondPoint.y - firstPoint.y);
}

function distanceFromPointToSegment(point: WorldPoint, segmentStart: WorldPoint, segmentEnd: WorldPoint): number {
  const segmentX = segmentEnd.x - segmentStart.x;
  const segmentY = segmentEnd.y - segmentStart.y;
  const squaredLength = segmentX * segmentX + segmentY * segmentY;
  if (squaredLength === 0) return distanceBetweenPoints(point, segmentStart);
  const projection = ((point.x - segmentStart.x) * segmentX + (point.y - segmentStart.y) * segmentY) / squaredLength;
  const nearestFraction = Math.min(1, Math.max(0, projection));
  return distanceBetweenPoints(point, {
    x: segmentStart.x + segmentX * nearestFraction,
    y: segmentStart.y + segmentY * nearestFraction,
  });
}

function distanceFromSegmentToConvexPolygon(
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
