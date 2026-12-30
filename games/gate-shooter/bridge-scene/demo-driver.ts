import { createSeededRandom } from '../seeded-random';
import {
  BRIDGE_NEAR_Z,
  CONTAINER_SIZE,
  HIDDEN_FAR_Z,
  LEFT_LANE,
  RIGHT_LANE,
  SQUAD_Z,
} from './bridge-layout';
import {
  EXPLOSION_SECONDS,
  FALLEN_ZOMBIE_SECONDS,
  type BossView,
  type BridgeWorldView,
  type ContainerView,
} from './bridge-world-view';

/**
 * A stand-in for the simulation: it keeps the bridge busy forever so that the look of the scene can be judged.
 * It is no game: nobody loses, and everything that is destroyed comes back.
 */
export type DemoDriver = {
  readonly view: BridgeWorldView;
  readonly squadX: number;
  moveSquad(targetX: number): void;
  advance(seconds: number): void;
};

const STEP_SECONDS = 1 / 60;
const LONG_AGO_SECONDS = 1000;

const SQUAD_START_COUNT = 20;
const SQUAD_CAP = 32;
const SQUAD_FULL_SECONDS = 2.5;
const SQUAD_MIN_X = LEFT_LANE.minX + 2.1;
const SQUAD_MAX_X = RIGHT_LANE.maxX - 2.1;
/** Of the full squad, from its middle to its outermost soldier. */
const FORMATION_HALF_WIDTH = 2.7;
const SQUAD_FOLLOW_PER_SECOND = 14;
const SOLDIER_SPACING_X = 0.88;
const SOLDIER_SPACING_Z = 0.82;
const SHOT_INTERVAL_SECONDS = 0.3;

const TRACER_CAPACITY = 256;
const TRACER_SPEED = 30;
const TRACER_FAR_Z = -27;
/** Where the muzzle is, from the feet of the soldier. */
const MUZZLE_OFFSET = { x: 0.3, z: -1.7 };

const ZOMBIE_SPEED = 1.5;
const ZOMBIE_CATCH_UP_SPEED = 3.2;
const ZOMBIE_STRIDE_PER_SECOND = 0.95;
const ZOMBIE_COLUMN_SPACING = 0.68;
const ZOMBIE_NEAR_SPACING = 0.62;
const ZOMBIE_HITS_TO_FALL = 9;
const ALLEY_FRONT_Z = -15.5;
const FALLEN_CAPACITY = 64;

const BOSS_FRONT_Z = -11.8;
const BOSS_GAP = 25;
const BOSS_SPEED = 2.2;
const BOSS_HALF_WIDTH = 1.35;
const BOSS_FALL_SECONDS = 1.3;
const BOSS_MAX_HEALTH = 480;

const FIRST_CONTAINER_FRONT_Z = -11.5;
const SECOND_CONTAINER_FRONT_Z = -25;
const CONTAINER_X = LEFT_LANE.minX + 0.2 + CONTAINER_SIZE.width / 2;

const PANEL_SPACING = 1.08;
const PANEL_SPEED = 1.5;
const EXPLOSION_CAPACITY = 48;
const BARRAGE_INTERVAL_SECONDS = 0.36;

type ZombieColumn = {
  x: number;
  /** Where its first zombie stops and waits to be blown up. */
  frontZ: number;
  /** Zombie numbers from the front of the column to its back, as a ring that starts at `head`. */
  queue: Int32Array;
  length: number;
  head: number;
};

/** The same seed gives the same scene at the same time, however the time was cut into calls of `advance`. */
export function createDemoDriver(zombieCount: number, startSquadX: number, seed = 7): DemoDriver {
  const random = createSeededRandom(seed);

  const squad = {
    count: SQUAD_START_COUNT,
    x: new Float32Array(SQUAD_CAP),
    z: new Float32Array(SQUAD_CAP),
    secondsSinceShot: Float32Array.from({ length: SQUAD_CAP }, () => random() * SHOT_INTERVAL_SECONDS),
    speedX: 0,
    secondsSinceGrowth: LONG_AGO_SECONDS,
  };
  const shotIntervals = new Float32Array(SQUAD_CAP).fill(SHOT_INTERVAL_SECONDS);
  const formation = createFormation(random);
  let squadX = clampSquadX(startSquadX);
  let squadTargetX = squadX;
  let squadFullSeconds = 0;

  const zombies = {
    count: zombieCount,
    x: new Float32Array(zombieCount),
    z: new Float32Array(zombieCount),
    stride: Float32Array.from({ length: zombieCount }, () => random()),
    variety: Float32Array.from({ length: zombieCount }, () => random()),
  };
  const zombieHits = new Uint8Array(zombieCount);
  const zombieJitterX = Float32Array.from({ length: zombieCount }, () => (random() - 0.5) * 0.34);
  const spacingGrowth = findSpacingGrowth(zombieCount);
  const columns = fillColumns(zombieCount, spacingGrowth, (zombie, z) => {
    zombies.z[zombie] = z;
  });
  /** The columns that come all the way to the front, beside the containers and not behind them. */
  const alleyColumns = columns.filter((column) => column.frontZ > SECOND_CONTAINER_FRONT_Z && column.length > 0);

  const fallenZombies = {
    capacity: FALLEN_CAPACITY,
    x: new Float32Array(FALLEN_CAPACITY),
    z: new Float32Array(FALLEN_CAPACITY),
    ageSeconds: new Float32Array(FALLEN_CAPACITY).fill(LONG_AGO_SECONDS),
    variety: new Float32Array(FALLEN_CAPACITY),
  };
  let nextFallenSlot = 0;

  const bosses: BossView[] = [
    createBoss(0.55, BOSS_FRONT_Z, 321),
    createBoss(-1.6, BOSS_FRONT_Z - BOSS_GAP, BOSS_MAX_HEALTH),
  ];
  const containers: ContainerView[] = [
    { x: CONTAINER_X, frontZ: FIRST_CONTAINER_FRONT_Z, remainingHits: 77, cargo: 'minigun', secondsSinceHit: 9 },
    { x: CONTAINER_X, frontZ: SECOND_CONTAINER_FRONT_Z, remainingHits: 240, cargo: 'helicopter', secondsSinceHit: 9 },
  ];
  const containerFullHits = containers.map((container) => container.remainingHits);

  const panelCapacity = Math.ceil((BRIDGE_NEAR_Z - HIDDEN_FAR_Z) / PANEL_SPACING);
  const panels = {
    capacity: panelCapacity,
    z: Float32Array.from({ length: panelCapacity }, (_, index) => BRIDGE_NEAR_Z - index * PANEL_SPACING),
    visible: new Uint8Array(panelCapacity).fill(1),
  };

  const tracers = {
    capacity: TRACER_CAPACITY,
    active: new Uint8Array(TRACER_CAPACITY),
    x: new Float32Array(TRACER_CAPACITY),
    z: new Float32Array(TRACER_CAPACITY),
  };
  let nextTracerSlot = 0;

  const explosions = {
    capacity: EXPLOSION_CAPACITY,
    x: new Float32Array(EXPLOSION_CAPACITY),
    y: new Float32Array(EXPLOSION_CAPACITY),
    z: new Float32Array(EXPLOSION_CAPACITY),
    radius: new Float32Array(EXPLOSION_CAPACITY),
    ageSeconds: new Float32Array(EXPLOSION_CAPACITY).fill(LONG_AGO_SECONDS),
    variety: new Float32Array(EXPLOSION_CAPACITY),
  };
  let nextExplosionSlot = 0;
  let secondsToBarrage = 0;

  function explode(x: number, y: number, z: number, radius: number): void {
    const slot = nextExplosionSlot;
    nextExplosionSlot = (slot + 1) % EXPLOSION_CAPACITY;
    explosions.x[slot] = x;
    explosions.y[slot] = y;
    explosions.z[slot] = z;
    explosions.radius[slot] = radius;
    explosions.ageSeconds[slot] = 0;
    explosions.variety[slot] = random();
  }

  function dropFirstZombie(column: ZombieColumn): void {
    const zombie = column.queue[column.head]!;
    const slot = nextFallenSlot;
    nextFallenSlot = (slot + 1) % FALLEN_CAPACITY;
    fallenZombies.x[slot] = zombies.x[zombie]!;
    fallenZombies.z[slot] = zombies.z[zombie]!;
    fallenZombies.ageSeconds[slot] = 0;
    fallenZombies.variety[slot] = zombies.variety[zombie]!;

    // The ring has exactly as many places as zombies, so the place that the first one leaves is the place at the back.
    const last = column.queue[(column.head + column.length - 1) % column.length]!;
    const lastZ = zombies.z[last]!;
    zombies.z[zombie] = lastZ - spacingAt(lastZ, spacingGrowth);
    zombieHits[zombie] = 0;
    column.head = (column.head + 1) % column.length;
  }

  function advanceSquad(): void {
    const previousX = squadX;
    squadX += (squadTargetX - squadX) * (1 - Math.exp(-SQUAD_FOLLOW_PER_SECOND * STEP_SECONDS));
    squad.speedX = (squadX - previousX) / STEP_SECONDS;
    squad.secondsSinceGrowth += STEP_SECONDS;
    if (squad.count === SQUAD_CAP) {
      squadFullSeconds += STEP_SECONDS;
      if (squadFullSeconds > SQUAD_FULL_SECONDS) {
        squadFullSeconds = 0;
        squad.count = SQUAD_START_COUNT;
      }
    }
    for (let soldier = 0; soldier < SQUAD_CAP; soldier++) {
      // Against the outer rails the squad is pressed together, and nobody stands outside the bridge.
      const offsetX = formation.x[soldier]!;
      const roomX = offsetX > 0 ? RIGHT_LANE.maxX - 0.4 - squadX : squadX - LEFT_LANE.minX - 0.4;
      squad.x[soldier] = squadX + offsetX * Math.min(1, roomX / FORMATION_HALF_WIDTH);
      squad.z[soldier] = SQUAD_Z + formation.z[soldier]!;
      if (soldier >= squad.count) continue;
      squad.secondsSinceShot[soldier]! += STEP_SECONDS;
      if (squad.secondsSinceShot[soldier]! < shotIntervals[soldier]!) continue;
      squad.secondsSinceShot[soldier] = 0;
      // Another interval after each shot, so that the soldiers never fall into one common beat.
      shotIntervals[soldier] = SHOT_INTERVAL_SECONDS * (0.7 + random() * 0.6);
      const slot = nextTracerSlot;
      nextTracerSlot = (slot + 1) % TRACER_CAPACITY;
      tracers.active[slot] = 1;
      tracers.x[slot] = squad.x[soldier]! + MUZZLE_OFFSET.x;
      tracers.z[slot] = squad.z[soldier]! + MUZZLE_OFFSET.z;
    }
  }

  function advanceZombies(): void {
    for (const column of columns) {
      let limitZ = column.frontZ;
      for (let place = 0; place < column.length; place++) {
        const zombie = column.queue[(column.head + place) % column.length]!;
        // Those behind close the gaps faster than the first one walks, or the horde thins out where it is shot.
        const speed = place === 0 ? ZOMBIE_SPEED : ZOMBIE_CATCH_UP_SPEED;
        const z = Math.min(zombies.z[zombie]! + speed * STEP_SECONDS, Math.max(limitZ, zombies.z[zombie]!));
        zombies.z[zombie] = z;
        zombies.x[zombie] = asideFromBosses(column.x + zombieJitterX[zombie]!, z);
        zombies.stride[zombie] = (zombies.stride[zombie]! + ZOMBIE_STRIDE_PER_SECOND * STEP_SECONDS) % 1;
        limitZ = z - spacingAt(z, spacingGrowth);
      }
    }
    for (let slot = 0; slot < FALLEN_CAPACITY; slot++) {
      if (fallenZombies.ageSeconds[slot]! <= FALLEN_ZOMBIE_SECONDS) fallenZombies.ageSeconds[slot]! += STEP_SECONDS;
    }
  }

  function asideFromBosses(x: number, z: number): number {
    for (const boss of bosses) {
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

  /** Grenades from outside the picture hold the parts of the horde that the squad is not shooting at. */
  function advanceBarrage(): void {
    secondsToBarrage -= STEP_SECONDS;
    if (secondsToBarrage > 0) return;
    secondsToBarrage = BARRAGE_INTERVAL_SECONDS * (0.6 + random() * 0.8);
    const target = alleyColumns[Math.floor(random() * alleyColumns.length)];
    if (target === undefined) return;
    const centerZ = zombies.z[target.queue[target.head]!]!;
    if (centerZ < target.frontZ - 5) return;
    explode(target.x, 0.8, centerZ, 1.7 + random() * 0.6);
    for (const column of alleyColumns) {
      const isInReach = Math.hypot(column.x - target.x, zombies.z[column.queue[column.head]!]! - centerZ) < 1.4;
      if (isInReach && (column === target || random() < 0.5)) dropFirstZombie(column);
    }
  }

  function advanceBosses(): void {
    let limitZ = BOSS_FRONT_Z;
    // From the nearest to the farthest, so that each keeps its distance from the one before it.
    bosses.sort((first, second) => second.z - first.z);
    for (const boss of bosses) {
      boss.secondsSinceHit += STEP_SECONDS;
      if (boss.fallSeconds !== null) {
        boss.fallSeconds += STEP_SECONDS;
        if (boss.fallSeconds > BOSS_FALL_SECONDS) {
          boss.fallSeconds = null;
          boss.health = boss.maxHealth;
          boss.z = HIDDEN_FAR_Z;
          boss.x = -2.5 + random() * 3;
        }
        continue;
      }
      boss.walkSeconds += STEP_SECONDS;
      if (boss.z < limitZ) boss.z = Math.min(limitZ, boss.z + BOSS_SPEED * STEP_SECONDS);
      // The alley beside the containers is narrow, and a boss that is born behind them has to reach it.
      if (boss.z > SECOND_CONTAINER_FRONT_Z - CONTAINER_SIZE.length - 8) {
        boss.x += (0.55 - boss.x) * Math.min(1, STEP_SECONDS * 0.8);
      }
      limitZ = boss.z - BOSS_GAP;
    }
  }

  function hitWithTracer(slot: number): boolean {
    const x = tracers.x[slot]!;
    const z = tracers.z[slot]!;
    if (z < TRACER_FAR_Z) return true;
    for (const boss of bosses) {
      if (boss.fallSeconds !== null || Math.abs(x - boss.x) > BOSS_HALF_WIDTH || z > boss.z + 0.6 || z < boss.z - 1) {
        continue;
      }
      // Only some of the hits count, or the brute would fall before anyone has looked at it.
      if (random() < 0.4) boss.health = Math.max(0, boss.health - 1);
      boss.secondsSinceHit = 0;
      if (random() < 0.12) explode(x, 1.4 + random() * 2, boss.z + 1.2, 0.35 + random() * 0.35);
      if (boss.health === 0) {
        boss.fallSeconds = 0;
        explode(boss.x, 1.5, boss.z + 0.5, 2.4);
      }
      return true;
    }
    for (let index = 0; index < containers.length; index++) {
      const container = containers[index]!;
      if (Math.abs(x - container.x) > CONTAINER_SIZE.width / 2 || z > container.frontZ) continue;
      container.remainingHits -= 1;
      container.secondsSinceHit = 0;
      if (random() < 0.35) explode(x, 0.7 + random() * 1.4, container.frontZ + 0.3, 0.3 + random() * 0.3);
      if (container.remainingHits === 0) {
        container.remainingHits = containerFullHits[index]!;
        explode(container.x, 1.6, container.frontZ + 0.6, 2.2);
      }
      return true;
    }
    if (x > LEFT_LANE.maxX) return false;
    const column = columns[Math.round((x - columns[0]!.x) / ZOMBIE_COLUMN_SPACING)];
    if (column === undefined || column.length === 0) return false;
    const zombie = column.queue[column.head]!;
    if (z > zombies.z[zombie]! + 0.2) return false;
    zombieHits[zombie]! += 1;
    if (random() < 0.22) explode(x, 0.8, zombies.z[zombie]! + 0.5, 0.6 + random() * 0.6);
    if (zombieHits[zombie]! >= ZOMBIE_HITS_TO_FALL) {
      explode(x, 0.7, zombies.z[zombie]! + 0.2, 0.8 + random() * 0.8);
      dropFirstZombie(column);
    }
    return true;
  }

  function advanceTracers(): void {
    for (let slot = 0; slot < TRACER_CAPACITY; slot++) {
      if (tracers.active[slot] === 0) continue;
      tracers.z[slot]! -= TRACER_SPEED * STEP_SECONDS;
      if (hitWithTracer(slot)) tracers.active[slot] = 0;
    }
    for (const container of containers) container.secondsSinceHit += STEP_SECONDS;
  }

  function advancePanels(): void {
    const isSquadInRightLane = squadX > (LEFT_LANE.maxX + RIGHT_LANE.minX) / 2 + 0.4;
    for (let slot = 0; slot < panelCapacity; slot++) {
      panels.z[slot]! += PANEL_SPEED * STEP_SECONDS;
      if (panels.z[slot]! > BRIDGE_NEAR_Z) {
        panels.z[slot]! -= panelCapacity * PANEL_SPACING;
        panels.visible[slot] = 1;
      }
      if (!isSquadInRightLane || panels.visible[slot] === 0 || panels.z[slot]! < SQUAD_Z - 2.6) continue;
      panels.visible[slot] = 0;
      // Those that already passed the squad when it changed lanes only make room and add nobody.
      if (panels.z[slot]! > SQUAD_Z - 2.2 || squad.count === SQUAD_CAP) continue;
      squad.count += 1;
      squad.secondsSinceGrowth = 0;
    }
  }

  function advanceOneStep(): void {
    advanceSquad();
    advanceBosses();
    advanceZombies();
    advanceTracers();
    advanceBarrage();
    advancePanels();
    for (let slot = 0; slot < EXPLOSION_CAPACITY; slot++) {
      if (explosions.ageSeconds[slot]! <= EXPLOSION_SECONDS) explosions.ageSeconds[slot]! += STEP_SECONDS;
    }
  }

  let unspentSeconds = 0;
  advanceOneStep();
  return {
    view: { squad, zombies, fallenZombies, bosses, containers, panels, tracers, explosions },
    get squadX() {
      return squadTargetX;
    },
    moveSquad(targetX) {
      squadTargetX = clampSquadX(targetX);
    },
    advance(seconds) {
      unspentSeconds += seconds;
      // Half a step of tolerance: sums of sixtieths would otherwise lose or gain a step by rounding.
      while (unspentSeconds > STEP_SECONDS / 2) {
        unspentSeconds -= STEP_SECONDS;
        advanceOneStep();
      }
    },
  };
}

function clampSquadX(x: number): number {
  return Math.min(SQUAD_MAX_X, Math.max(SQUAD_MIN_X, x));
}

function createBoss(x: number, z: number, health: number): BossView {
  return {
    x,
    z,
    health,
    maxHealth: BOSS_MAX_HEALTH,
    walkSeconds: -z,
    secondsSinceHit: LONG_AGO_SECONDS,
    fallSeconds: null,
  };
}

/** Places from the middle outward, so that a squad of any size is one tight round group. */
function createFormation(random: () => number): { x: number[]; z: number[] } {
  const places: { x: number; z: number }[] = [];
  for (let row = -5; row <= 5; row++) {
    for (let place = -5; place <= 5; place++) {
      places.push({
        x: (place + (row % 2 === 0 ? 0 : 0.5)) * SOLDIER_SPACING_X + (random() - 0.5) * 0.14,
        z: row * SOLDIER_SPACING_Z + (random() - 0.5) * 0.14,
      });
    }
  }
  places.sort((first, second) => first.x ** 2 + first.z ** 2 * 1.35 - second.x ** 2 - second.z ** 2 * 1.35);
  return { x: places.map((place) => place.x), z: places.map((place) => place.z) };
}

/** The rows stand further apart with the distance, where the low angle hides it, so that the horde has no visible end. */
function spacingAt(z: number, growth: number): number {
  return ZOMBIE_NEAR_SPACING + growth * Math.max(0, ALLEY_FRONT_Z - z);
}

function createEmptyColumns(): Omit<ZombieColumn, 'queue'>[] {
  const containerRightX = CONTAINER_X + CONTAINER_SIZE.width / 2;
  const behindContainersZ = SECOND_CONTAINER_FRONT_Z - CONTAINER_SIZE.length - 1.2;
  const columns: Omit<ZombieColumn, 'queue'>[] = [];
  for (let x = LEFT_LANE.minX + 0.55; x < LEFT_LANE.maxX - 0.3; x += ZOMBIE_COLUMN_SPACING) {
    const isBehindContainer = x < containerRightX + 0.4;
    // A few units of difference between neighbours: a straight front line looks like a wall and not like a horde.
    const frontZ = isBehindContainer ? behindContainersZ : ALLEY_FRONT_Z - Math.abs(Math.sin(x * 2.7)) * 1.6;
    columns.push({ x, frontZ, length: 0, head: 0 });
  }
  return columns;
}

function fillColumns(count: number, growth: number, place: (zombie: number, z: number) => void): ZombieColumn[] {
  const columns = createEmptyColumns().map((column) => ({ ...column, members: [] as number[], nextZ: column.frontZ }));
  for (let zombie = 0; zombie < count; zombie++) {
    const shortest = columns.reduce((best, column) => (column.nextZ > best.nextZ ? column : best));
    shortest.members.push(zombie);
    place(zombie, shortest.nextZ);
    shortest.nextZ -= spacingAt(shortest.nextZ, growth);
  }
  return columns.map(({ x, frontZ, head, members }) => ({
    x,
    frontZ,
    head,
    length: members.length,
    queue: Int32Array.from(members),
  }));
}

/** The growth of the spacing with which this many zombies reach just past the visible end of the bridge. */
function findSpacingGrowth(count: number): number {
  let low = 0;
  let high = 0.1;
  for (let round = 0; round < 24; round++) {
    const middle = (low + high) / 2;
    let farthestZ = 0;
    fillColumns(count, middle, (_, z) => {
      farthestZ = Math.min(farthestZ, z);
    });
    if (farthestZ < HIDDEN_FAR_Z) high = middle;
    else low = middle;
  }
  return high;
}
