import { World, Vec2, Circle, Box, type Body } from 'planck';
import {
  WORLD_HEIGHT_METERS,
  WORLD_WIDTH_METERS,
  type LevelDefinition,
  type TerrainBox,
  type WorldPoint,
} from './level-definitions';

export const PET_RADIUS_METERS = 0.45;
export const BEE_RADIUS_METERS = 0.14;
export const BEE_HIVE_RADIUS_METERS = 0.5;
export const DRAWN_LINE_THICKNESS_METERS = 0.14;
export const SURVIVE_SECONDS = 10;

const FIXED_STEP_SECONDS = 1 / 60;
const STEPS_TO_SURVIVE = SURVIVE_SECONDS * 60;
// A longer frame (the phone switched apps) is cut to this, so the run does not jump ahead while nobody watches.
const LONGEST_FRAME_SECONDS = 0.1;
const GRAVITY_METERS_PER_SECOND_SQUARED = 10;

const TERRAIN_FRICTION = 0.8;
const PET_DENSITY = 2;
const PET_FRICTION = 1;

const MINIMUM_DRAWN_POINT_DISTANCE_METERS = 0.12;
// The line must weigh many times the total push of a swarm (about 0.4 N a bee), or bees shove a good shelter away.
const DRAWN_LINE_DENSITY = 4;
const DRAWN_LINE_FRICTION = 0.8;

const BEE_DENSITY = 0.5;
const BEE_ACCELERATION_METERS_PER_SECOND_SQUARED = 12;
// Top speed is acceleration / damping = 4 m/s, about 0.07 m a step. A bee that moves more than its own radius in a
// step can pass through the drawn line.
const BEE_LINEAR_DAMPING = 3;
// Stays below a quarter turn, so a bee always makes some progress toward the pet.
const BEE_WANDER_MAXIMUM_RADIANS = 1.2;
const BEE_WANDER_SLOWEST_RADIANS_PER_SECOND = 0.8;
const BEE_WANDER_FASTEST_RADIANS_PER_SECOND = 2.4;
const BEE_SPAWN_RING_RADIUS_METERS = 0.34;

export type GamePhase = 'drawing' | 'running' | 'won' | 'lost';
export type PetSnapshot = { x: number; y: number; angleRadians: number };
export type BeeSnapshot = { x: number; y: number; velocityX: number; velocityY: number };

type Bee = { body: Body; wanderPhaseRadians: number; wanderRadiansPerSecond: number };

export class GameSimulation {
  readonly levelDefinition: LevelDefinition;
  private readonly nextRandom: () => number;
  private readonly world: World;
  private readonly petBody: Body;
  private readonly bees: Bee[] = [];
  private drawnPoints: WorldPoint[] = [];
  private drawnLineBody: Body | null = null;
  private currentPhase: GamePhase = 'drawing';
  private drawnLengthMeters = 0;
  private completedSteps = 0;
  private unsteppedSeconds = 0;

  constructor(levelDefinition: LevelDefinition, randomSeed: number) {
    this.levelDefinition = levelDefinition;
    this.nextRandom = createSeededRandom(randomSeed);
    this.world = new World({ gravity: new Vec2(0, GRAVITY_METERS_PER_SECOND_SQUARED) });

    for (const terrainBox of levelDefinition.terrainBoxes) {
      const terrainBody = this.world.createBody({
        type: 'static',
        position: new Vec2(terrainBox.centerX, terrainBox.centerY),
        angle: terrainBox.angleRadians,
      });
      terrainBody.createFixture({
        shape: new Box(terrainBox.width / 2, terrainBox.height / 2),
        friction: TERRAIN_FRICTION,
      });
    }

    this.petBody = this.world.createBody({
      type: 'dynamic',
      position: new Vec2(levelDefinition.petStart.x, levelDefinition.petStart.y),
      // A circle that may rotate rolls down any slope whatever its friction, so the pet of the slope level would leave.
      fixedRotation: true,
    });
    this.petBody.createFixture({
      shape: new Circle(PET_RADIUS_METERS),
      density: PET_DENSITY,
      friction: PET_FRICTION,
    });

    this.world.on('begin-contact', (contact) => {
      const bodyA = contact.getFixtureA().getBody();
      const bodyB = contact.getFixtureB().getBody();
      if (bodyA !== this.petBody && bodyB !== this.petBody) return;
      const otherBody = bodyA === this.petBody ? bodyB : bodyA;
      if (this.bees.some((bee) => bee.body === otherBody)) this.currentPhase = 'lost';
    });
  }

  get phase(): GamePhase {
    return this.currentPhase;
  }

  get secondsRemaining(): number {
    return (STEPS_TO_SURVIVE - this.completedSteps) / 60;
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
    if (this.drawnLengthMeters + addedMeters > this.levelDefinition.inkLimitMeters) return false;
    if (isSegmentBlocked(this.levelDefinition, previousPoint ?? point, point)) return false;

    this.drawnPoints.push({ x: point.x, y: point.y });
    this.drawnLengthMeters += addedMeters;
    return true;
  }

  finishDrawing(): void {
    if (this.currentPhase !== 'drawing') return;
    if (this.drawnPoints.length < 2) {
      this.drawnPoints = [];
      this.drawnLengthMeters = 0;
      return;
    }
    this.drawnLineBody = this.createDrawnLineBody();
    this.spawnBees();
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

  petSnapshot(): PetSnapshot {
    const position = this.petBody.getPosition();
    return { x: position.x, y: position.y, angleRadians: this.petBody.getAngle() };
  }

  beeSnapshots(): BeeSnapshot[] {
    return this.bees.map((bee) => {
      const position = bee.body.getPosition();
      const velocity = bee.body.getLinearVelocity();
      return { x: position.x, y: position.y, velocityX: velocity.x, velocityY: velocity.y };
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
    this.steerBees();
    this.world.step(FIXED_STEP_SECONDS);
    this.completedSteps += 1;

    const petPosition = this.petBody.getPosition();
    if (
      petPosition.y > WORLD_HEIGHT_METERS + 2 ||
      petPosition.x < -1 ||
      petPosition.x > WORLD_WIDTH_METERS + 1
    ) {
      this.currentPhase = 'lost';
    }
    if (this.currentPhase === 'running' && this.completedSteps >= STEPS_TO_SURVIVE) this.currentPhase = 'won';
  }

  // The body sits at the world origin, so the drawn points are also its local points: drawnLineWorldPoints relies on it.
  private createDrawnLineBody(): Body {
    const drawnLineBody = this.world.createBody({ type: 'dynamic' });
    const halfThickness = DRAWN_LINE_THICKNESS_METERS / 2;
    const fixtureOptions = { density: DRAWN_LINE_DENSITY, friction: DRAWN_LINE_FRICTION };
    let previousPoint: WorldPoint | null = null;
    for (const drawnPoint of this.drawnPoints) {
      drawnLineBody.createFixture({ shape: new Circle(new Vec2(drawnPoint), halfThickness), ...fixtureOptions });
      if (previousPoint) {
        const segmentCenter = new Vec2(
          (previousPoint.x + drawnPoint.x) / 2,
          (previousPoint.y + drawnPoint.y) / 2,
        );
        const segmentAngle = Math.atan2(drawnPoint.y - previousPoint.y, drawnPoint.x - previousPoint.x);
        const halfLength = distanceBetweenPoints(previousPoint, drawnPoint) / 2;
        drawnLineBody.createFixture({
          shape: new Box(halfLength, halfThickness, segmentCenter, segmentAngle),
          ...fixtureOptions,
        });
      }
      previousPoint = drawnPoint;
    }
    return drawnLineBody;
  }

  private spawnBees(): void {
    for (const beeHive of this.levelDefinition.beeHives) {
      const ringStartRadians = this.nextRandom() * 2 * Math.PI;
      for (let beeIndex = 0; beeIndex < beeHive.beeCount; beeIndex += 1) {
        const ringAngle = ringStartRadians + (beeIndex / beeHive.beeCount) * 2 * Math.PI;
        const body = this.world.createBody({
          type: 'dynamic',
          position: new Vec2(
            beeHive.x + Math.cos(ringAngle) * BEE_SPAWN_RING_RADIUS_METERS,
            beeHive.y + Math.sin(ringAngle) * BEE_SPAWN_RING_RADIUS_METERS,
          ),
          gravityScale: 0,
          linearDamping: BEE_LINEAR_DAMPING,
          fixedRotation: true,
        });
        // No friction: a bee that grips the line stays where it landed instead of sliding along it to look for a gap.
        body.createFixture({ shape: new Circle(BEE_RADIUS_METERS), density: BEE_DENSITY, friction: 0 });
        this.bees.push({
          body,
          wanderPhaseRadians: this.nextRandom() * 2 * Math.PI,
          wanderRadiansPerSecond:
            BEE_WANDER_SLOWEST_RADIANS_PER_SECOND +
            this.nextRandom() * (BEE_WANDER_FASTEST_RADIANS_PER_SECOND - BEE_WANDER_SLOWEST_RADIANS_PER_SECOND),
        });
      }
    }
  }

  private steerBees(): void {
    const petPosition = this.petBody.getPosition();
    const runningSeconds = this.completedSteps * FIXED_STEP_SECONDS;
    for (const bee of this.bees) {
      const beePosition = bee.body.getPosition();
      const wanderAngle =
        BEE_WANDER_MAXIMUM_RADIANS * Math.sin(bee.wanderPhaseRadians + bee.wanderRadiansPerSecond * runningSeconds);
      const steeringAngle =
        Math.atan2(petPosition.y - beePosition.y, petPosition.x - beePosition.x) + wanderAngle;
      const forceNewtons = bee.body.getMass() * BEE_ACCELERATION_METERS_PER_SECOND_SQUARED;
      bee.body.applyForceToCenter(
        new Vec2(Math.cos(steeringAngle) * forceNewtons, Math.sin(steeringAngle) * forceNewtons),
        true,
      );
    }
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

function distanceBetweenPoints(firstPoint: WorldPoint, secondPoint: WorldPoint): number {
  return Math.hypot(secondPoint.x - firstPoint.x, secondPoint.y - firstPoint.y);
}

// A line that starts out overlapping a body is thrown away from it by the physics when the run begins.
function isSegmentBlocked(
  levelDefinition: LevelDefinition,
  segmentStart: WorldPoint,
  segmentEnd: WorldPoint,
): boolean {
  const halfThickness = DRAWN_LINE_THICKNESS_METERS / 2;
  return (
    distanceFromPointToSegment(levelDefinition.petStart, segmentStart, segmentEnd) <
      PET_RADIUS_METERS + halfThickness ||
    levelDefinition.beeHives.some(
      (beeHive) =>
        distanceFromPointToSegment(beeHive, segmentStart, segmentEnd) < BEE_HIVE_RADIUS_METERS + halfThickness,
    ) ||
    levelDefinition.terrainBoxes.some(
      (terrainBox) => distanceFromSegmentToTerrainBox(terrainBox, segmentStart, segmentEnd) < halfThickness,
    )
  );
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

function distanceFromSegmentToTerrainBox(
  terrainBox: TerrainBox,
  segmentStart: WorldPoint,
  segmentEnd: WorldPoint,
): number {
  const halfWidth = terrainBox.width / 2;
  const halfHeight = terrainBox.height / 2;
  const localStart = toTerrainBoxLocalPoint(terrainBox, segmentStart);
  const localEnd = toTerrainBoxLocalPoint(terrainBox, segmentEnd);
  if (doesSegmentEnterCenteredBox(localStart, localEnd, halfWidth, halfHeight)) return 0;

  // Two shapes with straight edges that do not cross are nearest at a corner of one of them.
  const boxCorners: WorldPoint[] = [
    { x: -halfWidth, y: -halfHeight },
    { x: halfWidth, y: -halfHeight },
    { x: halfWidth, y: halfHeight },
    { x: -halfWidth, y: halfHeight },
  ];
  return Math.min(
    distanceFromPointToCenteredBox(localStart, halfWidth, halfHeight),
    distanceFromPointToCenteredBox(localEnd, halfWidth, halfHeight),
    ...boxCorners.map((boxCorner) => distanceFromPointToSegment(boxCorner, localStart, localEnd)),
  );
}

function toTerrainBoxLocalPoint(terrainBox: TerrainBox, point: WorldPoint): WorldPoint {
  const offsetX = point.x - terrainBox.centerX;
  const offsetY = point.y - terrainBox.centerY;
  const cosine = Math.cos(terrainBox.angleRadians);
  const sine = Math.sin(terrainBox.angleRadians);
  return { x: offsetX * cosine + offsetY * sine, y: offsetY * cosine - offsetX * sine };
}

function distanceFromPointToCenteredBox(point: WorldPoint, halfWidth: number, halfHeight: number): number {
  return Math.hypot(Math.max(0, Math.abs(point.x) - halfWidth), Math.max(0, Math.abs(point.y) - halfHeight));
}

function doesSegmentEnterCenteredBox(
  segmentStart: WorldPoint,
  segmentEnd: WorldPoint,
  halfWidth: number,
  halfHeight: number,
): boolean {
  let enterFraction = 0;
  let exitFraction = 1;
  const axes = [
    { start: segmentStart.x, change: segmentEnd.x - segmentStart.x, halfSize: halfWidth },
    { start: segmentStart.y, change: segmentEnd.y - segmentStart.y, halfSize: halfHeight },
  ];
  for (const { start, change, halfSize } of axes) {
    if (change === 0) {
      if (Math.abs(start) > halfSize) return false;
      continue;
    }
    const firstCrossing = (-halfSize - start) / change;
    const secondCrossing = (halfSize - start) / change;
    enterFraction = Math.max(enterFraction, Math.min(firstCrossing, secondCrossing));
    exitFraction = Math.min(exitFraction, Math.max(firstCrossing, secondCrossing));
  }
  return enterFraction <= exitFraction;
}
