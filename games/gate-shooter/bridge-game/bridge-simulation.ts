import { SEEN_FAR_Z } from '../bridge-scene/bridge-camera';
import {
  BARRIER_Z,
  BRIDGE_NEAR_Z,
  CONTAINER_SIZE,
  DIVIDER_NEAR_Z,
  HIDDEN_FAR_Z,
  LEFT_LANE,
  LEFTMOST_SOLDIER_X,
  RIGHTMOST_SOLDIER_X,
  SOLDIER_Z,
} from '../bridge-scene/bridge-layout';
import {
  DUST_BURST,
  EXPLOSION_CAPACITY,
  EXPLOSION_SECONDS,
  FALLEN_ARMOUR_CAPACITY,
  FALLEN_ARMOUR_SECONDS,
  FALLEN_ZOMBIE_CAPACITY,
  FALLEN_ZOMBIE_SECONDS,
  FIRE_BURST,
  NOT_REARED,
  RUNNER_REAR_SECONDS,
  RUNNER_SPEED,
  RUNNER_ZOMBIE,
  SPARK_BURST,
  TRACER_CAPACITY,
  ZOMBIE_CAPACITY,
  type BossView,
  type BridgeWorldView,
  type BurstLook,
  type ContainerView,
} from '../bridge-scene/bridge-world-view';
import { createSeededRandom } from '../seeded-random';
import { removeAllMarks, removeMarksOf } from './attack-mark-rules';
import { advanceBarrier, raiseBarrier, takeHitOnBarrier } from './barrier-rules';
import {
  advanceBombWave,
  bombDamageTo,
  endBombWave,
  hasWavePassed,
  startBombWave,
  takeBossesPassedByWave,
  type BossesHurtByWave,
} from './bomb-rules';
import { BOSS_HALF_WIDTH, isBossAlive, type BossSurroundings } from './boss-movement';
import { advanceBosses, createBossProgresses } from './boss-rules';
import {
  BOSS_WALK_SPEED,
  CONTAINER_SINK_FRONT_Z,
  CONTAINER_SPEED,
  CONTAINER_X,
  createBridgeStagePlan,
  PANEL_SPEED,
  ZOMBIE_COLUMN_COUNT,
  ZOMBIE_HALF_WIDTH,
  zombieColumnAt,
  zombieColumnX,
  type BridgeStagePlan,
} from './bridge-stage-plan';
import { farthestZBehindContainers, isContainerWhole } from './container-obstacles';
import { blendShareOf, createPreviousPlaces, type PreviousPlaces } from './drawn-world-view';
import { createEmptyBridgeWorldView } from './empty-bridge-world-view';
import { endFreeze, spendStepOfFreeze, startFreeze } from './freeze-rules';
import { STEP_SECONDS } from './game-step';
import { advancePanels, createPanelSlots, enterPanelRow, hitShootablePanel } from './panel-rules';
import { placeAfterRunning, placeWhileRearing, RUNNER_REAR_Z } from './runner-rules';
import { asideFromBosses, zombieArmourOf, zombieHealthOf } from './zombie-rules';

export type BridgePhase = 'waiting' | 'running' | 'won' | 'lost';
/** What took his last power: a zombie, a boss of any kind that came to him, a thrown rock, or a boss that charged. */
export type LossCause = 'horde' | 'boss' | 'rock' | 'charge';

export const START_SOLDIER_POWER = 3;
const START_X = (LEFT_LANE.minX + LEFT_LANE.maxX) / 2;
/** His mean speed over this many steps tells the bosses where he goes: in one step a finger may move anyhow. */
const REMEMBERED_SOLDIER_STEPS = 30;

/** A whole number of steps, also when MINIGUN_FIRE_RATE_FACTOR divides it. */
export const SHOT_INTERVAL_SECONDS = 4 / 60;
export const MINIGUN_FIRE_RATE_FACTOR = 2;
/**
 * What one bullet does at each power; the first number is for power 0, where nobody shoots. Every level adds about the
 * same, and the lowest ones are not far behind: a steeper scale makes the first lost level cost the next ones too.
 */
export const BULLET_DAMAGE_BY_POWER: readonly number[] = [0, 5, 6, 8, 9, 11, 12, 14, 15, 17, 18];

const TRACER_SPEED = 42;
export const BULLET_RANGE = 40;
/** How far before the soldier his bullets start. */
const MUZZLE_AHEAD = 1.7;

/** Past the end of the divider the zombies run. */
export const ZOMBIE_RUN_SPEED = 7.5;
const ZOMBIE_QUEUE_SPACING = 0.62;
const ZOMBIE_STRIDE_PER_UNIT = 0.6;
/** A zombie this near has reached the soldier. Measured in every direction: he may have run far aside of it. */
const ZOMBIE_REACH = 0.9;

const CONTAINER_BROKEN_SECONDS = 2;
const CONTAINER_SINK_SECONDS = 2.5;

const HELICOPTER_SHOT_INTERVAL_SECONDS = 0.8;
const HELICOPTER_BLAST_RADIUS = 1.5;
/** In the same scale as BULLET_DAMAGE_BY_POWER. */
const HELICOPTER_BOSS_DAMAGE = 21;
const HELICOPTER_HOVER_Z = SOLDIER_Z - 9;
const HELICOPTER_FOLLOW_PER_SECOND = 1.6;
/** Every third shot goes to the boss, so that it feels the helicopter while the horde is still coming. */
const HELICOPTER_BOSS_SHOT_EVERY = 3;

export class BridgeSimulation {
  readonly view: BridgeWorldView = createEmptyBridgeWorldView();
  /** For drawn-world-view.ts, which draws between the last two steps. No rule of the game reads it. */
  readonly previousPlaces: PreviousPlaces = createPreviousPlaces();

  private readonly plan: BridgeStagePlan;
  private readonly random: () => number;
  private currentPhase: BridgePhase = 'waiting';
  private currentLossCause: LossCause | null = null;
  /** From here on nobody new comes, and the stage is won once the last zombie on the road is gone. */
  private isLastBossDead = false;
  private unspentSeconds = 0;
  private runningSeconds = 0;
  /**
   * The clock by which zombies, bosses and containers enter: it stands during a freeze. By `runningSeconds` whoever was
   * due meanwhile would enter in one heap when the freeze ends.
   */
  private enemySeconds = 0;

  private targetX = START_X;
  /** Where he stood after each of the last steps, written round and round. */
  private readonly rememberedSoldierX = new Float64Array(REMEMBERED_SOLDIER_STEPS).fill(START_X);
  private nextRememberedStep = 0;
  private hasMinigun = false;

  private readonly bossProgresses = createBossProgresses();
  private readonly bossSurroundings: BossSurroundings;
  private readonly bossesHurtByWave: BossesHurtByWave = new Set();

  /** The zombies live in slots of these arrays; the view gets a packed copy in every step. */
  private readonly zombieX = new Float32Array(ZOMBIE_CAPACITY);
  private readonly zombieZ = new Float32Array(ZOMBIE_CAPACITY);
  private readonly zombiePreviousX = new Float32Array(ZOMBIE_CAPACITY);
  private readonly zombiePreviousZ = new Float32Array(ZOMBIE_CAPACITY);
  private readonly zombieStride = new Float32Array(ZOMBIE_CAPACITY);
  private readonly zombieVariety = new Float32Array(ZOMBIE_CAPACITY);
  private readonly zombieHealth = new Float32Array(ZOMBIE_CAPACITY);
  private readonly zombieKind = new Uint8Array(ZOMBIE_CAPACITY);
  private readonly zombieArmour = new Uint8Array(ZOMBIE_CAPACITY);
  private readonly zombieSecondsSinceReared = new Float32Array(ZOMBIE_CAPACITY);
  private readonly freeZombieSlots = Array.from({ length: ZOMBIE_CAPACITY }, (_, index) => index);
  /** Zombie slots of each column of the left lane, from the nearest to the farthest. */
  private readonly zombieColumns: number[][] = Array.from({ length: ZOMBIE_COLUMN_COUNT }, () => []);
  /** Zombie slots of those that run at the soldier: all that passed the divider, and the runners from where they rear. */
  private readonly runningZombies: number[] = [];
  private nextPlannedZombie = 0;
  private nextPlannedPanelRow = 0;
  private nextPlannedBoss = 0;
  private nextPlannedContainer = 0;

  /**
   * What is left of each bullet to spend. Zero from the start for one fired from the right lane: it is only seen, and
   * fills a shootable panel.
   */
  private readonly tracerDamage = new Float32Array(TRACER_CAPACITY);
  private readonly tracerEndZ = new Float32Array(TRACER_CAPACITY);
  private nextTracerSlot = 0;
  private readonly panelSlots = createPanelSlots();
  private nextExplosionSlot = 0;
  private nextFallenSlot = 0;
  private nextFallenArmourSlot = 0;
  private helicopterShotCount = 0;

  /** `plan` is given by the tests and by the picture tool, for a stage that holds other things than the real one. */
  constructor(stageNumber: number, seed: number, plan: BridgeStagePlan = createBridgeStagePlan(stageNumber, seed)) {
    this.plan = plan;
    this.random = createSeededRandom(seed * 92821 + 1);
    this.bossSurroundings = {
      view: this.view,
      random: this.random,
      isRunning: () => this.currentPhase === 'running',
      expectedSoldierX: (afterSeconds) => this.expectedSoldierX(afterSeconds),
      losePower: (levels, cause) => this.losePower(levels, cause),
      raiseDust: (x, z) => this.explode(x, 0.3, z, 1, DUST_BURST),
      knockDownZombies: (x, halfWidth, farZ, nearZ) => this.knockDownZombies(x, halfWidth, farZ, nearZ),
    };
    this.view.soldier.x = START_X;
    this.view.soldier.power = START_SOLDIER_POWER;
    this.enterFromFarEnd();
    // One step of walking before the first picture: it puts whoever the plan placed inside a container behind it.
    advanceBosses(this.bossSurroundings, this.bossProgresses, false);
    this.advanceZombieColumns();
    // That step is no part of the picture: until the first touch everything stands.
    this.rememberPlaces();
    this.packZombiesIntoView();
  }

  get phase(): BridgePhase {
    return this.currentPhase;
  }

  get lossCause(): LossCause | null {
    return this.currentLossCause;
  }

  /** Whether only what is left of the horde stands between him and the win. */
  get isClearingRoad(): boolean {
    return this.isLastBossDead;
  }

  get soldierPower(): number {
    return this.view.soldier.power;
  }

  get soldierTargetX(): number {
    return this.targetX;
  }

  /** Where he is drawn: under the finger already in the frames that come between two steps. Once he fell he stays. */
  get drawnSoldierX(): number {
    return this.currentPhase === 'lost' ? this.view.soldier.x : this.targetX;
  }

  /** How far the picture is between `previousPlaces` and `view` after the time that was given to `step`. */
  get blendShare(): number {
    return blendShareOf(this.unspentSeconds, STEP_SECONDS);
  }

  start(): void {
    if (this.currentPhase === 'waiting') this.currentPhase = 'running';
  }

  /** The soldier stands exactly there from the next step on: any smoothing here would be felt as lag of the finger. */
  moveSoldier(targetX: number): void {
    // Only as far as he can stand: a target beyond it would leave the next drag back doing nothing.
    this.targetX = Math.min(RIGHTMOST_SOLDIER_X, Math.max(LEFTMOST_SOLDIER_X, targetX));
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
    this.rememberPlaces();
    // Decided once for the whole step: a container that breaks later in it freezes from the next step on.
    const areEnemiesFrozen = spendStepOfFreeze(this.view.freeze);
    this.previousPlaces.secondsToView = STEP_SECONDS;
    this.previousPlaces.enemySecondsToView = areEnemiesFrozen ? 0 : STEP_SECONDS;
    this.runningSeconds += STEP_SECONDS;
    if (!areEnemiesFrozen) this.enemySeconds += STEP_SECONDS;
    this.advanceEffects();
    this.enterFromFarEnd();
    this.advanceContainers(areEnemiesFrozen);
    this.advanceSoldier();
    advanceBarrier(this.view.barrier);
    advanceBosses(this.bossSurroundings, this.bossProgresses, areEnemiesFrozen);
    if (!areEnemiesFrozen) {
      this.advanceZombieColumns();
      this.advanceRunningZombies();
    }
    this.advanceBomb();
    this.advanceTracers();
    this.advanceHelicopter();
    this.advancePanels();
    // After everything that takes power in the step: a last zombie that takes his last power loses him the stage.
    if (this.currentPhase === 'running' && this.isLastBossDead && !this.isAnyZombieOnRoad()) this.currentPhase = 'won';
    if (this.currentPhase !== 'running') this.endPowerUpsOfStage();
    this.packZombiesIntoView();
  }

  private isAnyZombieOnRoad(): boolean {
    return this.runningZombies.length > 0 || this.zombieColumns.some((column) => column.length > 0);
  }

  /** Before anything moves. Whatever enters a slot later in the same step writes its own first place over this one. */
  private rememberPlaces(): void {
    const { previousPlaces, view } = this;
    this.zombiePreviousX.set(this.zombieX);
    this.zombiePreviousZ.set(this.zombieZ);
    previousPlaces.tracerZ.set(view.tracers.z);
    previousPlaces.panelZ.set(view.panels.z);
    for (let index = 0; index < view.bosses.length; index++) {
      previousPlaces.bossX[index] = view.bosses[index]!.x;
      previousPlaces.bossZ[index] = view.bosses[index]!.z;
      previousPlaces.bossWalkSeconds[index] = view.bosses[index]!.walkSeconds;
    }
    for (let index = 0; index < view.containers.length; index++) {
      previousPlaces.containerFrontZ[index] = view.containers[index]!.frontZ;
    }
    previousPlaces.helicopterX = view.helicopter.x;
    previousPlaces.helicopterZ = view.helicopter.z;
    previousPlaces.freezeSecondsLeft = view.freeze.secondsLeft;
    previousPlaces.bombWaveFrontZ = view.bombWave.frontZ;
  }

  /**
   * The planned thing is on the visible road from now on. In the first call this is all that starts near. `seconds` is
   * `enemySeconds`, and `runningSeconds` for the panels, which a freeze does not hold.
   */
  private hasEntered(startZ: number, speed: number, seconds: number): boolean {
    return startZ + speed * seconds > HIDDEN_FAR_Z;
  }

  private enterFromFarEnd(): void {
    this.enterPanels();
    if (this.isLastBossDead) return;
    const { plan, previousPlaces, view } = this;
    for (;;) {
      const planned = plan.zombies[this.nextPlannedZombie];
      if (planned === undefined || !this.hasEntered(planned.startZ, plan.zombieWalkSpeed, this.enemySeconds)) break;
      const slot = this.freeZombieSlots.pop();
      if (slot === undefined) break;
      this.nextPlannedZombie += 1;
      this.zombieX[slot] = zombieColumnX(planned.column);
      this.zombieZ[slot] = Math.max(HIDDEN_FAR_Z, planned.startZ);
      this.zombiePreviousX[slot] = this.zombieX[slot]!;
      this.zombiePreviousZ[slot] = this.zombieZ[slot]!;
      this.zombieStride[slot] = this.random();
      this.zombieVariety[slot] = this.random();
      this.zombieKind[slot] = planned.kind;
      this.zombieHealth[slot] = zombieHealthOf(planned.kind);
      this.zombieArmour[slot] = zombieArmourOf(planned.kind);
      this.zombieSecondsSinceReared[slot] = NOT_REARED;
      this.zombieColumns[planned.column]!.push(slot);
    }
    for (;;) {
      const planned = plan.bosses[this.nextPlannedBoss];
      if (planned === undefined || !this.hasEntered(planned.startZ, BOSS_WALK_SPEED, this.enemySeconds)) break;
      const boss = view.bosses[this.nextPlannedBoss]!;
      boss.isPresent = true;
      boss.kind = planned.kind;
      boss.x = planned.x;
      boss.z = Math.max(HIDDEN_FAR_Z, planned.startZ);
      previousPlaces.bossX[this.nextPlannedBoss] = boss.x;
      previousPlaces.bossZ[this.nextPlannedBoss] = boss.z;
      this.nextPlannedBoss += 1;
      boss.health = planned.health;
      boss.maxHealth = planned.health;
    }
    for (;;) {
      const planned = plan.containers[this.nextPlannedContainer];
      if (planned === undefined || !this.hasEntered(planned.startFrontZ, CONTAINER_SPEED, this.enemySeconds)) break;
      const container = view.containers[this.nextPlannedContainer]!;
      container.isPresent = true;
      container.x = CONTAINER_X;
      container.frontZ = Math.max(HIDDEN_FAR_Z, planned.startFrontZ);
      previousPlaces.containerFrontZ[this.nextPlannedContainer] = container.frontZ;
      this.nextPlannedContainer += 1;
      container.remainingHits = planned.hits;
      container.cargo = planned.cargo;
    }
  }

  private enterPanels(): void {
    for (;;) {
      const planned = this.plan.panelRows[this.nextPlannedPanelRow];
      if (planned === undefined || !this.hasEntered(planned.startZ, PANEL_SPEED, this.runningSeconds)) return;
      this.nextPlannedPanelRow += 1;
      const z = Math.max(HIDDEN_FAR_Z, planned.startZ);
      enterPanelRow(this.view.panels, this.panelSlots, this.previousPlaces.panelZ, planned.content, z);
    }
  }

  private advanceEffects(): void {
    const { explosions, fallenZombies, fallenArmour } = this.view;
    for (let slot = 0; slot < EXPLOSION_CAPACITY; slot++) {
      if (explosions.ageSeconds[slot]! <= EXPLOSION_SECONDS) explosions.ageSeconds[slot]! += STEP_SECONDS;
    }
    for (let slot = 0; slot < FALLEN_ZOMBIE_CAPACITY; slot++) {
      if (fallenZombies.ageSeconds[slot]! <= FALLEN_ZOMBIE_SECONDS) fallenZombies.ageSeconds[slot]! += STEP_SECONDS;
    }
    for (let slot = 0; slot < FALLEN_ARMOUR_CAPACITY; slot++) {
      if (fallenArmour.ageSeconds[slot]! <= FALLEN_ARMOUR_SECONDS) fallenArmour.ageSeconds[slot]! += STEP_SECONDS;
    }
  }

  /** Without a `variety` one is drawn from the random numbers that the rules draw from too. */
  private explode(
    x: number,
    y: number,
    z: number,
    radius: number,
    look: BurstLook = FIRE_BURST,
    variety = this.random(),
  ): void {
    const { explosions } = this.view;
    const slot = this.nextExplosionSlot;
    this.nextExplosionSlot = (slot + 1) % EXPLOSION_CAPACITY;
    explosions.x[slot] = x;
    explosions.y[slot] = y;
    explosions.z[slot] = z;
    explosions.radius[slot] = radius;
    explosions.ageSeconds[slot] = 0;
    explosions.variety[slot] = variety;
    explosions.look[slot] = look;
  }

  private advanceSoldier(): void {
    const { soldier } = this.view;
    const previousX = soldier.x;
    if (this.currentPhase !== 'lost') soldier.x = this.targetX;
    soldier.speedX = (soldier.x - previousX) / STEP_SECONDS;
    this.rememberedSoldierX[this.nextRememberedStep] = soldier.x;
    this.nextRememberedStep = (this.nextRememberedStep + 1) % REMEMBERED_SOLDIER_STEPS;
    soldier.secondsSincePowerUp += STEP_SECONDS;
    soldier.secondsSincePowerLoss += STEP_SECONDS;
    soldier.secondsSinceShot += STEP_SECONDS;
    const shotInterval = SHOT_INTERVAL_SECONDS / (this.hasMinigun ? MINIGUN_FIRE_RATE_FACTOR : 1);
    // Half a step of tolerance: a sum of sixtieths may come out a hair short, and the shot would be a step late.
    if (soldier.power === 0 || soldier.secondsSinceShot < shotInterval - STEP_SECONDS / 2) return;
    soldier.secondsSinceShot = 0;
    this.fireTracer(soldier.x, soldier.z - MUZZLE_AHEAD, soldier.power);
  }

  private expectedSoldierX(afterSeconds: number): number {
    const { soldier } = this.view;
    // The slot that is written next holds the oldest place.
    const oldestX = this.rememberedSoldierX[this.nextRememberedStep]!;
    const meanSpeedX = (soldier.x - oldestX) / ((REMEMBERED_SOLDIER_STEPS - 1) * STEP_SECONDS);
    return Math.min(RIGHTMOST_SOLDIER_X, Math.max(LEFTMOST_SOLDIER_X, soldier.x + meanSpeedX * afterSeconds));
  }

  private fireTracer(x: number, z: number, power: number): void {
    const { tracers } = this.view;
    const slot = this.nextTracerSlot;
    this.nextTracerSlot = (slot + 1) % TRACER_CAPACITY;
    tracers.active[slot] = 1;
    tracers.x[slot] = x;
    tracers.z[slot] = z;
    this.previousPlaces.tracerZ[slot] = z;
    tracers.power[slot] = power;
    this.tracerEndZ[slot] = z - BULLET_RANGE;
    this.tracerDamage[slot] = x > LEFT_LANE.maxX ? 0 : BULLET_DAMAGE_BY_POWER[power]!;
  }

  private advanceTracers(): void {
    const { tracers, panels } = this.view;
    for (let slot = 0; slot < TRACER_CAPACITY; slot++) {
      if (tracers.active[slot] === 0) continue;
      const fromZ = tracers.z[slot]!;
      tracers.z[slot]! -= TRACER_SPEED * STEP_SECONDS;
      if (this.tracerDamage[slot]! > 0) {
        this.tracerDamage[slot] = this.spendDamageInPath(tracers.x[slot]!, tracers.z[slot]!, this.tracerDamage[slot]!);
        if (this.tracerDamage[slot] === 0) tracers.active[slot] = 0;
      } else if (hitShootablePanel(panels, this.panelSlots, tracers.x[slot]!, fromZ, tracers.z[slot]!)) {
        tracers.active[slot] = 0;
      }
      if (tracers.z[slot]! < this.tracerEndZ[slot]!) tracers.active[slot] = 0;
    }
  }

  /**
   * What is left of the damage of a bullet that has come as far as z. Whatever it destroys, a container too, lets the
   * rest of the damage fly on to the next thing behind it; whatever stays whole stops the bullet.
   */
  private spendDamageInPath(x: number, z: number, damage: number): number {
    let damageLeft = damage;
    while (damageLeft > 0) {
      const runningZombie = this.runningZombieInPath(x, z);
      const boss = this.bossInPath(x, z);
      const container = this.containerInPath(x, z);
      const zombie = this.zombieColumns[zombieColumnAt(x)]![0];
      const bossZ = boss?.z ?? -Infinity;
      const containerZ = container?.frontZ ?? -Infinity;
      const isZombieInPath = zombie !== undefined && z < this.zombieZ[zombie]! + 0.2;
      const nearestOtherZ = Math.max(bossZ, containerZ, isZombieInPath ? this.zombieZ[zombie]! : -Infinity);
      if (runningZombie !== undefined && this.zombieZ[runningZombie]! >= nearestOtherZ) {
        damageLeft = this.hitZombie(runningZombie, damageLeft);
      } else if (isZombieInPath && this.zombieZ[zombie]! > Math.max(bossZ, containerZ)) {
        if (this.random() < 0.15) this.explode(x, 0.8, this.zombieZ[zombie]! + 0.5, 0.5 + this.random() * 0.5);
        damageLeft = this.hitZombie(zombie, damageLeft);
      } else if (boss !== undefined && bossZ > containerZ) {
        if (this.random() < 0.1) this.explode(x, 1.4 + this.random() * 2, boss.z + 1.2, 0.35 + this.random() * 0.35);
        damageLeft = this.hitBoss(boss, damageLeft);
      } else if (container !== undefined) {
        if (this.random() < 0.2) {
          this.explode(x, 0.7 + this.random() * 1.4, container.frontZ + 0.3, 0.3 + this.random() * 0.3);
        }
        damageLeft = this.hitContainer(container, damageLeft);
      } else {
        break;
      }
    }
    return damageLeft;
  }

  private runningZombieInPath(x: number, z: number): number | undefined {
    let nearest: number | undefined;
    for (const zombie of this.runningZombies) {
      const zombieZ = this.zombieZ[zombie]!;
      if (z > zombieZ + 0.2 || z < zombieZ - 0.8) continue;
      if (Math.abs(x - this.zombieX[zombie]!) > ZOMBIE_HALF_WIDTH) continue;
      if (nearest === undefined || zombieZ > this.zombieZ[nearest]!) nearest = zombie;
    }
    return nearest;
  }

  private bossInPath(x: number, z: number): BossView | undefined {
    for (const boss of this.view.bosses) {
      if (!isBossAlive(boss) || Math.abs(x - boss.x) > BOSS_HALF_WIDTH) continue;
      if (z < boss.z + 0.6 && z > boss.z - 1) return boss;
    }
    return undefined;
  }

  private containerInPath(x: number, z: number): ContainerView | undefined {
    for (const container of this.view.containers) {
      if (!isContainerWhole(container)) continue;
      if (z < container.frontZ && Math.abs(x - container.x) < CONTAINER_SIZE.width / 2) return container;
    }
    return undefined;
  }

  /** Each of the three hits returns the damage that is left over: above 0 only when the thing was destroyed. */
  private hitContainer(container: ContainerView, damage: number): number {
    const damageLeft = Math.max(0, damage - container.remainingHits);
    container.remainingHits = Math.max(0, container.remainingHits - damage);
    container.secondsSinceHit = 0;
    if (container.remainingHits > 0) return 0;
    container.brokenSeconds = 0;
    this.explode(container.x, 1.6, container.frontZ + 0.6, 2.4);
    this.giveCargo(container);
    return damageLeft;
  }

  private giveCargo({ cargo, x, frontZ }: ContainerView): void {
    const { freeze, bombWave, barrier, soldier } = this.view;
    switch (cargo) {
      case 'minigun':
        this.hasMinigun = true;
        return;
      case 'helicopter':
        this.launchHelicopter(x, frontZ);
        return;
      case 'freeze':
        startFreeze(freeze);
        this.previousPlaces.freezeSecondsLeft = freeze.secondsLeft;
        return;
      case 'bomb':
        startBombWave(bombWave, this.bossesHurtByWave, soldier.x);
        this.previousPlaces.bombWaveFrontZ = bombWave.frontZ;
        return;
      case 'barrier':
        raiseBarrier(barrier);
        return;
      default:
        cargo satisfies never;
    }
  }

  private advanceBomb(): void {
    const { bombWave, bosses } = this.view;
    advanceBombWave(bombWave);
    if (!bombWave.isActive) return;
    this.dropZombiesThat((zombie) => hasWavePassed(bombWave, this.zombieZ[zombie]!));
    for (const boss of takeBossesPassedByWave(bombWave, this.bossesHurtByWave, bosses)) {
      this.hitBoss(boss, bombDamageTo(boss));
    }
  }

  private endPowerUpsOfStage(): void {
    endFreeze(this.view.freeze);
    this.previousPlaces.freezeSecondsLeft = 0;
    endBombWave(this.view.bombWave);
  }

  private hitBoss(boss: BossView, damage: number): number {
    const damageLeft = Math.max(0, damage - boss.health);
    boss.health = Math.max(0, boss.health - damage);
    boss.secondsSinceHit = 0;
    if (boss.health > 0) return 0;
    boss.fallSeconds = 0;
    removeMarksOf(this.view.attackMarks, this.view.bosses.indexOf(boss));
    this.explode(boss.x, 1.5, boss.z + 0.5, 2.4);
    const areAllBossesDead =
      this.nextPlannedBoss === this.plan.bosses.length &&
      this.view.bosses.every((other) => !other.isPresent || other.health === 0);
    if (areAllBossesDead && this.currentPhase === 'running') this.beginClearingRoad();
    return damageLeft;
  }

  /** What is in sight still has to be killed. Whoever nobody has seen yet goes, or the player would wait for him. */
  private beginClearingRoad(): void {
    this.isLastBossDead = true;
    for (const zombies of [this.runningZombies, ...this.zombieColumns]) {
      for (const zombie of zombies.filter((slot) => this.zombieZ[slot]! < SEEN_FAR_Z)) this.removeZombie(zombie);
    }
  }

  private hitZombie(zombie: number, damage: number): number {
    if (this.zombieArmour[zombie]! > 0) {
      this.zombieArmour[zombie]! -= 1;
      // Not with a random number, or what a bullet looks like would change the rest of the stage.
      const variety = (this.zombieVariety[zombie]! + this.zombieArmour[zombie]! * 0.618) % 1;
      this.explode(this.zombieX[zombie]!, 1.3, this.zombieZ[zombie]! + 1.2, 0.8, SPARK_BURST, variety);
      if (this.zombieArmour[zombie] === 0) this.dropArmour(zombie);
      return 0;
    }
    const damageLeft = Math.max(0, damage - this.zombieHealth[zombie]!);
    this.zombieHealth[zombie]! -= damage;
    if (this.zombieHealth[zombie]! <= 0) this.dropZombie(zombie);
    return damageLeft;
  }

  private dropZombie(zombie: number): void {
    const { fallenZombies } = this.view;
    const slot = this.nextFallenSlot;
    this.nextFallenSlot = (slot + 1) % FALLEN_ZOMBIE_CAPACITY;
    fallenZombies.x[slot] = this.zombieX[zombie]!;
    fallenZombies.z[slot] = this.zombieZ[zombie]!;
    fallenZombies.ageSeconds[slot] = 0;
    fallenZombies.variety[slot] = this.zombieVariety[zombie]!;
    fallenZombies.kind[slot] = this.zombieKind[zombie]!;
    if (this.zombieArmour[zombie]! > 0) this.dropArmour(zombie);
    this.removeZombie(zombie);
  }

  private dropArmour(zombie: number): void {
    const { fallenArmour } = this.view;
    const slot = this.nextFallenArmourSlot;
    this.nextFallenArmourSlot = (slot + 1) % FALLEN_ARMOUR_CAPACITY;
    fallenArmour.x[slot] = this.zombieX[zombie]!;
    fallenArmour.z[slot] = this.zombieZ[zombie]!;
    fallenArmour.ageSeconds[slot] = 0;
    fallenArmour.variety[slot] = this.zombieVariety[zombie]!;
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

  /** Frozen, a whole one stands too: it would go through the zombies behind it, and throw them back when they walk again. */
  private advanceContainers(areFrozen: boolean): void {
    for (const container of this.view.containers) {
      if (!container.isPresent) continue;
      container.secondsSinceHit += STEP_SECONDS;
      if (container.brokenSeconds !== null) {
        container.brokenSeconds += STEP_SECONDS;
        if (container.brokenSeconds > CONTAINER_BROKEN_SECONDS) container.isPresent = false;
      } else if (container.sinkSeconds !== null) {
        container.sinkSeconds += STEP_SECONDS;
        if (container.sinkSeconds > CONTAINER_SINK_SECONDS) container.isPresent = false;
      } else if (!areFrozen) {
        container.frontZ += CONTAINER_SPEED * STEP_SECONDS;
        if (container.frontZ >= CONTAINER_SINK_FRONT_Z) container.sinkSeconds = 0;
      }
    }
  }

  /**
   * A barrier takes the levels first, of every cause but a boss that came to him: that one ends the stage in any case.
   * The stage is lost once no power is left, and `cause` is then what the player is told.
   */
  private losePower(levels: number, cause: LossCause): void {
    const { soldier, barrier } = this.view;
    const levelsLeft = cause === 'boss' ? levels : takeHitOnBarrier(barrier, levels);
    if (levelsLeft < levels) this.explode(soldier.x, 0.9, BARRIER_Z, 1.3, SPARK_BURST);
    if (levelsLeft === 0) return;
    soldier.power = Math.max(0, soldier.power - levelsLeft);
    soldier.secondsSincePowerLoss = 0;
    this.explode(soldier.x, 0.9, soldier.z, 0.9);
    if (soldier.power > 0) return;
    this.currentPhase = 'lost';
    this.currentLossCause = cause;
    // Nothing hits any more, so nothing may still look as if it were about to.
    removeAllMarks(this.view.attackMarks);
  }

  private advanceZombieColumns(): void {
    const walkDistance = this.plan.zombieWalkSpeed * STEP_SECONDS;
    const { bosses } = this.view;
    const isBossOnRoad = bosses.some((boss) => boss.isPresent);
    for (let columnIndex = 0; columnIndex < ZOMBIE_COLUMN_COUNT; columnIndex++) {
      const column = this.zombieColumns[columnIndex]!;
      const columnX = zombieColumnX(columnIndex);
      const canBeHeldBack = Math.abs(columnX - CONTAINER_X) < CONTAINER_SIZE.width / 2 + ZOMBIE_HALF_WIDTH;
      let limitZ = Infinity;
      let isRunnerDue = false;
      for (const zombie of column) {
        const z = this.zombieZ[zombie]!;
        const allowedZ = canBeHeldBack
          ? Math.min(limitZ, farthestZBehindContainers(this.view.containers, columnX, z, ZOMBIE_HALF_WIDTH))
          : limitZ;
        // Whoever starts or enters inside a container is put behind it here, before anyone has seen him.
        const nextZ = Math.min(z + walkDistance, allowedZ);
        this.zombieZ[zombie] = nextZ;
        const walkingX = columnX + (this.zombieVariety[zombie]! - 0.5) * 0.34;
        this.zombieX[zombie] = isBossOnRoad ? asideFromBosses(bosses, walkingX, nextZ) : walkingX;
        this.advanceStride(zombie, Math.max(walkDistance * 0.4, nextZ - z));
        limitZ = nextZ - ZOMBIE_QUEUE_SPACING;
        isRunnerDue ||= this.isRunnerDue(zombie);
      }
      // Out of the column before it stands: whoever walks behind it would queue up.
      for (let place = column.length - 1; isRunnerDue && place >= 0; place--) {
        if (!this.isRunnerDue(column[place]!)) continue;
        const [runner] = column.splice(place, 1);
        this.zombieSecondsSinceReared[runner!] = 0;
        this.runningZombies.push(runner!);
      }
      while (column.length > 0 && this.zombieZ[column[0]!]! > DIVIDER_NEAR_Z) this.runningZombies.push(column.shift()!);
    }
  }

  private advanceStride(zombie: number, distance: number): void {
    const stride = this.zombieStride[zombie]! + distance * ZOMBIE_STRIDE_PER_UNIT;
    // Not the remainder operator: for hundreds of zombies it alone took a third of the time of a step.
    this.zombieStride[zombie] = stride >= 1 ? stride - 1 : stride;
  }

  private isRunnerDue(zombie: number): boolean {
    return this.zombieKind[zombie] === RUNNER_ZOMBIE && this.zombieZ[zombie]! >= RUNNER_REAR_Z;
  }

  private advanceRunningZombies(): void {
    const { soldier } = this.view;
    const runDistance = ZOMBIE_RUN_SPEED * STEP_SECONDS;
    for (let index = this.runningZombies.length - 1; index >= 0; index--) {
      const zombie = this.runningZombies[index]!;
      if (this.zombieKind[zombie] === RUNNER_ZOMBIE) {
        this.advanceRunner(zombie);
        continue;
      }
      this.advanceStride(zombie, runDistance);
      const z = this.zombieZ[zombie]!;
      if (this.currentPhase === 'lost') {
        this.zombieZ[zombie] = z + runDistance;
        if (z > BRIDGE_NEAR_Z) this.removeZombie(zombie);
        continue;
      }
      // Not all at his very middle, or a crowd would run in one line; his stream still meets every one of them.
      const distanceX = soldier.x + (this.zombieVariety[zombie]! - 0.5) * 0.6 - this.zombieX[zombie]!;
      const distanceZ = soldier.z - z;
      const distance = Math.max(0.01, Math.hypot(distanceX, distanceZ));
      this.zombieX[zombie]! += (distanceX / distance) * runDistance;
      this.zombieZ[zombie]! += (distanceZ / distance) * runDistance;
      if (distance - runDistance > ZOMBIE_REACH) continue;
      this.removeZombie(zombie);
      this.losePower(1, 'horde');
    }
  }

  private advanceRunner(runner: number): void {
    const { soldier } = this.view;
    const place = { x: this.zombieX[runner]!, z: this.zombieZ[runner]! };
    const isRearing = this.zombieSecondsSinceReared[runner]! < RUNNER_REAR_SECONDS - STEP_SECONDS / 2;
    this.zombieSecondsSinceReared[runner]! += STEP_SECONDS;
    const aim =
      this.currentPhase === 'lost'
        ? { x: place.x, z: BRIDGE_NEAR_Z + 1 }
        : { x: soldier.x + (this.zombieVariety[runner]! - 0.5) * 0.6, z: soldier.z };
    const next = isRearing ? placeWhileRearing(this.view, place) : placeAfterRunning(this.view, place, aim);
    this.zombieX[runner] = next.x;
    this.zombieZ[runner] = next.z;
    if (!isRearing) this.advanceStride(runner, RUNNER_SPEED * STEP_SECONDS);
    if (this.currentPhase === 'lost') {
      if (next.z > BRIDGE_NEAR_Z) this.removeZombie(runner);
      return;
    }
    if (Math.hypot(aim.x - next.x, aim.z - next.z) > ZOMBIE_REACH) return;
    this.removeZombie(runner);
    this.losePower(1, 'horde');
  }

  private advancePanels(): void {
    const { panels, soldier } = this.view;
    const power = advancePanels(panels, this.panelSlots, soldier, this.currentPhase === 'running');
    // Not through losePower: a barrier stops no panel.
    if (power > soldier.power) soldier.secondsSincePowerUp = 0;
    if (power < soldier.power) soldier.secondsSincePowerLoss = 0;
    soldier.power = power;
  }

  private launchHelicopter(x: number, z: number): void {
    const { helicopter } = this.view;
    helicopter.isActive = true;
    helicopter.x = x;
    helicopter.z = z;
    this.previousPlaces.helicopterX = x;
    this.previousPlaces.helicopterZ = z;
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
    const isBossShot =
      boss !== undefined && (zombie === undefined || this.helicopterShotCount % HELICOPTER_BOSS_SHOT_EVERY === 0);
    if (isBossShot) {
      helicopter.targetX = boss.x;
      helicopter.targetZ = boss.z;
      this.explode(boss.x, 2.2, boss.z + 1, 1.1);
      this.hitBoss(boss, HELICOPTER_BOSS_DAMAGE);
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
      if (!isBossAlive(boss) || boss.z < SOLDIER_Z - BULLET_RANGE) continue;
      if (nearest === undefined || boss.z > nearest.z) nearest = boss;
    }
    return nearest;
  }

  private nearestZombieInRange(): number | undefined {
    let nearest: number | undefined;
    let nearestZ = SOLDIER_Z - BULLET_RANGE;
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
    this.dropZombiesThat(
      (zombie) => Math.hypot(this.zombieX[zombie]! - x, this.zombieZ[zombie]! - z) < HELICOPTER_BLAST_RADIUS,
    );
  }

  private knockDownZombies(x: number, halfWidth: number, farZ: number, nearZ: number): void {
    this.dropZombiesThat((zombie) => {
      const z = this.zombieZ[zombie]!;
      return z >= farZ && z <= nearZ && Math.abs(this.zombieX[zombie]! - x) < halfWidth + ZOMBIE_HALF_WIDTH;
    });
  }

  private dropZombiesThat(isHit: (zombie: number) => boolean): void {
    for (const zombies of [this.runningZombies, ...this.zombieColumns]) {
      for (const zombie of zombies.filter(isHit)) this.dropZombie(zombie);
    }
  }

  private packZombiesIntoView(): void {
    const { previousPlaces } = this;
    const { zombies } = this.view;
    let count = 0;
    const pack = (zombie: number): void => {
      zombies.x[count] = this.zombieX[zombie]!;
      zombies.z[count] = this.zombieZ[zombie]!;
      previousPlaces.zombieX[count] = this.zombiePreviousX[zombie]!;
      previousPlaces.zombieZ[count] = this.zombiePreviousZ[zombie]!;
      zombies.stride[count] = this.zombieStride[zombie]!;
      zombies.variety[count] = this.zombieVariety[zombie]!;
      zombies.kind[count] = this.zombieKind[zombie]!;
      zombies.armourLeft[count] = this.zombieArmour[zombie]!;
      zombies.secondsSinceReared[count] = this.zombieSecondsSinceReared[zombie]!;
      count += 1;
    };
    for (const zombie of this.runningZombies) pack(zombie);
    for (const column of this.zombieColumns) for (const zombie of column) pack(zombie);
    zombies.count = count;
  }
}
