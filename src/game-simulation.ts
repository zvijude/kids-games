import { World, Vec2, Circle, Box, Polygon, RevoluteJoint, type Body, type Joint } from 'planck';
import {
  WORLD_HEIGHT_METERS,
  WORLD_WIDTH_METERS,
  type BeeHive,
  type LavaDripper,
  type LavaPool,
  type LevelDefinition,
  type LooseBox,
  type SawBlade,
  type SpikeStrip,
  type WorldPoint,
} from './level-definitions';
import {
  beeRouteCellsBlockedByTerrain,
  beeRouteFieldToPet,
  isSegmentBlockedByPath,
  nextBeeRoutePoint,
  type BeeRouteField,
} from './bee-route';
import {
  distanceBetweenPoints,
  distanceFromPointToSegment,
  distanceFromSegmentToConvexPolygon,
  nearestPointOnPath,
} from './plane-geometry';

export const PET_RADIUS_METERS = 0.6;
export const BEE_RADIUS_METERS = 0.24;
export const BEE_HIVE_RADIUS_METERS = 0.55;
export const DRAWN_LINE_THICKNESS_METERS = 0.2;
export const SURVIVE_SECONDS = 10;
export const LAVA_DROP_RADIUS_METERS = 0.16;
export const BOMB_RADIUS_METERS = 0.38;
export const BOMB_BLAST_RADIUS_METERS = 2.2;
// A shorter stroke is an accidental tap, which must not start the run.
export const MINIMUM_RELEASE_STROKE_METERS = 0.5;

// A run is calm while every pet and every boulder is slower than this.
export const CALM_SPEED_METERS_PER_SECOND = 0.35;
// A level with a saw blade or a lava dripper needs a longer calm: one full cycle seen without harm.
export const EARLY_WIN_CALM_SECONDS = 3;
export const OVERTIME_WIN_CALM_SECONDS = 0.5;
export const MAXIMUM_OVERTIME_SECONDS = 6;
// The run goes on after a pet is hurt, so the player sees it fall and sees a bomb that is about to explode go off.
export const MINIMUM_LOSS_AFTERMATH_SECONDS = 1;
export const MAXIMUM_LOSS_AFTERMATH_SECONDS = 4;
export const LOSS_AFTERMATH_BOMB_FUSE_SECONDS = 3;
// A run never ends sooner than this after a blast, so no explosion is cut in the middle.
export const EXPLOSION_AFTERMATH_SECONDS = 0.5;
// A thrown pet is slow for 0.18 seconds at the top of its flight, which must not count as rest.
export const HURT_PET_REST_SECONDS = 0.25;

const STEPS_PER_SECOND = 60;
const FIXED_STEP_SECONDS = 1 / STEPS_PER_SECOND;
const STEPS_TO_SURVIVE = SURVIVE_SECONDS * STEPS_PER_SECOND;
// A longer frame (the phone switched apps) is cut to this, so the run does not jump ahead while nobody watches.
const LONGEST_FRAME_SECONDS = 0.1;

// Measured from the real game.
const GRAVITY_METERS_PER_SECOND_SQUARED = 4;
const DRAWN_LINE_GRAVITY_SCALE = 2;
const PET_DENSITY = 1;
const PET_FRICTION = 0.2;
const DRAWN_LINE_DENSITY = 1;
const DRAWN_LINE_FRICTION = 0.2;
const MINIMUM_DRAWN_POINT_DISTANCE_METERS = 0.25;
const LOOSE_BOX_DENSITY = 0.6;
const LOOSE_BOX_FRICTION = 0.4;
const BEE_RESTITUTION = 0.3;
const BEE_SPAWN_SECONDS = 0.4;
const STEPS_BETWEEN_BEE_AIMS = 20;
const SLOWEST_BEE_METERS_PER_SECOND = 1.25;
const FASTEST_BEE_METERS_PER_SECOND = 12.5;

// Not measured: tuned so that a well supported line holds and an undefended pet is always stung in time.
const TERRAIN_FRICTION = 0.2;
const BEE_DENSITY = 0.4;
const BEE_FRICTION = 0.2;
const BEE_AIM_JITTER_RADIANS = 0.8;
const BEE_SPAWN_DISTANCE_FROM_HIVE_CENTER_METERS = 0.25;
const LAVA_DROP_DENSITY = 1;
const LAVA_DROP_FRICTION = 0.2;
const BOULDER_DENSITY = 3;
const BOULDER_FRICTION = 0.6;
const BOMB_DENSITY = 1;
const BOMB_FRICTION = 0.4;
// At the bomb's center. A pet that touches the bomb gets a bit more than half of it: about 4 m/s, a 2 m throw.
const BOMB_BLAST_IMPULSE = 8;
const EXPLOSION_VISIBLE_STEPS = 0.4 * STEPS_PER_SECOND;
const SAW_BLADE_FRICTION = 0.2;
const SAW_BLADE_SPIN_RADIANS_PER_SECOND = 8;

// Bees that lift the drawn line. The pull is a share of the line's own weight, so ink never makes a line too heavy for
// them. Above a half and below one: one bee cannot lift a free line, and two can.
const PULL_OF_ONE_BEE_IN_LINE_WEIGHTS = 0.75;
const LINE_LIFT_METERS_PER_SECOND = 3.5;
// How gently the pull drops as the line nears its lifting speed. Close to one step the line shakes.
const LINE_LIFT_SPEED_RESPONSE_SECONDS = 0.1;
const LINE_LIFT_GIVE_UP_SECONDS = 1.5;
// A rise smaller than this is the shaking of a caught line, and does not keep a bee pulling.
const SMALLEST_LINE_RISE_METERS = 0.1;
// The rise of the bee that rose most. A line carried at a slant has risen about a meter less at its middle.
const LINE_THROW_RISE_METERS = 4.3;
const LINE_THROW_TOP_OF_WORLD_METERS = 1;
const LINE_THROW_METERS_PER_SECOND = 6;
// A line nearly as wide as the world has no room to move aside: without a turn it falls back flat over the same place.
const LINE_THROW_TURN_RADIANS_PER_SECOND = 2.5;
// A line nearer than this to the middle of the pets is over them, and has no side that is away from them.
const LINE_OVER_PETS_METERS = 0.5;

// Bees that fly around the drawn line through an opening. An opening lasts only while other bees hold the line up,
// between one and two seconds, so a bee on a route has to follow it fast and exactly. Measured on level 50's line
// and on three lines that open on a first terrain of level 61, 20 seeds each: with a bee that aims every 20 steps at
// a random speed such a line won 1 to 4 runs and the sting came 3 to 4 seconds after the first opening; with the
// values below it won 0 to 3 runs and the sting came 2 to 3 seconds after it.
// A bee that aims only every 20 steps flies past the turns of a route into the line or the terrain.
const STEPS_BETWEEN_BEE_ROUTE_AIMS = 5;
// A passage as narrow as the bee leaves no room for the spread of a straight bee: with more than this the bee hits
// the edge of the passage, and with none the bees fly one exact way and stand in each other's way.
const BEE_ROUTE_AIM_JITTER_RADIANS = 0.15;
// One speed for every bee on a route, so that none dawdles in a passage in front of the others. At the fastest
// speed of a straight bee the bees overshoot the turns and pass no sooner.
const BEE_ROUTE_METERS_PER_SECOND = 9;
// On a level whose bees fly through openings, a bee does not grab a line that this many bees already hold. Without
// the limit every bee that reaches a shut line grabs it, and a bee grabs once in its life: when the opening appears
// no bee is free to enter it, and when the bees that held are free no bee is left to lift. Measured on level 61 and
// on level 50's line, 20 seeds each: with 4 the lines that leave an opening lose in 19 or 20 runs, without a limit
// some of them win in 2 to 5 runs, with 3 level 50's line wins in 6, and with 2 the line is hardly lifted at all.
const MOST_BEES_HOLDING_LINE_WHILE_OTHERS_FLY_THROUGH = 4;

// With continuous collision every touch of a long scribble checks all of its shapes again, and one step can take
// seconds. Without it nothing gets through the line: the fastest bee moves less in a step than its own radius.
const LONGEST_STROKE_WITH_CONTINUOUS_COLLISION_METERS = 20;

const BOUNDARY_WALL_THICKNESS_METERS = 2;

const BEE_COLLISION_CATEGORY = 0x0002;
const LAVA_DROP_COLLISION_CATEGORY = 0x0004;
const COLLIDES_WITH_ALL_BUT_BEES_AND_LAVA_DROPS = 0xffff & ~BEE_COLLISION_CATEGORY & ~LAVA_DROP_COLLISION_CATEGORY;

export type GamePhase = 'drawing' | 'running' | 'won' | 'lost';
// 'lava' is a pool or a drop; 'fell' is leaving the bottom of the world.
export type HurtCause = 'bee' | 'spikes' | 'lava' | 'boulder' | 'bomb' | 'sawBlade' | 'fell';
// The first cause that hurt this pet; null while it is unhurt.
export type PetSnapshot = { x: number; y: number; angleRadians: number; hurtCause: HurtCause | null };
export type BeeSnapshot = { x: number; y: number; velocityX: number; velocityY: number };
export type LooseBoxSnapshot = {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  angleRadians: number;
};
export type LavaDropSnapshot = { x: number; y: number };
export type BoulderSnapshot = { x: number; y: number; radius: number; angleRadians: number };
// Unexploded bombs only.
export type BombSnapshot = { x: number; y: number; angleRadians: number; secondsUntilExplosion: number };
// Listed for 0.4 seconds after a blast.
export type ExplosionSnapshot = { x: number; y: number; ageSeconds: number };
export type SawBladeSnapshot = { x: number; y: number; radius: number; angleRadians: number };

type Pet = { body: Body; hurtCause: HurtCause | null; lastMovedAtStep: number };
// How a bee holds the drawn line while it carries it. Up is a smaller y.
type LineGrip = { joint: Joint; grabbedAtY: number; highestY: number; lastRoseAtStep: number };
type Bee = {
  body: Body;
  targetPet: Pet;
  spawnedAtStep: number;
  lineGrip: LineGrip | null;
  // A bee grabs the line once in its life: from then on it only bounces off it.
  mayGrabDrawnLine: boolean;
  // Whether its latest aim was at a point of a route around the drawn line. Always false on a level without
  // beesFlyThroughOpenings.
  isOnRoute: boolean;
};
type LooseBoxPiece = { body: Body; width: number; height: number };
type RollingBoulder = { body: Body; radius: number };
type LiveBomb = { body: Body; fuseSeconds: number };
type Explosion = { x: number; y: number; explodedAtStep: number };
type MovingSawBlade = { body: Body; sawBlade: SawBlade };
type DrawingObstacleCircle = { x: number; y: number; radius: number };

export class GameSimulation {
  readonly levelDefinition: LevelDefinition;
  private readonly nextRandom: () => number;
  private readonly world: World;
  private readonly pets: Pet[];
  private readonly looseBoxPieces: LooseBoxPiece[];
  private readonly rollingBoulders: RollingBoulder[];
  private readonly movingSawBlades: MovingSawBlade[];
  private readonly polygonsThatBlockDrawing: WorldPoint[][];
  private readonly circlesThatBlockDrawing: DrawingObstacleCircle[];
  private readonly hurtCauseByDeadlyBody = new Map<Body, HurtCause>();
  private readonly bodiesThatStopBlast = new Set<Body>();
  private readonly lavaDropBodies = new Set<Body>();
  // Collected during a physics step, in which the engine forbids destroying a body.
  private readonly touchedLavaDropBodies = new Set<Body>();
  // Collected during a physics step, in which the engine forbids creating a joint.
  private readonly bodiesThatTouchedDrawnLine = new Set<Body>();
  private readonly explosions: Explosion[] = [];
  // null on a level whose bees only aim straight at the pet: nothing of the routes runs there.
  private readonly beeRouteCellsBlockedByTerrain: Uint8Array | null;
  // The routes to a pet are worked out at most once in a step, however many bees ask for them in it.
  private readonly latestBeeRouteByPet = new Map<Pet, { computedAtStep: number; beeRouteField: BeeRouteField }>();
  private liveBombs: LiveBomb[];
  private bees: Bee[] = [];
  private drawnPoints: WorldPoint[] = [];
  private drawnLineBody: Body | null = null;
  private currentPhase: GamePhase = 'drawing';
  private drawnLengthMeters = 0;
  private completedSteps = 0;
  private unsteppedSeconds = 0;
  private firstHurtAtStep: number | null = null;
  private lastDisturbedAtStep = 0;

  constructor(levelDefinition: LevelDefinition, randomSeed: number) {
    this.levelDefinition = levelDefinition;
    this.nextRandom = createSeededRandom(randomSeed);
    this.world = new World({ gravity: new Vec2(0, GRAVITY_METERS_PER_SECOND_SQUARED) });

    this.beeRouteCellsBlockedByTerrain = levelDefinition.beesFlyThroughOpenings
      ? beeRouteCellsBlockedByTerrain(levelDefinition.terrainPolygons, BEE_RADIUS_METERS)
      : null;
    this.createBoundaryWalls();
    for (const terrainPolygon of levelDefinition.terrainPolygons) {
      const body = this.world.createBody({ type: 'static' });
      body.createFixture({
        shape: new Polygon(terrainPolygon.map((vertex) => new Vec2(vertex.x, vertex.y))),
        friction: TERRAIN_FRICTION,
      });
      this.bodiesThatStopBlast.add(body);
    }
    for (const spikeStrip of levelDefinition.spikeStrips) {
      const body = this.world.createBody({
        type: 'static',
        position: new Vec2(spikeStrip.centerX, spikeStrip.centerY),
        angle: spikeStrip.angleRadians,
      });
      body.createFixture({
        shape: new Box(spikeStrip.width / 2, spikeStrip.height / 2),
        friction: TERRAIN_FRICTION,
      });
      this.hurtCauseByDeadlyBody.set(body, 'spikes');
    }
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
      this.bodiesThatStopBlast.add(body);
      return { body, width: looseBox.width, height: looseBox.height };
    });
    this.rollingBoulders = levelDefinition.boulders.map((boulder) => {
      const body = this.world.createBody({ type: 'dynamic', position: new Vec2(boulder.x, boulder.y) });
      body.createFixture({
        shape: new Circle(boulder.radius),
        density: BOULDER_DENSITY,
        friction: BOULDER_FRICTION,
      });
      this.hurtCauseByDeadlyBody.set(body, 'boulder');
      this.bodiesThatStopBlast.add(body);
      return { body, radius: boulder.radius };
    });
    this.liveBombs = levelDefinition.bombs.map((bomb) => {
      const body = this.world.createBody({ type: 'dynamic', position: new Vec2(bomb.x, bomb.y) });
      body.createFixture({
        shape: new Circle(BOMB_RADIUS_METERS),
        density: BOMB_DENSITY,
        friction: BOMB_FRICTION,
      });
      return { body, fuseSeconds: bomb.fuseSeconds };
    });
    this.movingSawBlades = levelDefinition.sawBlades.map((sawBlade) => {
      const body = this.world.createBody({
        type: 'kinematic',
        position: new Vec2(sawBlade.fromX, sawBlade.fromY),
        angularVelocity: SAW_BLADE_SPIN_RADIANS_PER_SECOND,
      });
      body.createFixture({ shape: new Circle(sawBlade.radius), friction: SAW_BLADE_FRICTION });
      this.hurtCauseByDeadlyBody.set(body, 'sawBlade');
      return { body, sawBlade };
    });
    this.pets = levelDefinition.petStarts.map((petStart) => {
      const body = this.world.createBody({ type: 'dynamic', position: new Vec2(petStart.x, petStart.y) });
      body.createFixture({
        shape: new Circle(PET_RADIUS_METERS),
        density: PET_DENSITY,
        friction: PET_FRICTION,
      });
      return { body, hurtCause: null, lastMovedAtStep: 0 };
    });
    this.polygonsThatBlockDrawing = [
      ...levelDefinition.terrainPolygons,
      ...levelDefinition.spikeStrips.map(cornersOfBox),
      ...levelDefinition.looseBoxes.map(cornersOfBox),
    ];
    this.circlesThatBlockDrawing = [
      ...levelDefinition.petStarts.map(({ x, y }) => ({ x, y, radius: PET_RADIUS_METERS })),
      ...levelDefinition.beeHives.map(({ x, y }) => ({ x, y, radius: BEE_HIVE_RADIUS_METERS })),
      ...levelDefinition.boulders,
      ...levelDefinition.bombs.map(({ x, y }) => ({ x, y, radius: BOMB_RADIUS_METERS })),
      ...levelDefinition.sawBlades.map(({ fromX, fromY, radius }) => ({ x: fromX, y: fromY, radius })),
    ];

    this.world.on('begin-contact', (contact) => {
      const bodyA = contact.getFixtureA().getBody();
      const bodyB = contact.getFixtureB().getBody();
      this.hurtPetIfTouchedByDeadlyBody(bodyA, bodyB);
      this.hurtPetIfTouchedByDeadlyBody(bodyB, bodyA);
      if (this.lavaDropBodies.has(bodyA)) this.touchedLavaDropBodies.add(bodyA);
      if (this.lavaDropBodies.has(bodyB)) this.touchedLavaDropBodies.add(bodyB);
      if (bodyA === this.drawnLineBody) this.bodiesThatTouchedDrawnLine.add(bodyB);
      if (bodyB === this.drawnLineBody) this.bodiesThatTouchedDrawnLine.add(bodyA);
    });
  }

  get phase(): GamePhase {
    return this.currentPhase;
  }

  // Frozen from the moment a pet is hurt: from then on the level can only be lost. Stays at 0 during overtime.
  get secondsRemaining(): number {
    return Math.max(0, STEPS_TO_SURVIVE - (this.firstHurtAtStep ?? this.completedSteps)) / STEPS_PER_SECOND;
  }

  // The countdown is over and no pet is hurt, but something is still moving or about to happen.
  get isOvertime(): boolean {
    return (
      this.currentPhase === 'running' && this.firstHurtAtStep === null && this.completedSteps >= STEPS_TO_SURVIVE
    );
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
    if (this.isSegmentBlocked(previousPoint ?? point, point)) return false;

    this.drawnPoints.push({ x: point.x, y: point.y });
    this.drawnLengthMeters += addedMeters;
    return true;
  }

  get canReleaseStroke(): boolean {
    return this.currentPhase === 'drawing' && this.drawnLengthMeters >= MINIMUM_RELEASE_STROKE_METERS;
  }

  cancelDrawing(): void {
    if (this.currentPhase !== 'drawing') return;
    this.drawnPoints = [];
    this.drawnLengthMeters = 0;
  }

  // Runs with any stroke, even none. The screen checks canReleaseStroke first and cancels a stroke that is too short.
  finishDrawing(): void {
    if (this.currentPhase !== 'drawing') return;
    if (this.drawnPoints.length >= 2) {
      this.drawnLineBody = this.createDrawnLineBody();
      this.bodiesThatStopBlast.add(this.drawnLineBody);
      this.world.setContinuousPhysics(this.drawnLengthMeters <= LONGEST_STROKE_WITH_CONTINUOUS_COLLISION_METERS);
    } else {
      this.drawnPoints = [];
    }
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
      return { x: position.x, y: position.y, angleRadians: pet.body.getAngle(), hurtCause: pet.hurtCause };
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

  lavaDropSnapshots(): LavaDropSnapshot[] {
    return [...this.lavaDropBodies].map((body) => {
      const position = body.getPosition();
      return { x: position.x, y: position.y };
    });
  }

  boulderSnapshots(): BoulderSnapshot[] {
    return this.rollingBoulders.map(({ body, radius }) => {
      const position = body.getPosition();
      return { x: position.x, y: position.y, radius, angleRadians: body.getAngle() };
    });
  }

  bombSnapshots(): BombSnapshot[] {
    return this.liveBombs.map(({ body, fuseSeconds }) => {
      const position = body.getPosition();
      return {
        x: position.x,
        y: position.y,
        angleRadians: body.getAngle(),
        secondsUntilExplosion: fuseSeconds - this.completedSteps / STEPS_PER_SECOND,
      };
    });
  }

  explosionSnapshots(): ExplosionSnapshot[] {
    return this.explosions
      .filter(({ explodedAtStep }) => this.completedSteps - explodedAtStep < EXPLOSION_VISIBLE_STEPS)
      .map(({ x, y, explodedAtStep }) => ({
        x,
        y,
        ageSeconds: (this.completedSteps - explodedAtStep) / STEPS_PER_SECOND,
      }));
  }

  sawBladeSnapshots(): SawBladeSnapshot[] {
    return this.movingSawBlades.map(({ body, sawBlade }) => {
      const position = body.getPosition();
      return { x: position.x, y: position.y, radius: sawBlade.radius, angleRadians: body.getAngle() };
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
    this.spawnDueLavaDrops();
    this.steerSawBlades();
    if (this.drawnLineBody) this.pullDrawnLineUp(this.drawnLineBody);
    this.world.step(FIXED_STEP_SECONDS);
    this.completedSteps += 1;
    if (this.drawnLineBody) this.updateLineGrips(this.drawnLineBody);
    this.removeFinishedLavaDrops();
    this.hurtPetsInLavaPools();
    this.explodeDueBombs();

    const fallenPets = this.pets.filter((pet) => isBelowWorld(pet.body));
    for (const fallenPet of fallenPets) this.hurtPet(fallenPet, 'fell');
    this.recordMovement();

    if (this.firstHurtAtStep !== null) {
      if (this.isLossAftermathOver(this.firstHurtAtStep)) this.currentPhase = 'lost';
    } else if (this.isDangerOver()) {
      this.currentPhase = 'won';
    }
  }

  private recordMovement(): void {
    for (const pet of this.pets) {
      if (!isMoving(pet.body)) continue;
      pet.lastMovedAtStep = this.completedSteps;
      this.lastDisturbedAtStep = this.completedSteps;
    }
    // A boulder that left the world falls forever and is no longer a danger.
    if (this.rollingBoulders.some(({ body }) => !isBelowWorld(body) && isMoving(body))) {
      this.lastDisturbedAtStep = this.completedSteps;
    }
  }

  private isDangerOver(): boolean {
    if (this.hasPendingEvent() || this.isExplosionUnderWay()) return false;
    const calmSteps = this.completedSteps - this.lastDisturbedAtStep;
    if (calmSteps >= stepsInSeconds(earlyWinCalmSeconds(this.levelDefinition))) return true;
    const overtimeSteps = this.completedSteps - STEPS_TO_SURVIVE;
    if (overtimeSteps < 0) return false;
    return (
      calmSteps >= stepsInSeconds(OVERTIME_WIN_CALM_SECONDS) || overtimeSteps >= stepsInSeconds(MAXIMUM_OVERTIME_SECONDS)
    );
  }

  // An event of step N happens at the start of the step after N completed steps, so at N it is still pending.
  private hasPendingEvent(): boolean {
    const { beeHives, lavaDrippers } = this.levelDefinition;
    return (
      this.liveBombs.length > 0 ||
      beeHives.some((beeHive) => stepsInSeconds(beeHive.releaseSeconds) >= this.completedSteps) ||
      lavaDrippers.some((lavaDripper) => stepsInSeconds(lavaDripper.firstDropSeconds) >= this.completedSteps)
    );
  }

  private isExplosionUnderWay(): boolean {
    return this.explosions.some(
      ({ explodedAtStep }) => this.completedSteps - explodedAtStep < stepsInSeconds(EXPLOSION_AFTERMATH_SECONDS),
    );
  }

  private isLossAftermathOver(firstHurtAtStep: number): boolean {
    const aftermathSteps = this.completedSteps - firstHurtAtStep;
    if (aftermathSteps >= stepsInSeconds(MAXIMUM_LOSS_AFTERMATH_SECONDS)) return true;
    if (aftermathSteps < stepsInSeconds(MINIMUM_LOSS_AFTERMATH_SECONDS)) return false;
    const isBombAboutToExplode = this.liveBombs.some(
      ({ fuseSeconds }) =>
        stepsInSeconds(fuseSeconds) - this.completedSteps <= stepsInSeconds(LOSS_AFTERMATH_BOMB_FUSE_SECONDS),
    );
    const isHurtPetMoving = this.pets.some(
      (pet) =>
        pet.hurtCause !== null &&
        !isBelowWorld(pet.body) &&
        this.completedSteps - pet.lastMovedAtStep < stepsInSeconds(HURT_PET_REST_SECONDS),
    );
    return !isBombAboutToExplode && !this.isExplosionUnderWay() && !isHurtPetMoving;
  }

  private hurtPetIfTouchedByDeadlyBody(petBody: Body, deadlyBody: Body): void {
    const hurtCause = this.hurtCauseByDeadlyBody.get(deadlyBody);
    if (!hurtCause) return;
    const touchedPet = this.pets.find((pet) => pet.body === petBody);
    if (touchedPet) this.hurtPet(touchedPet, hurtCause);
  }

  private hurtPet(pet: Pet, hurtCause: HurtCause): void {
    pet.hurtCause ??= hurtCause;
    this.firstHurtAtStep ??= this.completedSteps;
  }

  private hurtPetsInLavaPools(): void {
    for (const pet of this.pets) {
      const petPosition = pet.body.getPosition();
      if (this.levelDefinition.lavaPools.some((lavaPool) => doesPetOverlapLavaPool(petPosition, lavaPool))) {
        this.hurtPet(pet, 'lava');
      }
    }
  }

  private spawnDueLavaDrops(): void {
    for (const lavaDripper of this.levelDefinition.lavaDrippers) {
      const stepsSinceFirstDrop = this.completedSteps - stepsInSeconds(lavaDripper.firstDropSeconds);
      // Otherwise a calm gathered before the first drop would win while that drop is still in the air.
      if (stepsSinceFirstDrop === 0) this.lastDisturbedAtStep = this.completedSteps;
      if (stepsSinceFirstDrop >= 0 && stepsSinceFirstDrop % stepsInSeconds(lavaDripper.intervalSeconds) === 0) {
        this.spawnLavaDrop(lavaDripper);
      }
    }
  }

  private spawnLavaDrop(lavaDripper: LavaDripper): void {
    // A bullet, so that a fast drop is stopped at the top of a roof and never reaches the pet right under it.
    const body = this.world.createBody({
      type: 'dynamic',
      position: new Vec2(lavaDripper.x, lavaDripper.y),
      bullet: true,
    });
    body.createFixture({
      shape: new Circle(LAVA_DROP_RADIUS_METERS),
      density: LAVA_DROP_DENSITY,
      friction: LAVA_DROP_FRICTION,
      filterCategoryBits: LAVA_DROP_COLLISION_CATEGORY,
      filterMaskBits: COLLIDES_WITH_ALL_BUT_BEES_AND_LAVA_DROPS,
    });
    this.lavaDropBodies.add(body);
    this.hurtCauseByDeadlyBody.set(body, 'lava');
  }

  private removeFinishedLavaDrops(): void {
    for (const body of this.lavaDropBodies) {
      if (!this.touchedLavaDropBodies.has(body) && !isBelowWorld(body)) continue;
      this.lavaDropBodies.delete(body);
      this.hurtCauseByDeadlyBody.delete(body);
      this.world.destroyBody(body);
    }
    this.touchedLavaDropBodies.clear();
  }

  // The velocity is taken from the planned position of the next step, so rounding never moves a blade off its path.
  private steerSawBlades(): void {
    const secondsAfterStep = (this.completedSteps + 1) / STEPS_PER_SECOND;
    for (const { body, sawBlade } of this.movingSawBlades) {
      const position = body.getPosition();
      const nextPosition = sawBladePositionAt(sawBlade, secondsAfterStep);
      body.setLinearVelocity(
        new Vec2(
          (nextPosition.x - position.x) * STEPS_PER_SECOND,
          (nextPosition.y - position.y) * STEPS_PER_SECOND,
        ),
      );
    }
  }

  private explodeDueBombs(): void {
    const dueBombs = this.liveBombs.filter(({ fuseSeconds }) => this.completedSteps >= stepsInSeconds(fuseSeconds));
    for (const dueBomb of dueBombs) this.explodeBomb(dueBomb);
  }

  private explodeBomb(explodingBomb: LiveBomb): void {
    const bombPosition = explodingBomb.body.getPosition();
    const blastCenter: WorldPoint = { x: bombPosition.x, y: bombPosition.y };
    this.liveBombs = this.liveBombs.filter((liveBomb) => liveBomb !== explodingBomb);
    this.world.destroyBody(explodingBomb.body);
    this.explosions.push({ ...blastCenter, explodedAtStep: this.completedSteps });
    this.lastDisturbedAtStep = this.completedSteps;

    for (const pet of this.pets) {
      const petPosition = pet.body.getPosition();
      if (distanceBetweenPoints(blastCenter, petPosition) >= BOMB_BLAST_RADIUS_METERS) continue;
      if (!this.isBlastStoppedBetween(blastCenter, petPosition)) this.hurtPet(pet, 'bomb');
    }

    const beesInBlast = this.bees.filter(
      (bee) => distanceBetweenPoints(blastCenter, bee.body.getPosition()) < BOMB_BLAST_RADIUS_METERS,
    );
    this.bees = this.bees.filter((bee) => !beesInBlast.includes(bee));
    for (const { body } of beesInBlast) {
      this.hurtCauseByDeadlyBody.delete(body);
      this.world.destroyBody(body);
    }

    const thrownBodies = [
      ...this.pets.map((pet) => pet.body),
      ...this.looseBoxPieces.map((looseBoxPiece) => looseBoxPiece.body),
      ...this.rollingBoulders.map((rollingBoulder) => rollingBoulder.body),
      ...this.liveBombs.map((liveBomb) => liveBomb.body),
      ...this.lavaDropBodies,
    ];
    for (const body of thrownBodies) applyBlastImpulse(body, body.getWorldCenter(), blastCenter);
    if (this.drawnLineBody) {
      // The center of a bent line can be far from the line itself, so the blast hits its nearest point.
      const nearestLinePoint = nearestPointOnPath(blastCenter, this.drawnLineWorldPoints());
      applyBlastImpulse(this.drawnLineBody, nearestLinePoint, blastCenter);
    }
  }

  private isBlastStoppedBetween(blastCenter: WorldPoint, petPosition: WorldPoint): boolean {
    let isStopped = false;
    this.world.rayCast(
      new Vec2(blastCenter.x, blastCenter.y),
      new Vec2(petPosition.x, petPosition.y),
      (fixture) => {
        // The engine's return codes: -1 ignores this fixture and goes on, 0 ends the ray.
        if (!this.bodiesThatStopBlast.has(fixture.getBody())) return -1;
        isStopped = true;
        return 0;
      },
    );
    return isStopped;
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
      const stepsSinceRelease = this.completedSteps - stepsInSeconds(beeHive.releaseSeconds);
      if (stepsSinceRelease === 0) this.lastDisturbedAtStep = this.completedSteps;
      const stepsBetweenSpawns = (BEE_SPAWN_SECONDS * STEPS_PER_SECOND) / beeHive.beeCount;
      for (let beeIndex = 0; beeIndex < beeHive.beeCount; beeIndex += 1) {
        if (Math.floor(beeIndex * stepsBetweenSpawns) === stepsSinceRelease) this.spawnBee(beeHive);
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
      density: this.levelDefinition.beeDensity ?? BEE_DENSITY,
      friction: BEE_FRICTION,
      restitution: BEE_RESTITUTION,
      filterCategoryBits: BEE_COLLISION_CATEGORY,
    });
    this.hurtCauseByDeadlyBody.set(body, 'bee');
    this.bees.push({
      body,
      targetPet,
      spawnedAtStep: this.completedSteps,
      lineGrip: null,
      mayGrabDrawnLine: this.levelDefinition.beesLiftDrawnLine ?? false,
      isOnRoute: false,
    });
  }

  private pullDrawnLineUp(drawnLineBody: Body): void {
    const carrierBodies = this.bees.filter((bee) => bee.lineGrip !== null).map((bee) => bee.body);
    const lineMass = drawnLineBody.getMass();
    const lineWeight = lineMass * GRAVITY_METERS_PER_SECOND_SQUARED * DRAWN_LINE_GRAVITY_SCALE;
    for (const carrierBody of carrierBodies) {
      const missingRiseSpeed = LINE_LIFT_METERS_PER_SECOND + carrierBody.getLinearVelocity().y;
      const pullOfAllAtLiftSpeed = lineWeight + (lineMass * missingRiseSpeed) / LINE_LIFT_SPEED_RESPONSE_SECONDS;
      const pull = Math.min(
        lineWeight * PULL_OF_ONE_BEE_IN_LINE_WEIGHTS,
        Math.max(0, pullOfAllAtLiftSpeed / carrierBodies.length),
      );
      carrierBody.applyForceToCenter(new Vec2(0, -pull), true);
    }
  }

  private updateLineGrips(drawnLineBody: Body): void {
    // No limit on a level without beesFlyThroughOpenings: there every bee that touches the line grabs it.
    const mostBeesHoldingLine = this.beeRouteCellsBlockedByTerrain
      ? MOST_BEES_HOLDING_LINE_WHILE_OTHERS_FLY_THROUGH
      : Infinity;
    let beesHoldingLineCount = this.bees.filter((bee) => bee.lineGrip !== null).length;
    for (const bee of this.bees) {
      // A bee on a route that brushes the line does not grab it: it would hang in the passage it was flying through
      // and shut it for the bees behind it.
      if (
        bee.mayGrabDrawnLine &&
        !bee.isOnRoute &&
        beesHoldingLineCount < mostBeesHoldingLine &&
        this.bodiesThatTouchedDrawnLine.has(bee.body)
      ) {
        this.grabDrawnLine(bee, drawnLineBody);
        beesHoldingLineCount += 1;
      }
    }
    this.bodiesThatTouchedDrawnLine.clear();

    let isCarriedHigh = false;
    for (const bee of this.bees) {
      if (!bee.lineGrip) continue;
      // Otherwise the level is won on calm while the line is on its way up.
      this.lastDisturbedAtStep = this.completedSteps;
      const { y } = bee.body.getPosition();
      if (y <= bee.lineGrip.highestY - SMALLEST_LINE_RISE_METERS) {
        bee.lineGrip.highestY = y;
        bee.lineGrip.lastRoseAtStep = this.completedSteps;
      }
      if (bee.lineGrip.grabbedAtY - y >= LINE_THROW_RISE_METERS || y <= LINE_THROW_TOP_OF_WORLD_METERS) {
        isCarriedHigh = true;
      } else if (this.completedSteps - bee.lineGrip.lastRoseAtStep >= stepsInSeconds(LINE_LIFT_GIVE_UP_SECONDS)) {
        this.letGoOfDrawnLine(bee, bee.lineGrip);
      }
    }
    if (isCarriedHigh) this.throwDrawnLineAside(drawnLineBody);
  }

  // The joint is at the middle of the bee, so the bee stays where it touched the line and its pull does not turn it.
  private grabDrawnLine(bee: Bee, drawnLineBody: Body): void {
    // Without collideConnected the engine drops the contact between the two, does not make it again when the joint is
    // destroyed, and a bee that lets go flies straight through the line.
    const joint = this.world.createJoint(
      new RevoluteJoint({ collideConnected: true }, drawnLineBody, bee.body, bee.body.getPosition()),
    );
    if (!joint) return;
    const { y } = bee.body.getPosition();
    bee.mayGrabDrawnLine = false;
    bee.lineGrip = { joint, grabbedAtY: y, highestY: y, lastRoseAtStep: this.completedSteps };
  }

  private letGoOfDrawnLine(bee: Bee, lineGrip: LineGrip): void {
    this.world.destroyJoint(lineGrip.joint);
    bee.lineGrip = null;
  }

  private throwDrawnLineAside(drawnLineBody: Body): void {
    const petsX = this.pets.reduce((sumX, pet) => sumX + pet.body.getPosition().x, 0) / this.pets.length;
    const lineDistanceFromPetsX = drawnLineBody.getWorldCenter().x - petsX;
    const isLineOverPets = Math.abs(lineDistanceFromPetsX) < LINE_OVER_PETS_METERS;
    const isThrownLeft = isLineOverPets ? this.nextRandom() < 0.5 : lineDistanceFromPetsX < 0;
    const throwDirection = isThrownLeft ? -1 : 1;
    const throwVelocity = new Vec2(
      throwDirection * LINE_THROW_METERS_PER_SECOND,
      drawnLineBody.getLinearVelocity().y,
    );
    drawnLineBody.setLinearVelocity(throwVelocity);
    drawnLineBody.setAngularVelocity(throwDirection * LINE_THROW_TURN_RADIANS_PER_SECOND);
    for (const bee of this.bees) {
      if (!bee.lineGrip) continue;
      this.letGoOfDrawnLine(bee, bee.lineGrip);
      // Until its next aim the bee flies along with the line: bees that stay behind stand in its way and stop it.
      bee.body.setLinearVelocity(throwVelocity);
    }
  }

  private aimDueBees(): void {
    for (const bee of this.bees) {
      if (bee.lineGrip) continue;
      const stepsSinceSpawn = this.completedSteps - bee.spawnedAtStep;
      const isDueForStraightAim = stepsSinceSpawn % STEPS_BETWEEN_BEE_AIMS === 0;
      const isDueForRouteAim = bee.isOnRoute && stepsSinceSpawn % STEPS_BETWEEN_BEE_ROUTE_AIMS === 0;
      if (!isDueForStraightAim && !isDueForRouteAim) continue;
      const beePosition = bee.body.getPosition();
      const petPosition = bee.targetPet.body.getPosition();
      const routePoint = this.beeRouteCellsBlockedByTerrain
        ? this.routePointAroundDrawnLine(beePosition, bee.targetPet, this.beeRouteCellsBlockedByTerrain)
        : null;
      bee.isOnRoute = routePoint !== null;
      if (routePoint) {
        // One draw of the random stream where a straight aim takes two: only levels with beesFlyThroughOpenings get
        // here, and the proofs of the others rest on their stream staying as it is.
        const routeAimAngle =
          Math.atan2(routePoint.y - beePosition.y, routePoint.x - beePosition.x) +
          (this.nextRandom() * 2 - 1) * BEE_ROUTE_AIM_JITTER_RADIANS;
        // Slower only when the point is nearer than one aim away, so the bee does not fly past it.
        const routeSpeed = Math.min(
          BEE_ROUTE_METERS_PER_SECOND,
          (distanceBetweenPoints(beePosition, routePoint) * STEPS_PER_SECOND) / STEPS_BETWEEN_BEE_ROUTE_AIMS,
        );
        bee.body.setLinearVelocity(new Vec2(Math.cos(routeAimAngle) * routeSpeed, Math.sin(routeAimAngle) * routeSpeed));
        continue;
      }
      // A bee whose route has just ended keeps its direction until its next straight aim.
      if (!isDueForStraightAim) continue;
      const aimAngle =
        Math.atan2(petPosition.y - beePosition.y, petPosition.x - beePosition.x) +
        (this.nextRandom() * 2 - 1) * BEE_AIM_JITTER_RADIANS;
      const speed =
        SLOWEST_BEE_METERS_PER_SECOND +
        this.nextRandom() * (FASTEST_BEE_METERS_PER_SECOND - SLOWEST_BEE_METERS_PER_SECOND);
      bee.body.setLinearVelocity(new Vec2(Math.cos(aimAngle) * speed, Math.sin(aimAngle) * speed));
    }
  }

  // The next point of the open way around the drawn line from beePosition to the pet. null when the bee aims straight
  // at the pet as on every other level: the line is not in its straight way, or no open way leads around the line.
  private routePointAroundDrawnLine(
    beePosition: WorldPoint,
    targetPet: Pet,
    cellsBlockedByTerrain: Uint8Array,
  ): WorldPoint | null {
    if (!this.drawnLineBody) return null;
    const petPosition = targetPet.body.getPosition();
    const drawnLinePoints = this.drawnLineWorldPoints();
    const isDrawnLineInStraightWay = isSegmentBlockedByPath(
      beePosition,
      petPosition,
      drawnLinePoints,
      DRAWN_LINE_THICKNESS_METERS / 2 + BEE_RADIUS_METERS,
    );
    if (!isDrawnLineInStraightWay) return null;
    let latestBeeRoute = this.latestBeeRouteByPet.get(targetPet);
    if (!latestBeeRoute || latestBeeRoute.computedAtStep !== this.completedSteps) {
      latestBeeRoute = {
        computedAtStep: this.completedSteps,
        beeRouteField: beeRouteFieldToPet(
          cellsBlockedByTerrain,
          drawnLinePoints,
          DRAWN_LINE_THICKNESS_METERS / 2,
          this.bees.filter((bee) => bee.lineGrip !== null).map((bee) => bee.body.getPosition()),
          BEE_RADIUS_METERS,
          petPosition,
          PET_RADIUS_METERS,
        ),
      };
      this.latestBeeRouteByPet.set(targetPet, latestBeeRoute);
    }
    return nextBeeRoutePoint(latestBeeRoute.beeRouteField, beePosition);
  }

  // A line that starts out overlapping a body is thrown away from it by the physics when the run begins.
  private isSegmentBlocked(segmentStart: WorldPoint, segmentEnd: WorldPoint): boolean {
    const halfThickness = DRAWN_LINE_THICKNESS_METERS / 2;
    return (
      this.circlesThatBlockDrawing.some(
        (circle) => distanceFromPointToSegment(circle, segmentStart, segmentEnd) < circle.radius + halfThickness,
      ) ||
      this.polygonsThatBlockDrawing.some(
        (polygon) => distanceFromSegmentToConvexPolygon(polygon, segmentStart, segmentEnd) < halfThickness,
      )
    );
  }
}

// mulberry32: Math.random has no seed, and a run must repeat exactly for the same seed.
export function createSeededRandom(randomSeed: number): () => number {
  let state = randomSeed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function stepsInSeconds(seconds: number): number {
  return Math.round(seconds * STEPS_PER_SECOND);
}

function isBelowWorld(body: Body): boolean {
  return body.getPosition().y > WORLD_HEIGHT_METERS + 1;
}

function isMoving(body: Body): boolean {
  return body.getLinearVelocity().length() >= CALM_SPEED_METERS_PER_SECOND;
}

function earlyWinCalmSeconds(levelDefinition: LevelDefinition): number {
  return Math.max(
    EARLY_WIN_CALM_SECONDS,
    ...levelDefinition.sawBlades.map((sawBlade) => sawBlade.periodSeconds),
    ...levelDefinition.lavaDrippers.map((lavaDripper) => lavaDripper.intervalSeconds + 1),
  );
}

function doesPetOverlapLavaPool(petPosition: WorldPoint, lavaPool: LavaPool): boolean {
  const horizontalGap = Math.max(0, Math.abs(petPosition.x - lavaPool.centerX) - lavaPool.width / 2);
  const verticalGap = Math.max(0, Math.abs(petPosition.y - lavaPool.centerY) - lavaPool.height / 2);
  return Math.hypot(horizontalGap, verticalGap) < PET_RADIUS_METERS;
}

function sawBladePositionAt(sawBlade: SawBlade, seconds: number): WorldPoint {
  const roundTripFraction = (seconds / sawBlade.periodSeconds) % 1;
  const fractionOfWayToFarEnd = 1 - Math.abs(1 - 2 * roundTripFraction);
  return {
    x: sawBlade.fromX + (sawBlade.toX - sawBlade.fromX) * fractionOfWayToFarEnd,
    y: sawBlade.fromY + (sawBlade.toY - sawBlade.fromY) * fractionOfWayToFarEnd,
  };
}

function applyBlastImpulse(body: Body, hitPoint: WorldPoint, blastCenter: WorldPoint): void {
  const distance = distanceBetweenPoints(blastCenter, hitPoint);
  // At distance 0 there is no outward direction.
  if (distance === 0 || distance >= BOMB_BLAST_RADIUS_METERS) return;
  const impulse = BOMB_BLAST_IMPULSE * (1 - distance / BOMB_BLAST_RADIUS_METERS);
  body.applyLinearImpulse(
    new Vec2(
      ((hitPoint.x - blastCenter.x) / distance) * impulse,
      ((hitPoint.y - blastCenter.y) / distance) * impulse,
    ),
    new Vec2(hitPoint.x, hitPoint.y),
    true,
  );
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
