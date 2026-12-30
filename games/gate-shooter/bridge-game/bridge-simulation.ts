import {
  BRIDGE_NEAR_Z,
  CONTAINER_SIZE,
  DIVIDER_NEAR_Z,
  HIDDEN_FAR_Z,
  LEFT_LANE,
  RIGHT_LANE,
  SQUAD_Z,
} from '../bridge-scene/bridge-layout';
import {
  EXPLOSION_CAPACITY,
  EXPLOSION_SECONDS,
  FALLEN_ZOMBIE_CAPACITY,
  FALLEN_ZOMBIE_SECONDS,
  PANEL_CAPACITY,
  SQUAD_CAPACITY,
  TRACER_CAPACITY,
  ZOMBIE_CAPACITY,
  type BossView,
  type BridgeWorldView,
  type ContainerView,
} from '../bridge-scene/bridge-world-view';
import { createSeededRandom } from '../seeded-random';
import {
  BRUTE_SPEED,
  CONTAINER_SINK_FRONT_Z,
  CONTAINER_SPEED,
  CONTAINER_X,
  createBridgeStagePlan,
  PANEL_SPEED,
  ZOMBIE_COLUMN_COUNT,
  zombieColumnAt,
  zombieColumnX,
  type BridgeStagePlan,
} from './bridge-stage-plan';
import { createEmptyBridgeWorldView } from './empty-bridge-world-view';
import { formationHalfWidth, formationOffsetX, formationZ, isFightingLane, placeFormation } from './squad-formation';

export type BridgePhase = 'waiting' | 'running' | 'won' | 'lost';
export type LossCause = 'horde' | 'boss';

const STEP_SECONDS = 1 / 60;

const START_SOLDIERS = 8;
const START_X = (LEFT_LANE.minX + LEFT_LANE.maxX) / 2;
const SQUAD_FOLLOW_PER_SECOND = 14;
const SOLDIER_FOLLOW_PER_SECOND = 18;
export const SHOT_INTERVAL_SECONDS = 0.36;
const MINIGUN_FIRE_RATE_FACTOR = 2;

const TRACER_SPEED = 42;
export const BULLET_RANGE = 40;
/** Where the muzzle is, from the feet of the soldier. */
const MUZZLE_OFFSET = { x: 0.3, z: -1.7 };

export const ZOMBIE_HITS_TO_FALL = 4;
/** Past the end of the divider the zombies run. */
export const ZOMBIE_RUN_SPEED = 5;
const ZOMBIE_QUEUE_SPACING = 0.62;
const ZOMBIE_STRIDE_PER_UNIT = 0.6;
const ZOMBIE_HALF_WIDTH = 0.4;
const ZOMBIE_REACH_Z = SQUAD_Z - 0.9;

const BRUTE_HALF_WIDTH = 1.35;
const BRUTE_REACH_Z = SQUAD_Z - 1.6;
const BRUTE_TURN_SPEED = 3;
const BRUTE_FALL_SECONDS = 1.3;

const CONTAINER_BROKEN_SECONDS = 2;
const CONTAINER_SINK_SECONDS = 2.5;

/** A panel is taken while it goes through the squad, so changing lanes a moment late still takes it. */
const PANEL_TAKE_Z = { from: SQUAD_Z - 1.8, to: SQUAD_Z + 0.6 };

const HELICOPTER_SHOT_INTERVAL_SECONDS = 0.5;
const HELICOPTER_BLAST_RADIUS = 1.5;
const HELICOPTER_BRUTE_DAMAGE = 14;
const HELICOPTER_HOVER_Z = SQUAD_Z - 9;
const HELICOPTER_FOLLOW_PER_SECOND = 1.6;
/** Every third shot goes to the brute, so that it feels the helicopter while the horde is still coming. */
const HELICOPTER_BRUTE_SHOT_EVERY = 3;

export class BridgeSimulation {
  readonly view: BridgeWorldView = createEmptyBridgeWorldView();

  private readonly plan: BridgeStagePlan;
  private readonly random: () => number;
  private currentPhase: BridgePhase = 'waiting';
  private currentLossCause: LossCause | null = null;
  private unspentSeconds = 0;
  private runningSeconds = 0;

  private targetX = START_X;
  private squadX = START_X;
  private readonly shotIntervalFactors = new Float32Array(SQUAD_CAPACITY).fill(1);
  private hasMinigun = false;

  /** The zombies live in slots of these arrays; the view gets a packed copy in every step. */
  private readonly zombieX = new Float32Array(ZOMBIE_CAPACITY);
  private readonly zombieZ = new Float32Array(ZOMBIE_CAPACITY);
  private readonly zombieStride = new Float32Array(ZOMBIE_CAPACITY);
  private readonly zombieVariety = new Float32Array(ZOMBIE_CAPACITY);
  private readonly zombieHits = new Uint8Array(ZOMBIE_CAPACITY);
  private readonly freeZombieSlots = Array.from({ length: ZOMBIE_CAPACITY }, (_, index) => index);
  /** Zombie slots of each column of the left lane, from the nearest to the farthest. */
  private readonly zombieColumns: number[][] = Array.from({ length: ZOMBIE_COLUMN_COUNT }, () => []);
  /** Zombie slots of those that passed the divider and run at the squad. */
  private readonly runningZombies: number[] = [];
  private nextPlannedZombie = 0;
  private nextPlannedPanel = 0;
  private nextPlannedBrute = 0;
  private nextPlannedContainer = 0;

  /** 1 for a bullet that was fired from the right lane: it is only seen. */
  private readonly isTracerHarmless = new Uint8Array(TRACER_CAPACITY);
  private readonly tracerEndZ = new Float32Array(TRACER_CAPACITY);
  private nextTracerSlot = 0;
  private nextPanelSlot = 0;
  private nextExplosionSlot = 0;
  private nextFallenSlot = 0;
  private helicopterShotCount = 0;

  constructor(stageNumber: number, seed: number) {
    this.plan = createBridgeStagePlan(stageNumber, seed);
    this.random = createSeededRandom(seed * 92821 + 1);
    const { squad } = this.view;
    squad.count = START_SOLDIERS;
    for (let soldier = 0; soldier < START_SOLDIERS; soldier++) {
      squad.x[soldier] = this.squadX + formationOffsetX(soldier);
      squad.z[soldier] = formationZ(soldier);
      // Never right after a shot: the stage stands still until the first touch, and a muzzle flash would stand with it.
      squad.secondsSinceShot[soldier] = 0.1 + this.random() * (SHOT_INTERVAL_SECONDS - 0.1);
    }
    this.enterFromFarEnd();
    // One step of walking before the first picture: it puts whoever the plan placed inside a container behind it.
    this.advanceBrutes();
    this.advanceZombieColumns();
    this.packZombiesIntoView();
  }

  get phase(): BridgePhase {
    return this.currentPhase;
  }

  get lossCause(): LossCause | null {
    return this.currentLossCause;
  }

  get squadCount(): number {
    return this.view.squad.count;
  }

  get squadTargetX(): number {
    return this.targetX;
  }

  start(): void {
    if (this.currentPhase === 'waiting') this.currentPhase = 'running';
  }

  moveSquad(targetX: number): void {
    // Only as far as a squad of this size can stand: a target beyond it would leave the next drag back doing nothing.
    const { count } = this.view.squad;
    const leftmostX = placeFormation(LEFT_LANE.minX, count).centerX;
    const rightmostX = placeFormation(RIGHT_LANE.maxX, count).centerX;
    this.targetX = Math.min(rightmostX, Math.max(leftmostX, targetX));
  }

  step(seconds: number): void {
    this.unspentSeconds += seconds;
    // Half a step of tolerance: sums of sixtieths would otherwise lose or gain a step by rounding.
    while (this.unspentSeconds > STEP_SECONDS / 2) {
      this.unspentSeconds -= STEP_SECONDS;
      this.advanceOneStep();
    }
  }

  private advanceOneStep(): void {
    if (this.currentPhase === 'waiting') return;
    this.runningSeconds += STEP_SECONDS;
    this.advanceEffects();
    this.enterFromFarEnd();
    this.advanceContainers();
    this.advanceSquad();
    this.advanceBrutes();
    this.advanceZombieColumns();
    this.advanceRunningZombies();
    this.advanceTracers();
    this.advanceHelicopter();
    this.advancePanels();
    if (this.currentPhase === 'won') this.dropZombiesAfterVictory();
    this.packZombiesIntoView();
  }

  /** The planned thing is on the visible road from now on. In the first call this is all that starts near. */
  private hasEntered(startZ: number, speed: number): boolean {
    return startZ + speed * this.runningSeconds > HIDDEN_FAR_Z;
  }

  private enterFromFarEnd(): void {
    const { plan, view } = this;
    for (;;) {
      const planned = plan.zombies[this.nextPlannedZombie];
      if (planned === undefined || !this.hasEntered(planned.startZ, plan.zombieWalkSpeed)) break;
      const slot = this.freeZombieSlots.pop();
      if (slot === undefined) break;
      this.nextPlannedZombie += 1;
      this.zombieX[slot] = zombieColumnX(planned.column);
      this.zombieZ[slot] = Math.max(HIDDEN_FAR_Z, planned.startZ);
      this.zombieStride[slot] = this.random();
      this.zombieVariety[slot] = this.random();
      this.zombieHits[slot] = 0;
      this.zombieColumns[planned.column]!.push(slot);
    }
    for (;;) {
      const startZ = plan.panelStartZs[this.nextPlannedPanel];
      if (startZ === undefined || !this.hasEntered(startZ, PANEL_SPEED)) break;
      this.nextPlannedPanel += 1;
      view.panels.z[this.nextPanelSlot] = Math.max(HIDDEN_FAR_Z, startZ);
      view.panels.visible[this.nextPanelSlot] = 1;
      this.nextPanelSlot = (this.nextPanelSlot + 1) % PANEL_CAPACITY;
    }
    for (;;) {
      const planned = plan.brutes[this.nextPlannedBrute];
      if (planned === undefined || !this.hasEntered(planned.startZ, BRUTE_SPEED)) break;
      const boss = view.bosses[this.nextPlannedBrute]!;
      this.nextPlannedBrute += 1;
      boss.isPresent = true;
      boss.x = planned.x;
      boss.z = Math.max(HIDDEN_FAR_Z, planned.startZ);
      boss.health = planned.health;
      boss.maxHealth = planned.health;
    }
    for (;;) {
      const planned = plan.containers[this.nextPlannedContainer];
      if (planned === undefined || !this.hasEntered(planned.startFrontZ, CONTAINER_SPEED)) break;
      const container = view.containers[this.nextPlannedContainer]!;
      this.nextPlannedContainer += 1;
      container.isPresent = true;
      container.x = CONTAINER_X;
      container.frontZ = Math.max(HIDDEN_FAR_Z, planned.startFrontZ);
      container.remainingHits = planned.hits;
      container.cargo = planned.cargo;
    }
  }

  private advanceEffects(): void {
    const { explosions, fallenZombies } = this.view;
    for (let slot = 0; slot < EXPLOSION_CAPACITY; slot++) {
      if (explosions.ageSeconds[slot]! <= EXPLOSION_SECONDS) explosions.ageSeconds[slot]! += STEP_SECONDS;
    }
    for (let slot = 0; slot < FALLEN_ZOMBIE_CAPACITY; slot++) {
      if (fallenZombies.ageSeconds[slot]! <= FALLEN_ZOMBIE_SECONDS) fallenZombies.ageSeconds[slot]! += STEP_SECONDS;
    }
  }

  private explode(x: number, y: number, z: number, radius: number): void {
    const { explosions } = this.view;
    const slot = this.nextExplosionSlot;
    this.nextExplosionSlot = (slot + 1) % EXPLOSION_CAPACITY;
    explosions.x[slot] = x;
    explosions.y[slot] = y;
    explosions.z[slot] = z;
    explosions.radius[slot] = radius;
    explosions.ageSeconds[slot] = 0;
    explosions.variety[slot] = this.random();
  }

  private advanceSquad(): void {
    const { squad } = this.view;
    const previousX = this.squadX;
    if (this.currentPhase !== 'lost') {
      this.squadX += (this.targetX - this.squadX) * (1 - Math.exp(-SQUAD_FOLLOW_PER_SECOND * STEP_SECONDS));
    }
    squad.speedX = (this.squadX - previousX) / STEP_SECONDS;
    squad.secondsSinceGrowth += STEP_SECONDS;

    const isFighting = isFightingLane(this.squadX);
    const { centerX, squeeze } = placeFormation(this.squadX, squad.count);
    const soldierFollow = 1 - Math.exp(-SOLDIER_FOLLOW_PER_SECOND * STEP_SECONDS);
    const shotInterval = SHOT_INTERVAL_SECONDS / (this.hasMinigun ? MINIGUN_FIRE_RATE_FACTOR : 1);
    for (let soldier = 0; soldier < squad.count; soldier++) {
      squad.x[soldier]! += (centerX + formationOffsetX(soldier) * squeeze - squad.x[soldier]!) * soldierFollow;
      squad.z[soldier]! += (formationZ(soldier) - squad.z[soldier]!) * soldierFollow;
      squad.secondsSinceShot[soldier]! += STEP_SECONDS;
      if (squad.secondsSinceShot[soldier]! < shotInterval * this.shotIntervalFactors[soldier]!) continue;
      squad.secondsSinceShot[soldier] = 0;
      // Another interval after each shot, so that the soldiers never fall into one common beat.
      this.shotIntervalFactors[soldier] = 0.7 + this.random() * 0.6;
      this.fireTracer(squad.x[soldier]! + MUZZLE_OFFSET.x, squad.z[soldier]! + MUZZLE_OFFSET.z, !isFighting);
    }
  }

  private fireTracer(x: number, z: number, isHarmless: boolean): void {
    const { tracers } = this.view;
    const slot = this.nextTracerSlot;
    this.nextTracerSlot = (slot + 1) % TRACER_CAPACITY;
    tracers.active[slot] = 1;
    tracers.x[slot] = x;
    tracers.z[slot] = z;
    this.tracerEndZ[slot] = z - BULLET_RANGE;
    this.isTracerHarmless[slot] = isHarmless ? 1 : 0;
  }

  private advanceTracers(): void {
    const { tracers } = this.view;
    for (let slot = 0; slot < TRACER_CAPACITY; slot++) {
      if (tracers.active[slot] === 0) continue;
      tracers.z[slot]! -= TRACER_SPEED * STEP_SECONDS;
      const isSpent = tracers.z[slot]! < this.tracerEndZ[slot]!;
      if (isSpent || (this.isTracerHarmless[slot] === 0 && this.hitFirstInPath(tracers.x[slot]!, tracers.z[slot]!))) {
        tracers.active[slot] = 0;
      }
    }
  }

  /** Whether the bullet that has come as far as z hit something on its way. */
  private hitFirstInPath(x: number, z: number): boolean {
    if (z > DIVIDER_NEAR_Z - 1) {
      for (const zombie of this.runningZombies) {
        const zombieZ = this.zombieZ[zombie]!;
        if (z > zombieZ + 0.2 || z < zombieZ - 0.8) continue;
        if (Math.abs(x - this.zombieX[zombie]!) > ZOMBIE_HALF_WIDTH) continue;
        this.hitZombie(zombie, 1);
        return true;
      }
    }

    const boss = this.bossInPath(x, z);
    const container = this.containerInPath(x, z);
    const zombie = x > LEFT_LANE.maxX ? undefined : this.zombieColumns[zombieColumnAt(x)]![0];
    const bossZ = boss?.z ?? -Infinity;
    const containerZ = container?.frontZ ?? -Infinity;
    if (zombie !== undefined && z < this.zombieZ[zombie]! + 0.2 && this.zombieZ[zombie]! > Math.max(bossZ, containerZ)) {
      if (this.random() < 0.15) this.explode(x, 0.8, this.zombieZ[zombie]! + 0.5, 0.5 + this.random() * 0.5);
      this.hitZombie(zombie, 1);
      return true;
    }
    if (boss !== undefined && bossZ > containerZ) {
      if (this.random() < 0.1) this.explode(x, 1.4 + this.random() * 2, boss.z + 1.2, 0.35 + this.random() * 0.35);
      this.hitBoss(boss, 1);
      return true;
    }
    if (container !== undefined) {
      container.remainingHits -= 1;
      container.secondsSinceHit = 0;
      if (this.random() < 0.2) {
        this.explode(x, 0.7 + this.random() * 1.4, container.frontZ + 0.3, 0.3 + this.random() * 0.3);
      }
      if (container.remainingHits === 0) {
        container.brokenSeconds = 0;
        this.explode(container.x, 1.6, container.frontZ + 0.6, 2.4);
        if (container.cargo === 'minigun') this.hasMinigun = true;
        else this.launchHelicopter(container.x, container.frontZ);
      }
      return true;
    }
    return false;
  }

  private bossInPath(x: number, z: number): BossView | undefined {
    for (const boss of this.view.bosses) {
      if (!boss.isPresent || boss.fallSeconds !== null || Math.abs(x - boss.x) > BRUTE_HALF_WIDTH) continue;
      if (z < boss.z + 0.6 && z > boss.z - 1) return boss;
    }
    return undefined;
  }

  private containerInPath(x: number, z: number): ContainerView | undefined {
    for (const container of this.view.containers) {
      if (!container.isPresent || container.brokenSeconds !== null || container.sinkSeconds !== null) continue;
      if (z < container.frontZ && Math.abs(x - container.x) < CONTAINER_SIZE.width / 2) return container;
    }
    return undefined;
  }

  private hitBoss(boss: BossView, damage: number): void {
    boss.health = Math.max(0, boss.health - damage);
    boss.secondsSinceHit = 0;
    if (boss.health > 0) return;
    boss.fallSeconds = 0;
    this.explode(boss.x, 1.5, boss.z + 0.5, 2.4);
    const areAllBrutesDead =
      this.nextPlannedBrute === this.plan.brutes.length &&
      this.view.bosses.every((other) => !other.isPresent || other.health === 0);
    if (areAllBrutesDead && this.currentPhase === 'running') this.currentPhase = 'won';
  }

  private hitZombie(zombie: number, damage: number): void {
    this.zombieHits[zombie]! += damage;
    if (this.zombieHits[zombie]! >= ZOMBIE_HITS_TO_FALL) this.dropZombie(zombie);
  }

  private dropZombie(zombie: number): void {
    const { fallenZombies } = this.view;
    const slot = this.nextFallenSlot;
    this.nextFallenSlot = (slot + 1) % FALLEN_ZOMBIE_CAPACITY;
    fallenZombies.x[slot] = this.zombieX[zombie]!;
    fallenZombies.z[slot] = this.zombieZ[zombie]!;
    fallenZombies.ageSeconds[slot] = 0;
    fallenZombies.variety[slot] = this.zombieVariety[zombie]!;
    this.removeZombie(zombie);
  }

  private removeZombie(zombie: number): void {
    const runningIndex = this.runningZombies.indexOf(zombie);
    if (runningIndex >= 0) {
      this.runningZombies.splice(runningIndex, 1);
    } else {
      for (const column of this.zombieColumns) {
        const place = column.indexOf(zombie);
        if (place < 0) continue;
        column.splice(place, 1);
        break;
      }
    }
    this.freeZombieSlots.push(zombie);
  }

  private advanceContainers(): void {
    for (const container of this.view.containers) {
      if (!container.isPresent) continue;
      container.secondsSinceHit += STEP_SECONDS;
      if (container.brokenSeconds !== null) {
        container.brokenSeconds += STEP_SECONDS;
        if (container.brokenSeconds > CONTAINER_BROKEN_SECONDS) container.isPresent = false;
      } else if (container.sinkSeconds !== null) {
        container.sinkSeconds += STEP_SECONDS;
        if (container.sinkSeconds > CONTAINER_SINK_SECONDS) container.isPresent = false;
      } else {
        container.frontZ += CONTAINER_SPEED * STEP_SECONDS;
        if (container.frontZ >= CONTAINER_SINK_FRONT_Z) container.sinkSeconds = 0;
      }
    }
  }

  /** How far something of this half width may come at x: no farther than the back of a whole container before it. */
  private farthestAllowedZ(x: number, z: number, halfWidth: number): number {
    let allowedZ = Infinity;
    for (const container of this.view.containers) {
      if (!container.isPresent || container.brokenSeconds !== null || container.sinkSeconds !== null) continue;
      const isBehind = z < container.frontZ && Math.abs(x - container.x) < CONTAINER_SIZE.width / 2 + halfWidth;
      if (isBehind) allowedZ = Math.min(allowedZ, container.frontZ - CONTAINER_SIZE.length - halfWidth);
    }
    return allowedZ;
  }

  private advanceBrutes(): void {
    for (const boss of this.view.bosses) {
      if (!boss.isPresent) continue;
      boss.secondsSinceHit += STEP_SECONDS;
      if (boss.fallSeconds !== null) {
        boss.fallSeconds += STEP_SECONDS;
        if (boss.fallSeconds > BRUTE_FALL_SECONDS) boss.isPresent = false;
        continue;
      }
      boss.walkSeconds += STEP_SECONDS;
      boss.z = Math.min(
        boss.z + BRUTE_SPEED * STEP_SECONDS,
        this.farthestAllowedZ(boss.x, boss.z, BRUTE_HALF_WIDTH),
      );
      if (boss.z > BRIDGE_NEAR_Z) boss.isPresent = false;
      if (boss.z < DIVIDER_NEAR_Z || this.currentPhase !== 'running') continue;
      const distanceX = this.squadX - boss.x;
      boss.x += Math.sign(distanceX) * Math.min(Math.abs(distanceX), BRUTE_TURN_SPEED * STEP_SECONDS);
      if (boss.z >= BRUTE_REACH_Z) {
        this.lose('boss');
        while (this.view.squad.count > 0) this.killSoldier(this.view.squad.count - 1);
      }
    }
  }

  private lose(cause: LossCause): void {
    this.currentPhase = 'lost';
    this.currentLossCause = cause;
  }

  private killSoldier(soldier: number): void {
    const { squad } = this.view;
    this.explode(squad.x[soldier]!, 0.9, squad.z[soldier]!, 0.9);
    // The last one takes the place of the dead one and walks to it, so the squad closes the gap.
    const last = squad.count - 1;
    squad.x[soldier] = squad.x[last]!;
    squad.z[soldier] = squad.z[last]!;
    squad.secondsSinceShot[soldier] = squad.secondsSinceShot[last]!;
    squad.count = last;
  }

  private advanceZombieColumns(): void {
    const walkDistance = this.plan.zombieWalkSpeed * STEP_SECONDS;
    const isBruteOnRoad = this.view.bosses.some((boss) => boss.isPresent);
    for (let columnIndex = 0; columnIndex < ZOMBIE_COLUMN_COUNT; columnIndex++) {
      const column = this.zombieColumns[columnIndex]!;
      const columnX = zombieColumnX(columnIndex);
      const canBeHeldBack = Math.abs(columnX - CONTAINER_X) < CONTAINER_SIZE.width / 2 + ZOMBIE_HALF_WIDTH;
      let limitZ = Infinity;
      for (const zombie of column) {
        const z = this.zombieZ[zombie]!;
        const allowedZ = canBeHeldBack
          ? Math.min(limitZ, this.farthestAllowedZ(columnX, z, ZOMBIE_HALF_WIDTH))
          : limitZ;
        // Whoever starts or enters inside a container is put behind it here, before anyone has seen him.
        const nextZ = Math.min(z + walkDistance, allowedZ);
        this.zombieZ[zombie] = nextZ;
        const walkingX = columnX + (this.zombieVariety[zombie]! - 0.5) * 0.34;
        this.zombieX[zombie] = isBruteOnRoad ? this.asideFromBrutes(walkingX, nextZ) : walkingX;
        this.advanceStride(zombie, Math.max(walkDistance * 0.4, nextZ - z));
        limitZ = nextZ - ZOMBIE_QUEUE_SPACING;
      }
      while (column.length > 0 && this.zombieZ[column[0]!]! > DIVIDER_NEAR_Z) this.runningZombies.push(column.shift()!);
    }
  }

  private advanceStride(zombie: number, distance: number): void {
    const stride = this.zombieStride[zombie]! + distance * ZOMBIE_STRIDE_PER_UNIT;
    // Not the remainder operator: for hundreds of zombies it alone took a third of the time of a step.
    this.zombieStride[zombie] = stride >= 1 ? stride - 1 : stride;
  }

  private asideFromBrutes(x: number, z: number): number {
    for (const boss of this.view.bosses) {
      if (!boss.isPresent || boss.fallSeconds !== null) continue;
      const distanceZ = Math.abs(z - boss.z - 0.2);
      if (distanceZ > 1.5) continue;
      const clearance = 1.6 * Math.sqrt(1 - (distanceZ / 1.5) ** 2);
      const distanceX = x - boss.x;
      if (Math.abs(distanceX) < clearance) {
        return boss.x + Math.sign(distanceX) * (clearance * 0.75 + Math.abs(distanceX) * 0.25);
      }
    }
    return x;
  }

  private advanceRunningZombies(): void {
    const { squad } = this.view;
    const { centerX } = placeFormation(this.squadX, squad.count);
    const spread = formationHalfWidth(squad.count);
    const runDistance = ZOMBIE_RUN_SPEED * STEP_SECONDS;
    for (let index = this.runningZombies.length - 1; index >= 0; index--) {
      const zombie = this.runningZombies[index]!;
      this.advanceStride(zombie, runDistance);
      const z = this.zombieZ[zombie]!;
      if (this.currentPhase === 'lost') {
        this.zombieZ[zombie] = z + runDistance;
        if (z > BRIDGE_NEAR_Z) this.removeZombie(zombie);
        continue;
      }
      const distanceX = centerX + (this.zombieVariety[zombie]! - 0.5) * 2 * Math.min(1, spread) - this.zombieX[zombie]!;
      const distanceZ = SQUAD_Z - z;
      const distance = Math.max(0.01, Math.hypot(distanceX, distanceZ));
      this.zombieX[zombie]! += (distanceX / distance) * runDistance;
      this.zombieZ[zombie]! += (distanceZ / distance) * runDistance;
      if (this.zombieZ[zombie]! < ZOMBIE_REACH_Z || this.currentPhase !== 'running') continue;
      this.killSoldier(this.nearestSoldier(this.zombieX[zombie]!, this.zombieZ[zombie]!));
      this.removeZombie(zombie);
      if (squad.count === 0) this.lose('horde');
    }
  }

  private nearestSoldier(x: number, z: number): number {
    const { squad } = this.view;
    let nearest = 0;
    let nearestDistance = Infinity;
    for (let soldier = 0; soldier < squad.count; soldier++) {
      const distance = Math.hypot(squad.x[soldier]! - x, squad.z[soldier]! - z);
      if (distance >= nearestDistance) continue;
      nearest = soldier;
      nearestDistance = distance;
    }
    return nearest;
  }

  private advancePanels(): void {
    const { panels, squad } = this.view;
    const isGrowing = this.currentPhase === 'running' && !isFightingLane(this.squadX);
    for (let slot = 0; slot < PANEL_CAPACITY; slot++) {
      if (panels.visible[slot] === 0) continue;
      panels.z[slot]! += PANEL_SPEED * STEP_SECONDS;
      const z = panels.z[slot]!;
      if (z > BRIDGE_NEAR_Z) panels.visible[slot] = 0;
      if (!isGrowing || z < PANEL_TAKE_Z.from || z > PANEL_TAKE_Z.to) continue;
      panels.visible[slot] = 0;
      if (squad.count === SQUAD_CAPACITY) continue;
      const soldier = squad.count;
      squad.count += 1;
      squad.x[soldier] = (RIGHT_LANE.minX + RIGHT_LANE.maxX) / 2;
      squad.z[soldier] = z;
      squad.secondsSinceShot[soldier] = 0;
      squad.secondsSinceGrowth = 0;
    }
  }

  private launchHelicopter(x: number, z: number): void {
    const { helicopter } = this.view;
    helicopter.isActive = true;
    helicopter.x = x;
    helicopter.z = z;
    helicopter.targetX = x;
    helicopter.targetZ = z;
    helicopter.secondsSinceShot = 0;
  }

  private advanceHelicopter(): void {
    const { helicopter } = this.view;
    if (!helicopter.isActive) return;
    helicopter.secondsSinceShot += STEP_SECONDS;
    const follow = 1 - Math.exp(-HELICOPTER_FOLLOW_PER_SECOND * STEP_SECONDS);
    helicopter.x += (helicopter.targetX * 0.6 - helicopter.x) * follow;
    helicopter.z += (HELICOPTER_HOVER_Z - helicopter.z) * follow;
    if (helicopter.secondsSinceShot < HELICOPTER_SHOT_INTERVAL_SECONDS || this.currentPhase !== 'running') return;

    const boss = this.nearestBossInRange();
    const zombie = this.nearestZombieInRange();
    const isBruteShot =
      boss !== undefined && (zombie === undefined || this.helicopterShotCount % HELICOPTER_BRUTE_SHOT_EVERY === 0);
    if (isBruteShot) {
      helicopter.targetX = boss.x;
      helicopter.targetZ = boss.z;
      this.explode(boss.x, 2.2, boss.z + 1, 1.1);
      this.hitBoss(boss, HELICOPTER_BRUTE_DAMAGE);
    } else if (zombie !== undefined) {
      helicopter.targetX = this.zombieX[zombie]!;
      helicopter.targetZ = this.zombieZ[zombie]!;
      this.explode(helicopter.targetX, 0.8, helicopter.targetZ, 1.6);
      this.blastZombies(helicopter.targetX, helicopter.targetZ);
    } else {
      return;
    }
    helicopter.secondsSinceShot = 0;
    this.helicopterShotCount += 1;
  }

  private nearestBossInRange(): BossView | undefined {
    let nearest: BossView | undefined;
    for (const boss of this.view.bosses) {
      if (!boss.isPresent || boss.fallSeconds !== null || boss.z < SQUAD_Z - BULLET_RANGE) continue;
      if (nearest === undefined || boss.z > nearest.z) nearest = boss;
    }
    return nearest;
  }

  private nearestZombieInRange(): number | undefined {
    let nearest: number | undefined;
    let nearestZ = SQUAD_Z - BULLET_RANGE;
    const consider = (zombie: number | undefined): void => {
      if (zombie === undefined || this.zombieZ[zombie]! <= nearestZ) return;
      nearest = zombie;
      nearestZ = this.zombieZ[zombie]!;
    };
    this.runningZombies.forEach(consider);
    for (const column of this.zombieColumns) consider(column[0]);
    return nearest;
  }

  private blastZombies(x: number, z: number): void {
    const isInBlast = (zombie: number): boolean =>
      Math.hypot(this.zombieX[zombie]! - x, this.zombieZ[zombie]! - z) < HELICOPTER_BLAST_RADIUS;
    for (const zombies of [this.runningZombies, ...this.zombieColumns]) {
      for (const zombie of zombies.filter(isInBlast)) this.dropZombie(zombie);
    }
  }

  /** Once the last brute is dead the horde falls one by one, so that the ring of fallen zombies can show each of them. */
  private dropZombiesAfterVictory(): void {
    const zombie = this.nearestZombieInRange();
    if (zombie !== undefined) this.dropZombie(zombie);
  }

  private packZombiesIntoView(): void {
    const { zombies } = this.view;
    let count = 0;
    const pack = (zombie: number): void => {
      zombies.x[count] = this.zombieX[zombie]!;
      zombies.z[count] = this.zombieZ[zombie]!;
      zombies.stride[count] = this.zombieStride[zombie]!;
      zombies.variety[count] = this.zombieVariety[zombie]!;
      count += 1;
    };
    for (const zombie of this.runningZombies) pack(zombie);
    for (const column of this.zombieColumns) for (const zombie of column) pack(zombie);
    zombies.count = count;
  }
}
