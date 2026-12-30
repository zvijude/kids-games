import { createSeededRandom } from './seeded-random';
import {
  applyGateEffect,
  BOSS_RADIUS,
  DAMAGE_PER_SOLDIER_PER_SECOND,
  ENEMY_CHARGE_START_Y,
  ROAD_HEIGHT,
  ROAD_WIDTH,
  SQUAD_FIRE_WIDTH,
  SQUAD_LEFTMOST_X,
  SQUAD_LINE_Y,
  SQUAD_RIGHTMOST_X,
  soldiersPerWaveRow,
  WAVE_SOLDIER_SPACING,
  type GateEffect,
  type GateSide,
  type GateSideName,
  type StagePlan,
  type WaveEvent,
} from './stage-plan';

const STEPS_PER_SECOND = 60;
export const FIXED_STEP_SECONDS = 1 / STEPS_PER_SECOND;

const SQUAD_SPEED = 14;
const BULLET_SPEED = 18;
const STEPS_BETWEEN_VOLLEYS = 15;
const MAXIMUM_MUZZLE_COUNT = 30;
const MUZZLE_Y = SQUAD_LINE_Y - 0.5;
// The muzzles do not fire from one line, so a volley looks like a stream and not like a moving bar.
const MUZZLE_ROW_COUNT = 3;
const MUZZLE_ROW_SPACING = 0.4;
const SOLDIER_RADIUS = 0.27;
const SOLDIER_POSITION_JITTER = 0.1;
// Fast enough that an enemy which was not shot always reaches the squad: there is no running away along the line.
const CHARGE_SPEED = 5;
const SQUAD_FRONT_Y = SQUAD_LINE_Y - 0.4;
const SQUAD_HALF_WIDTH = SQUAD_FIRE_WIDTH / 2;
const ENEMY_COLUMN_WIDTH = 0.3;
const ENEMY_COLUMN_COUNT = Math.ceil(ROAD_WIDTH / ENEMY_COLUMN_WIDTH);
// Below this a rounding error is left of a health or a bullet, not a real amount.
const NEGLIGIBLE_AMOUNT = 1e-6;
const MAXIMUM_WAITING_FEEDBACK = 200;
const MAXIMUM_DRAWN_SOLDIERS = 60;
const DRAWN_SOLDIER_SPACING = 0.24;
const MAXIMUM_DRAWN_SQUAD_RADIUS = 1.4;
const DRAWN_SQUAD_FLATTENING = 0.8;
const SUNFLOWER_ANGLE = Math.PI * (3 - Math.sqrt(5));

export type ShooterPhase = 'waiting' | 'running' | 'won' | 'lost';
export type LossCause = 'army' | 'boss' | 'gate';

export type ShooterFeedback =
  | { kind: 'gatePassed'; gateEffect: GateEffect; x: number; sizeBefore: number; sizeAfter: number }
  | { kind: 'gateRaised'; side: GateSideName; y: number }
  | { kind: 'enemyDied'; x: number; y: number }
  | { kind: 'bossDied'; x: number; y: number }
  | { kind: 'soldiersLost'; count: number; x: number; y: number };

export type EnemyView = {
  x: number;
  y: number;
  radius: number;
  health: number;
  maxHealth: number;
  kind: 'soldier' | 'boss';
};

export type GateRowView = { y: number; left: GateEffect; right: GateEffect; takenSide: GateSideName | null };

type Enemy = EnemyView & { isCharging: boolean };
type Bullet = { x: number; y: number; damage: number };
type GateSideState = { effect: GateEffect; damagePerStep: number; maxAmount: number; collectedDamage: number };
type GateRowState = {
  atSecond: number;
  y: number;
  left: GateSideState;
  right: GateSideState;
  takenSide: GateSideName | null;
};

export class ShooterSimulation {
  readonly stagePlan: StagePlan;

  #phase: ShooterPhase = 'waiting';
  #lossCause: LossCause | null = null;
  #squadSize: number;
  // An enemy may be left with a part of a health point. The parts add up here until they cost a whole soldier.
  #owedSoldiers = 0;
  #squadX = ROAD_WIDTH / 2;
  #targetX = ROAD_WIDTH / 2;
  #stepCount = 0;
  #unsteppedSeconds = 0;
  #isBossDead = false;
  #bullets: Bullet[] = [];
  #gateRows: GateRowState[];
  #enemiesOnRoad: Enemy[] = [];
  /** Not on the road yet (y < 0), the nearest one last. */
  #comingEnemies: Enemy[];
  #enemyColumns: Enemy[][] = Array.from({ length: ENEMY_COLUMN_COUNT }, () => []);
  #feedback: ShooterFeedback[] = [];

  constructor(stagePlan: StagePlan, seed: number) {
    this.stagePlan = stagePlan;
    this.#squadSize = stagePlan.startSquadSize;
    const nextRandom = createSeededRandom(seed);
    this.#gateRows = [];
    this.#comingEnemies = [];
    for (const stageEvent of stagePlan.events) {
      const startY = -stageEvent.atSecond * (stageEvent.kind === 'gates' ? stagePlan.scrollSpeed : stagePlan.enemySpeed);
      if (stageEvent.kind === 'gates') {
        this.#gateRows.push({
          atSecond: stageEvent.atSecond,
          y: startY,
          left: createGateSideState(stageEvent.left),
          right: createGateSideState(stageEvent.right),
          takenSide: null,
        });
      } else if (stageEvent.kind === 'wave') {
        this.#comingEnemies.push(...createWaveEnemies(stageEvent, startY, nextRandom));
      } else {
        this.#comingEnemies.push({
          x: ROAD_WIDTH / 2,
          y: startY,
          radius: BOSS_RADIUS,
          health: stageEvent.health,
          maxHealth: stageEvent.health,
          kind: 'boss',
          isCharging: false,
        });
      }
    }
    this.#comingEnemies.sort((firstEnemy, secondEnemy) => firstEnemy.y - secondEnemy.y);
    this.#bringEnemiesOntoRoad();
  }

  get phase(): ShooterPhase {
    return this.#phase;
  }
  get lossCause(): LossCause | null {
    return this.#lossCause;
  }
  get squadSize(): number {
    return this.#squadSize;
  }
  get squadX(): number {
    return this.#squadX;
  }
  get targetX(): number {
    return this.#targetX;
  }
  get elapsedSeconds(): number {
    return this.#stepCount / STEPS_PER_SECOND;
  }

  moveTarget(targetX: number): void {
    this.#targetX = Math.min(SQUAD_RIGHTMOST_X, Math.max(SQUAD_LEFTMOST_X, targetX));
    this.start();
  }

  start(): void {
    if (this.#phase === 'waiting') this.#phase = 'running';
  }

  step(elapsedSeconds: number): void {
    if (this.#phase === 'waiting') return;
    this.#unsteppedSeconds += elapsedSeconds;
    while (this.#unsteppedSeconds >= FIXED_STEP_SECONDS - NEGLIGIBLE_AMOUNT) {
      this.#unsteppedSeconds -= FIXED_STEP_SECONDS;
      this.#stepOnce();
    }
  }

  /** For drawing only: at most 60 soldiers however large the squad is, the same soldier always at the same place. */
  squadSoldierPositions(): { x: number; y: number }[] {
    const drawnCount = Math.min(MAXIMUM_DRAWN_SOLDIERS, this.#squadSize);
    const spacing = Math.min(DRAWN_SOLDIER_SPACING, MAXIMUM_DRAWN_SQUAD_RADIUS / Math.sqrt(Math.max(1, drawnCount)));
    return Array.from({ length: drawnCount }, (_, soldierIndex) => {
      const distance = spacing * Math.sqrt(soldierIndex);
      const angle = soldierIndex * SUNFLOWER_ANGLE;
      return {
        x: this.#squadX + Math.cos(angle) * distance,
        y: SQUAD_LINE_Y + Math.sin(angle) * distance * DRAWN_SQUAD_FLATTENING,
      };
    });
  }

  enemies(): EnemyView[] {
    return this.#enemiesOnRoad.map(({ x, y, radius, health, maxHealth, kind }) => ({
      x,
      y,
      radius,
      health,
      maxHealth,
      kind,
    }));
  }

  bullets(): { x: number; y: number }[] {
    return this.#bullets.map(({ x, y }) => ({ x, y }));
  }

  gateRows(): GateRowView[] {
    return this.#gateRows
      .filter(({ y }) => y >= 0 && y <= ROAD_HEIGHT)
      .map(({ y, left, right, takenSide }) => ({ y, left: { ...left.effect }, right: { ...right.effect }, takenSide }));
  }

  takeFeedback(): ShooterFeedback[] {
    const waitingFeedback = this.#feedback;
    this.#feedback = [];
    return waitingFeedback;
  }

  #stepOnce(): void {
    this.#stepCount += 1;
    this.#moveSquad();
    this.#moveEnemies();
    this.#fireVolley();
    this.#moveBullets();
    this.#moveGates();
    this.#meetEnemies();
    this.#settleWin();
  }

  #moveSquad(): void {
    const longestMove = SQUAD_SPEED * FIXED_STEP_SECONDS;
    const wantedMove = this.#targetX - this.#squadX;
    this.#squadX += Math.min(longestMove, Math.max(-longestMove, wantedMove));
  }

  #bringEnemiesOntoRoad(): void {
    for (;;) {
      const nearestEnemy = this.#comingEnemies.at(-1);
      if (!nearestEnemy || nearestEnemy.y < 0) return;
      this.#comingEnemies.pop();
      this.#enemiesOnRoad.push(nearestEnemy);
    }
  }

  #moveEnemies(): void {
    const marchDistance = this.stagePlan.enemySpeed * FIXED_STEP_SECONDS;
    for (const enemy of this.#comingEnemies) enemy.y += marchDistance;
    this.#bringEnemiesOntoRoad();
    for (const enemy of this.#enemiesOnRoad) {
      if (enemy.y >= ENEMY_CHARGE_START_Y) enemy.isCharging = true;
      // A lost squad has no soldiers to charge at: the enemies march on, off the road.
      if (!enemy.isCharging || this.#squadSize === 0) {
        enemy.y += marchDistance;
        continue;
      }
      const offsetX = this.#squadX - enemy.x;
      const offsetY = SQUAD_LINE_Y - enemy.y;
      const distance = Math.hypot(offsetX, offsetY);
      if (distance < NEGLIGIBLE_AMOUNT) continue;
      const moveShare = Math.min(1, (CHARGE_SPEED * FIXED_STEP_SECONDS) / distance);
      enemy.x += offsetX * moveShare;
      enemy.y += offsetY * moveShare;
    }
    this.#enemiesOnRoad = this.#enemiesOnRoad.filter(({ y, radius }) => y - radius <= ROAD_HEIGHT);
  }

  #fireVolley(): void {
    if (this.#squadSize === 0 || this.#stepCount % STEPS_BETWEEN_VOLLEYS !== 0) return;
    const muzzleCount = Math.min(MAXIMUM_MUZZLE_COUNT, this.#squadSize);
    const volleyDamage =
      this.#squadSize * DAMAGE_PER_SOLDIER_PER_SECOND * STEPS_BETWEEN_VOLLEYS * FIXED_STEP_SECONDS;
    for (let muzzleIndex = 0; muzzleIndex < muzzleCount; muzzleIndex += 1) {
      this.#bullets.push({
        x: this.#squadX + ((muzzleIndex + 0.5) / muzzleCount - 0.5) * SQUAD_FIRE_WIDTH,
        y: MUZZLE_Y - (muzzleIndex % MUZZLE_ROW_COUNT) * MUZZLE_ROW_SPACING,
        damage: volleyDamage / muzzleCount,
      });
    }
  }

  // Bullets go straight up, so a bullet only looks at the enemies that cover its column.
  #fillEnemyColumns(): void {
    for (const enemyColumn of this.#enemyColumns) enemyColumn.length = 0;
    for (const enemy of this.#enemiesOnRoad) {
      const firstColumn = Math.max(0, Math.floor((enemy.x - enemy.radius) / ENEMY_COLUMN_WIDTH));
      const lastColumn = Math.min(
        ENEMY_COLUMN_COUNT - 1,
        Math.floor((enemy.x + enemy.radius) / ENEMY_COLUMN_WIDTH),
      );
      for (let columnIndex = firstColumn; columnIndex <= lastColumn; columnIndex += 1) {
        this.#enemyColumns[columnIndex]?.push(enemy);
      }
    }
  }

  #moveBullets(): void {
    this.#fillEnemyColumns();
    const hasEnemyDied = this.#bullets.reduce((hasDied, bullet) => this.#moveBullet(bullet) || hasDied, false);
    this.#bullets = this.#bullets.filter(({ y, damage }) => y > 0 && damage > NEGLIGIBLE_AMOUNT);
    if (hasEnemyDied) this.#enemiesOnRoad = this.#enemiesOnRoad.filter(({ health }) => health > 0);
  }

  /** Returns whether an enemy died of this bullet. What is left of its damage goes on to the next thing in its way. */
  #moveBullet(bullet: Bullet): boolean {
    const nextY = bullet.y - BULLET_SPEED * FIXED_STEP_SECONDS;
    const enemyColumn = this.#enemyColumns[Math.floor(bullet.x / ENEMY_COLUMN_WIDTH)];
    let hasEnemyDied = false;
    while (bullet.damage > NEGLIGIBLE_AMOUNT) {
      let hitEnemy: Enemy | null = null;
      for (const enemy of enemyColumn ?? []) {
        // An enemy whose centre is below the bullet has already passed it.
        const isHit =
          enemy.health > 0 &&
          bullet.y >= enemy.y &&
          nextY <= enemy.y + enemy.radius &&
          Math.abs(enemy.x - bullet.x) <= enemy.radius;
        if (isHit && (!hitEnemy || enemy.y + enemy.radius > hitEnemy.y + hitEnemy.radius)) hitEnemy = enemy;
      }
      const hitGateRow = this.#raisableGateRowBetween(nextY, bullet);
      if (hitGateRow && (!hitEnemy || hitGateRow.y > hitEnemy.y + hitEnemy.radius)) {
        this.#raiseGate(hitGateRow, bullet);
        break;
      }
      if (!hitEnemy) break;
      const dealtDamage = Math.min(bullet.damage, hitEnemy.health);
      hitEnemy.health -= dealtDamage;
      bullet.damage -= dealtDamage;
      if (hitEnemy.health <= NEGLIGIBLE_AMOUNT) {
        this.#killEnemy(hitEnemy);
        hasEnemyDied = true;
      }
    }
    bullet.y = nextY;
    return hasEnemyDied;
  }

  #raisableGateRowBetween(nextY: number, bullet: Bullet): GateRowState | null {
    let nearestGateRow: GateRowState | null = null;
    for (const gateRow of this.#gateRows) {
      if (gateRow.y < 0) break;
      const isCrossed = !gateRow.takenSide && bullet.y >= gateRow.y && nextY <= gateRow.y;
      if (!isCrossed) continue;
      const gateSide = gateRow[sideAt(bullet.x)];
      // A gate that reached its cap lets the bullets through, so that shooting it longer is not a trap.
      if (gateSide.effect.operation === 'add' && gateSide.effect.amount < gateSide.maxAmount) nearestGateRow ??= gateRow;
    }
    return nearestGateRow;
  }

  #raiseGate(gateRow: GateRowState, bullet: Bullet): void {
    const side = sideAt(bullet.x);
    const gateSide = gateRow[side];
    gateSide.collectedDamage += bullet.damage;
    bullet.damage = 0;
    const stepCount = Math.floor(gateSide.collectedDamage / gateSide.damagePerStep + NEGLIGIBLE_AMOUNT);
    if (stepCount === 0) return;
    gateSide.collectedDamage = Math.max(0, gateSide.collectedDamage - stepCount * gateSide.damagePerStep);
    gateSide.effect.amount = Math.min(gateSide.maxAmount, gateSide.effect.amount + stepCount);
    this.#addFeedback({ kind: 'gateRaised', side, y: gateRow.y });
  }

  #killEnemy(enemy: Enemy): void {
    enemy.health = 0;
    if (enemy.kind === 'boss') this.#isBossDead = true;
    this.#addFeedback({ kind: enemy.kind === 'boss' ? 'bossDied' : 'enemyDied', x: enemy.x, y: enemy.y });
  }

  #moveGates(): void {
    for (const gateRow of this.#gateRows) {
      gateRow.y = this.stagePlan.scrollSpeed * (this.elapsedSeconds - gateRow.atSecond);
      if (gateRow.takenSide || gateRow.y < SQUAD_LINE_Y || this.#phase !== 'running') continue;
      gateRow.takenSide = sideAt(this.#squadX);
      const gateEffect = { ...gateRow[gateRow.takenSide].effect };
      const sizeBefore = this.#squadSize;
      this.#squadSize = applyGateEffect(sizeBefore, gateEffect);
      this.#addFeedback({ kind: 'gatePassed', gateEffect, x: this.#squadX, sizeBefore, sizeAfter: this.#squadSize });
      if (this.#squadSize === 0) this.#lose('gate');
    }
  }

  #meetEnemies(): void {
    if (this.#phase === 'lost') return;
    const sizeBefore = this.#squadSize;
    let hasMetEnemy = false;
    for (const enemy of this.#enemiesOnRoad) {
      const isTouching =
        enemy.y + enemy.radius >= SQUAD_FRONT_Y &&
        Math.abs(enemy.x - this.#squadX) <= SQUAD_HALF_WIDTH + enemy.radius;
      if (!isTouching) continue;
      hasMetEnemy = true;
      if (this.#phase === 'running') {
        const soldiersNeeded = this.#owedSoldiers + enemy.health;
        if (soldiersNeeded >= this.#squadSize - NEGLIGIBLE_AMOUNT) {
          enemy.health = Math.max(NEGLIGIBLE_AMOUNT, soldiersNeeded - this.#squadSize);
          this.#squadSize = 0;
          this.#lose(enemy.kind === 'boss' ? 'boss' : 'army');
          break;
        }
        const wholeSoldiers = Math.floor(soldiersNeeded + NEGLIGIBLE_AMOUNT);
        this.#squadSize -= wholeSoldiers;
        this.#owedSoldiers = Math.max(0, soldiersNeeded - wholeSoldiers);
      }
      this.#killEnemy(enemy);
    }
    if (!hasMetEnemy) return;
    this.#enemiesOnRoad = this.#enemiesOnRoad.filter(({ health }) => health > 0);
    const lostCount = sizeBefore - this.#squadSize;
    if (lostCount > 0) {
      this.#addFeedback({ kind: 'soldiersLost', count: lostCount, x: this.#squadX, y: SQUAD_LINE_Y });
    }
  }

  #lose(lossCause: LossCause): void {
    this.#phase = 'lost';
    this.#lossCause = lossCause;
  }

  #settleWin(): void {
    if (this.#phase !== 'running' || !this.#isBossDead) return;
    const remainingHealth = [...this.#enemiesOnRoad, ...this.#comingEnemies].reduce(
      (healthSum, { health }) => healthSum + health,
      0,
    );
    if (remainingHealth < this.#squadSize) this.#phase = 'won';
  }

  // A headless run never takes the feedback, so the list must not grow for its whole length.
  #addFeedback(shooterFeedback: ShooterFeedback): void {
    if (this.#feedback.length < MAXIMUM_WAITING_FEEDBACK) this.#feedback.push(shooterFeedback);
  }
}

function sideAt(x: number): GateSideName {
  return x < ROAD_WIDTH / 2 ? 'left' : 'right';
}

function createGateSideState({ effect, damagePerStep, maxAmount }: GateSide): GateSideState {
  return { effect: { ...effect }, damagePerStep, maxAmount, collectedDamage: 0 };
}

/** Rows of soldiers, one behind the other. The first row is at `frontY`. */
function createWaveEnemies(
  { centerX, width, enemyCount, healthPerEnemy }: WaveEvent,
  frontY: number,
  nextRandom: () => number,
): Enemy[] {
  const soldiersPerRow = soldiersPerWaveRow(width);
  return Array.from({ length: enemyCount }, (_, enemyIndex) => {
    const rowIndex = Math.floor(enemyIndex / soldiersPerRow);
    const soldiersInRow = Math.min(soldiersPerRow, enemyCount - rowIndex * soldiersPerRow);
    const placeInRow = (enemyIndex % soldiersPerRow) - (soldiersInRow - 1) / 2;
    const jitterX = (nextRandom() * 2 - 1) * SOLDIER_POSITION_JITTER;
    const jitterY = nextRandom() * SOLDIER_POSITION_JITTER;
    return {
      x: Math.min(
        ROAD_WIDTH - SOLDIER_RADIUS,
        Math.max(SOLDIER_RADIUS, centerX + placeInRow * WAVE_SOLDIER_SPACING + jitterX),
      ),
      y: frontY - rowIndex * WAVE_SOLDIER_SPACING - jitterY,
      radius: SOLDIER_RADIUS,
      health: healthPerEnemy,
      maxHealth: healthPerEnemy,
      kind: 'soldier',
      isCharging: false,
    };
  });
}
