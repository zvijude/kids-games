import {
  CustomBlending,
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  type Vector3,
} from 'three';
import {
  BOSS_CAPACITY,
  CHARGE_SPEED,
  DUST_BURST,
  EXPLOSION_CAPACITY,
  EXPLOSION_SECONDS,
  FIRE_BURST,
  RUNNER_REAR_SECONDS,
  RUNNER_SPEED,
  RUNNER_ZOMBIE,
  SPARK_BURST,
  TRACER_CAPACITY,
  type BombWaveView,
  type BossView,
  type BridgeWorldView,
  type HelicopterView,
  type ZombieCrowdView,
} from './bridge-world-view';
import { LEFT_LANE, SOLDIER_Z } from './bridge-layout';
import { HELICOPTER_GUN_Y } from './helicopter-figure';

const FLOATS_PER_QUAD = 13;

/** The kinds of quads that the fragment shader knows how to draw. */
const STREAK = 0;
const MUZZLE_FLASH = 1;
const FIREBALL = 2;
const SMOKE = 3;
const SPARK = 4;
const GROUND_GLOW = 5;
const DUST = 6;
const STONE_CHIP = 7;

const FIREBALLS_PER_EXPLOSION = 5;
const SMOKES_PER_EXPLOSION = 5;
const SPARKS_PER_EXPLOSION = 9;
const GRAVITY = 11;
const DUSTS_PER_BURST = 11;
const CHIPS_PER_BURST = 8;

/** The dust that stays behind a charging boss: a pair of puffs at each of these distances along its way. */
const CHARGE_DUST = { spacing: 1.1, seconds: 0.55, aside: 0.8 };
/** The dust that it scrapes from the road while it aims. */
const SCRAPE_DUST_PUFFS = 5;
const CHARGE_DUST_PAIRS = Math.ceil((CHARGE_DUST.seconds * CHARGE_SPEED) / CHARGE_DUST.spacing);

/** The dust behind a runner. More of them than this at once raise none: it is the most quads that they may take. */
const RUNNER_DUST = { spacing: 0.8, seconds: 0.5, mostRunners: 40 };
const RUNNER_DUST_PUFFS = Math.ceil((RUNNER_DUST.seconds * RUNNER_SPEED) / RUNNER_DUST.spacing);

/** The sparks of steel fly at the camera in a shorter time than those of fire. */
const STEEL_SPARKS = { count: 8, seconds: 0.32 };

/** The flames on the ring of the bomb: only over the fight lane, and not before the ring has left the soldier. */
const WAVE_FLAMES = { spacing: 0.7, rows: 2, leastRadius: 3.2, minX: LEFT_LANE.minX + 0.5, maxX: LEFT_LANE.maxX - 1 };
const WAVE_FLAMES_ACROSS = Math.floor((WAVE_FLAMES.maxX - WAVE_FLAMES.minX) / WAVE_FLAMES.spacing) + 1;

/** Shorter than the time between two shots, or the flash would burn without a break; with the minigun it does. */
const FLASH_SECONDS = 0.05;
/** Both for a soldier of size 1. The flash stands a little before the barrel, or the barrel would cut through it. */
const FLASH_SIZE = 0.55;
const FLASH_AHEAD = 0.16;
/** The tracers leave the gun at its height and come down to that of a zombie's chest over the first stretch. */
const TRACER_Y = 1.3;
const TRACER_DESCENT_LENGTH = 14;
/** Shorter than the way a bullet makes between two shots of the minigun, 1.4, or they would be seen as one line. */
const TRACER_LENGTH = 1.25;
const TRACER_WIDTH_BY_POWER = { least: 0.34, added: 0.08 };
const POWER_UP_GLOW_SECONDS = 0.6;
const POWER_UP_RAYS = 16;
/** The light is as wide as this times the size of the soldier it surrounds. */
const POWER_UP_WIDTH = 0.62;

/** One shot of the helicopter crosses the air in this time, as two bright streaks from its nose to the target. */
const HELICOPTER_SHOT_SECONDS = 0.16;
const HELICOPTER_NOSE = 1.9;
const HELICOPTER_STREAK = { width: 0.5, length: 3 };
const HELICOPTER_QUADS = 5;

const QUADS_PER_EXPLOSION = 1 + FIREBALLS_PER_EXPLOSION + SMOKES_PER_EXPLOSION + SPARKS_PER_EXPLOSION;
/** All that the view can hold at one moment, so nothing is ever left out. A burst of dust has fewer quads than one of fire. */
const CAPACITY =
  EXPLOSION_CAPACITY * QUADS_PER_EXPLOSION +
  BOSS_CAPACITY * Math.max(SCRAPE_DUST_PUFFS, CHARGE_DUST_PAIRS * 2) +
  RUNNER_DUST.mostRunners * RUNNER_DUST_PUFFS +
  WAVE_FLAMES_ACROSS * WAVE_FLAMES.rows +
  TRACER_CAPACITY + 1 + 1 + POWER_UP_RAYS + HELICOPTER_QUADS;

export type FireEffects = {
  mesh: Mesh;
  /** `muzzle` is the end of the gun of the soldier, and `soldierSize` how many times larger than his model he is drawn. */
  update(view: BridgeWorldView, muzzle: Vector3, soldierSize: number): void;
};

/** Tracers, muzzle flashes, fireballs, smoke, sparks and the light they throw on the road, all in one draw. */
export function createFireEffects(noise: Texture, cameraUp: Vector3, towardCamera: Vector3): FireEffects {
  const quad = new PlaneGeometry(2, 2);
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(quad.getIndex());
  geometry.setAttribute('position', quad.getAttribute('position'));
  const values = new Float32Array(CAPACITY * FLOATS_PER_QUAD);
  const buffer = new InstancedInterleavedBuffer(values, FLOATS_PER_QUAD).setUsage(DynamicDrawUsage);
  geometry.setAttribute('center', new InterleavedBufferAttribute(buffer, 3, 0));
  geometry.setAttribute('rightward', new InterleavedBufferAttribute(buffer, 3, 3));
  geometry.setAttribute('upward', new InterleavedBufferAttribute(buffer, 3, 6));
  geometry.setAttribute('style', new InterleavedBufferAttribute(buffer, 4, 9));
  const mesh = new Mesh(
    geometry,
    new ShaderMaterial({
      uniforms: { noise: { value: noise } },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: 2,
      // Colour is added in full and what is behind is dimmed by alpha: one draw can hold both light and smoke.
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;

  let count = 0;
  function add(
    kind: number, x: number, y: number, z: number, rightX: number, rightY: number, rightZ: number,
    upX: number, upY: number, upZ: number, age: number, variety: number, strength: number,
  ): void {
    let offset = count * FLOATS_PER_QUAD;
    values[offset++] = x;
    values[offset++] = y;
    values[offset++] = z;
    values[offset++] = rightX;
    values[offset++] = rightY;
    values[offset++] = rightZ;
    values[offset++] = upX;
    values[offset++] = upY;
    values[offset++] = upZ;
    values[offset++] = kind;
    values[offset++] = age;
    values[offset++] = variety;
    values[offset] = strength;
    count += 1;
  }

  /** A quad that faces the camera, turned by `angle` on the screen. */
  function addFacing(
    kind: number, x: number, y: number, z: number, size: number, angle: number,
    age: number, variety: number, strength: number,
  ): void {
    const cosine = Math.cos(angle) * size;
    const sine = Math.sin(angle) * size;
    add(kind, x, y, z, cosine, cameraUp.y * sine, cameraUp.z * sine,
      -sine, cameraUp.y * cosine, cameraUp.z * cosine, age, variety, strength);
  }

  function addOnRoad(x: number, z: number, radius: number, variety: number, strength: number): void {
    add(GROUND_GLOW, x, 0.05, z, radius, 0, 0, 0, 0, -radius, 0, variety, strength);
  }

  function addSmoke(x: number, y: number, z: number, radius: number, age: number, variety: number): void {
    for (let puff = 0; puff < SMOKES_PER_EXPLOSION; puff++) {
      const chance = fraction(variety * 71.3 + puff * 0.381);
      const angle = puff * 1.257 + variety * 9;
      const spread = radius * (0.25 + 0.85 * Math.sqrt(age)) * (0.6 + chance * 0.6);
      const puffZ = z - Math.sin(angle) * spread * 0.8;
      const size = radius * (0.5 + 0.5 * age) * (0.7 + chance * 0.6);
      addFacing(SMOKE, x + Math.cos(angle) * spread, y + 0.25 + age * 1.1 + chance * 0.4, puffZ, size, angle, age, chance, 1);
    }
  }

  function addFireballs(x: number, y: number, z: number, radius: number, age: number, variety: number): void {
    for (let ball = 0; ball < FIREBALLS_PER_EXPLOSION; ball++) {
      const chance = fraction(variety * 37.7 + ball * 0.618);
      const angle = ball * 2.4 + variety * 20;
      const spread = ball === 0 ? 0 : radius * (0.2 + 0.55 * Math.sqrt(age)) * (0.6 + chance * 0.7);
      const size = radius * (ball === 0 ? 0.95 : 0.4 + chance * 0.35) * (0.55 + 0.75 * Math.sqrt(age));
      // The balls do not burn out together.
      const ballAge = Math.min(1, age * (0.9 + chance * 0.5));
      addFacing(FIREBALL, x + Math.cos(angle) * spread, y + chance * 0.4 * radius, z - Math.sin(angle) * spread * 0.8,
        size, angle, ballAge, chance, 1);
    }
  }

  function addSparks(x: number, y: number, z: number, radius: number, age: number, variety: number): void {
    const seconds = age * EXPLOSION_SECONDS;
    for (let spark = 0; spark < SPARKS_PER_EXPLOSION; spark++) {
      const chance = fraction(variety * 53.1 + spark * 0.754);
      const angle = spark * 0.698 + variety * 30;
      const speed = (2.5 + chance * 4.5) * (0.5 + radius * 0.6);
      const velocityX = Math.cos(angle) * speed;
      const velocityZ = Math.sin(angle) * speed;
      const velocityY = 3 + chance * 4 - GRAVITY * seconds;
      const sparkY = y + (3 + chance * 4) * seconds - (GRAVITY / 2) * seconds * seconds;
      if (sparkY < 0) continue;
      // Along its flight, and as wide as possible for the camera.
      const acrossX = velocityY * towardCamera.z - velocityZ * towardCamera.y;
      const acrossY = velocityZ * towardCamera.x - velocityX * towardCamera.z;
      const acrossZ = velocityX * towardCamera.y - velocityY * towardCamera.x;
      const width = (0.05 + chance * 0.05) / (Math.hypot(acrossX, acrossY, acrossZ) + 0.001);
      const length = 0.045;
      add(SPARK, x + velocityX * seconds, sparkY, z + velocityZ * seconds,
        acrossX * width, acrossY * width, acrossZ * width,
        velocityX * length, velocityY * length, velocityZ * length, age, chance, 1);
    }
  }

  /** A rock that breaks on the road, or a charger that stops: a ring of dust that runs outward, and chips of stone. */
  function addDustBurst(x: number, z: number, radius: number, age: number, variety: number): void {
    const seconds = age * EXPLOSION_SECONDS;
    for (let puff = 0; puff < DUSTS_PER_BURST; puff++) {
      const chance = fraction(variety * 71.3 + puff * 0.381);
      const angle = (puff / DUSTS_PER_BURST) * Math.PI * 2 + variety * 9;
      const spread = radius * (0.5 + 1.5 * Math.sqrt(age)) * (0.75 + chance * 0.4);
      addFacing(DUST, x + Math.cos(angle) * spread, 0.35 + age * (0.5 + chance), z - Math.sin(angle) * spread * 0.9,
        radius * (0.55 + 0.5 * age) * (0.8 + chance * 0.5), angle, age, chance, 1);
    }
    for (let chip = 0; chip < CHIPS_PER_BURST; chip++) {
      const chance = fraction(variety * 53.1 + chip * 0.754);
      const angle = (chip / CHIPS_PER_BURST) * Math.PI * 2 + variety * 30;
      const distance = (2 + chance * 2.5) * radius * seconds;
      const chipY = 0.4 + (4 + chance * 3.5) * seconds - (GRAVITY / 2) * seconds * seconds;
      if (chipY < 0) continue;
      addFacing(STONE_CHIP, x + Math.cos(angle) * distance * 1.6, chipY, z + Math.sin(angle) * distance * 1.6,
        radius * (0.14 + chance * 0.14), angle + seconds * 9, age, chance, 1);
    }
  }

  /** A bullet on steel: a white flash, and bright sparks that fly off to all sides. */
  function addSteelSparks(x: number, y: number, z: number, radius: number, seconds: number, variety: number): void {
    const age = seconds / STEEL_SPARKS.seconds;
    if (age >= 1) return;
    addFacing(MUZZLE_FLASH, x, y, z, radius * (1.15 - age * 0.9), variety * 6, age, variety, 1 - age);
    for (let spark = 0; spark < STEEL_SPARKS.count; spark++) {
      const chance = fraction(variety * 53.1 + spark * 0.754);
      const angle = (spark / STEEL_SPARKS.count) * Math.PI * 2 + variety * 30;
      const distance = radius * (0.5 + 2.2 * Math.sqrt(age)) * (0.7 + chance * 0.6);
      const across = Math.cos(angle);
      const upward = Math.sin(angle);
      const width = 0.11 * (1 - age * 0.6);
      const length = (0.42 + chance * 0.3) * (1 - age * 0.5);
      add(STREAK, x + across * distance, y + cameraUp.y * upward * distance, z + cameraUp.z * upward * distance,
        upward * width, -cameraUp.y * across * width, -cameraUp.z * across * width,
        across * length, cameraUp.y * upward * length, cameraUp.z * upward * length, age, chance, 1);
    }
  }

  /** As behind a charger, the puffs keep their places on the road and their ages follow from where the runner is now. */
  function addRunnerDust({ count: zombieCount, kind, x, z, secondsSinceReared }: ZombieCrowdView): void {
    let runners = 0;
    for (let index = 0; index < zombieCount && runners < RUNNER_DUST.mostRunners; index++) {
      const runSeconds = secondsSinceReared[index]! - RUNNER_REAR_SECONDS;
      if (kind[index] !== RUNNER_ZOMBIE || runSeconds <= 0) continue;
      runners += 1;
      const nearest = Math.floor(z[index]! / RUNNER_DUST.spacing);
      for (let puff = 0; puff < RUNNER_DUST_PUFFS; puff++) {
        const puffZ = (nearest - puff) * RUNNER_DUST.spacing;
        const secondsAgo = (z[index]! - puffZ) / RUNNER_SPEED;
        const age = secondsAgo / RUNNER_DUST.seconds;
        if (secondsAgo > runSeconds || age >= 1) break;
        const chance = fraction((nearest - puff) * 0.618);
        addFacing(DUST, x[index]! + (chance - 0.5) * 0.9, 0.3 + age * (0.7 + chance), puffZ,
          (0.5 + 0.7 * age) * (0.8 + chance * 0.4), chance * 6, age, chance, 1);
      }
    }
  }

  function addWaveFlames({ x: middleX, frontZ, secondsSinceBlast }: BombWaveView): void {
    const radius = SOLDIER_Z - frontZ;
    if (radius < WAVE_FLAMES.leastRadius) return;
    for (let row = WAVE_FLAMES.rows - 1; row >= 0; row--) {
      const rowRadius = radius - row * 1.5;
      for (let flame = 0; flame < WAVE_FLAMES_ACROSS; flame++) {
        const chance = fraction(flame * 0.618 + row * 0.37);
        const x = WAVE_FLAMES.minX + (flame + row * 0.5) * WAVE_FLAMES.spacing;
        const aside = x - middleX;
        if (x > WAVE_FLAMES.maxX || Math.abs(aside) >= rowRadius) continue;
        const size = (row === 0 ? 1.45 : 1.15) * (0.75 + chance * 0.6);
        addFacing(FIREBALL, x, size * 0.75, SOLDIER_Z - Math.sqrt(rowRadius * rowRadius - aside * aside), size,
          chance * 6 + secondsSinceBlast * 7, 0.1 + row * 0.25 + chance * 0.2, chance, 1);
      }
    }
  }

  function addChargerDust({ act, actSeconds, x, z }: BossView): void {
    if (act === 'aiming') addScrapeDust(x, z, actSeconds);
    else if (act === 'charging') addChargeDust(x, z, 0, actSeconds * CHARGE_SPEED);
    else if (act === 'stunned') addChargeDust(x, z, actSeconds, Infinity);
  }

  /** The places of the puffs are fixed on the road and only their ages follow from where the charger is now. */
  function addChargeDust(x: number, z: number, secondsSinceStop: number, chargedLength: number): void {
    const nearest = Math.floor(z / CHARGE_DUST.spacing);
    for (let pair = 0; pair < CHARGE_DUST_PAIRS; pair++) {
      const puffZ = (nearest - pair) * CHARGE_DUST.spacing;
      const behind = z - puffZ;
      const age = (behind / CHARGE_SPEED + secondsSinceStop) / CHARGE_DUST.seconds;
      if (behind > chargedLength || age >= 1) return;
      for (const side of [-1, 1]) {
        const chance = fraction((nearest - pair) * 0.618 + side * 0.27);
        addFacing(DUST, x + side * CHARGE_DUST.aside * (0.7 + chance * 0.5 + age * 0.7), 0.5 + age * (0.6 + chance), puffZ,
          (0.65 + 0.75 * age) * (0.8 + chance * 0.4), chance * 6, age, chance, 1);
      }
    }
  }

  function addScrapeDust(x: number, z: number, actSeconds: number): void {
    for (let puff = 0; puff < SCRAPE_DUST_PUFFS; puff++) {
      const clock = actSeconds * 1.8 - puff / SCRAPE_DUST_PUFFS;
      if (clock < 0) continue;
      const age = fraction(clock);
      const chance = fraction(Math.floor(clock) * 0.37 + puff * 0.618);
      const side = puff % 2 === 0 ? 1 : -1;
      addFacing(DUST, x + side * (0.6 + chance * 0.5 + age * 0.4), 0.3 + age * 0.9, z - 0.3 - age * (1 + chance),
        0.45 + 0.5 * age, chance * 6, age, chance, 1);
    }
  }

  /** Golden light that rises around the soldier when he gains power. */
  function addPowerUpLight(x: number, z: number, growth: number, soldierSize: number): void {
    const width = soldierSize * POWER_UP_WIDTH;
    const fade = 1 - growth;
    addOnRoad(x, z, (3.6 + growth * 1.4) * width, 0.5, fade);
    for (let ray = 0; ray < POWER_UP_RAYS; ray++) {
      const chance = fraction(ray * 0.618);
      const angle = (ray / POWER_UP_RAYS) * Math.PI * 2;
      const distance = (2.2 + chance * 0.7) * width;
      const height = (0.7 + chance * 0.9) * (0.5 + growth) * width;
      add(STREAK, x + Math.cos(angle) * distance, height + growth * 2.2 * width, z + Math.sin(angle) * distance,
        0.24 * fade, 0, 0, 0, height, 0, growth, chance, 1);
    }
  }

  function addHelicopterShot({ x, z, targetX, targetZ, secondsSinceShot }: HelicopterView): void {
    const age = secondsSinceShot / HELICOPTER_SHOT_SECONDS;
    if (age >= 1) return;
    const distance = Math.hypot(targetX - x, HELICOPTER_GUN_Y, targetZ - z);
    const forwardX = (targetX - x) / distance;
    const forwardY = -HELICOPTER_GUN_Y / distance;
    const forwardZ = (targetZ - z) / distance;
    // Along its flight, and as wide as possible for the camera.
    const acrossX = forwardY * towardCamera.z - forwardZ * towardCamera.y;
    const acrossY = forwardZ * towardCamera.x - forwardX * towardCamera.z;
    const acrossZ = forwardX * towardCamera.y - forwardY * towardCamera.x;
    const acrossLength = Math.hypot(acrossX, acrossY, acrossZ) + 0.001;
    const width = HELICOPTER_STREAK.width / 2 / acrossLength;
    const length = HELICOPTER_STREAK.length / 2;
    const flight = HELICOPTER_NOSE + (distance - HELICOPTER_NOSE) * age;
    for (const side of [-1, 1]) {
      const aside = (side * 0.45) / acrossLength;
      add(STREAK, x + forwardX * flight + acrossX * aside, HELICOPTER_GUN_Y + forwardY * flight + acrossY * aside,
        z + forwardZ * flight + acrossZ * aside, acrossX * width, acrossY * width, acrossZ * width,
        forwardX * length, forwardY * length, forwardZ * length, 0, 0, 1);
    }
    addFacing(MUZZLE_FLASH, x + forwardX * HELICOPTER_NOSE, HELICOPTER_GUN_Y + forwardY * HELICOPTER_NOSE,
      z + forwardZ * HELICOPTER_NOSE, 1.3 * (1 - age * 0.6), age * 3, age, 0.4, 1 - age * 0.6);
    addOnRoad(targetX, targetZ, 1.8, 0.5, 1 - age);
    addFacing(MUZZLE_FLASH, targetX, 0.8, targetZ, 0.9 * (1 - age * 0.5), age * 5, age, 0.7, 1 - age);
  }

  const layers = [addSmoke, addFireballs, addSparks];
  return {
    mesh,
    update({ explosions, bosses, tracers, soldier, helicopter, zombies, freeze, bombWave }, muzzle, soldierSize) {
      count = 0;
      // A frozen runner stands, and its dust would hang in the air.
      if (freeze.secondsLeft === 0) addRunnerDust(zombies);
      for (const boss of bosses) {
        if (boss.isPresent && boss.kind === 'charger' && boss.fallSeconds === null) addChargerDust(boss);
      }
      // Drawn in this order: what is added later covers what came before.
      for (let slot = 0; slot < explosions.capacity; slot++) {
        const age = explosions.ageSeconds[slot]! / EXPLOSION_SECONDS;
        if (age >= 1) continue;
        const radius = explosions.radius[slot]!;
        if (explosions.look[slot] === DUST_BURST) {
          addDustBurst(explosions.x[slot]!, explosions.z[slot]!, radius, age, explosions.variety[slot]!);
          continue;
        }
        if (explosions.look[slot] === SPARK_BURST) continue;
        const fade = (1 - age) * (1 - age);
        addOnRoad(explosions.x[slot]!, explosions.z[slot]!, radius * 2.6, explosions.variety[slot]!, fade * 0.85);
      }
      for (const addPart of layers) {
        for (let slot = 0; slot < explosions.capacity; slot++) {
          const age = explosions.ageSeconds[slot]! / EXPLOSION_SECONDS;
          if (age >= 1 || explosions.look[slot] !== FIRE_BURST) continue;
          addPart(explosions.x[slot]!, explosions.y[slot]!, explosions.z[slot]!, explosions.radius[slot]!, age,
            explosions.variety[slot]!);
        }
      }
      if (bombWave.isActive) addWaveFlames(bombWave);
      for (let slot = 0; slot < explosions.capacity; slot++) {
        if (explosions.look[slot] !== SPARK_BURST) continue;
        addSteelSparks(explosions.x[slot]!, explosions.y[slot]!, explosions.z[slot]!, explosions.radius[slot]!,
          explosions.ageSeconds[slot]!, explosions.variety[slot]!);
      }
      for (let slot = 0; slot < tracers.capacity; slot++) {
        // The game starts a bullet near the soldier, where the barrel of a big gun still is.
        if (tracers.active[slot] === 0 || tracers.z[slot]! > muzzle.z) continue;
        const way = Math.min(1, (muzzle.z - tracers.z[slot]!) / TRACER_DESCENT_LENGTH);
        const y = muzzle.y + (TRACER_Y - muzzle.y) * way;
        const fall = way < 1 ? (TRACER_Y - muzzle.y) / TRACER_DESCENT_LENGTH : 0;
        const width = TRACER_WIDTH_BY_POWER.least + TRACER_WIDTH_BY_POWER.added * (tracers.power[slot]! - 1);
        add(STREAK, tracers.x[slot]!, y, tracers.z[slot]!, width / 2, 0, 0,
          0, (fall * TRACER_LENGTH) / 2, -TRACER_LENGTH / 2, 0, 0, 1);
      }
      const flashAge = soldier.secondsSinceShot / FLASH_SECONDS;
      if (flashAge < 1 && soldier.power > 0) {
        addFacing(MUZZLE_FLASH, muzzle.x, muzzle.y, muzzle.z - FLASH_AHEAD * soldierSize,
          FLASH_SIZE * soldierSize * (1 - flashAge * 0.6), 0, flashAge, 0, 1 - flashAge * 0.6);
      }
      if (helicopter.isActive) addHelicopterShot(helicopter);
      const growth = soldier.secondsSincePowerUp / POWER_UP_GLOW_SECONDS;
      if (growth < 1 && soldier.power > 0) addPowerUpLight(soldier.x, soldier.z, growth, soldierSize);
      geometry.instanceCount = count;
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, count * FLOATS_PER_QUAD);
      buffer.needsUpdate = true;
    },
  };
}

function fraction(value: number): number {
  return value - Math.floor(value);
}

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 center;
  attribute vec3 rightward;
  attribute vec3 upward;
  attribute vec4 style;
  varying vec2 vPlace;
  flat varying vec4 vStyle;
  void main() {
    vPlace = position.xy;
    vStyle = style;
    gl_Position = projectionMatrix * viewMatrix * vec4(center + rightward * position.x + upward * position.y, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D noise;
  varying vec2 vPlace;
  flat varying vec4 vStyle;

  // The colours here are the ones the screen shows, not amounts of light: they are multiplied by the coverage, and only
  // screen colours blend to a clean edge that way.
  vec3 fireColor(float heat) {
    vec3 color = mix(vec3(0.62, 0.16, 0.03), vec3(1.0, 0.45, 0.06), smoothstep(0.05, 0.3, heat));
    color = mix(color, vec3(1.0, 0.76, 0.16), smoothstep(0.28, 0.55, heat));
    return mix(color, vec3(1.0, 0.97, 0.72), smoothstep(0.55, 0.95, heat));
  }

  void main() {
    float kind = vStyle.x;
    float age = vStyle.y;
    float variety = vStyle.z;
    float strength = vStyle.w;
    float distance = length(vPlace);
    vec3 color = vec3(0.0);
    float cover = 0.0;

    if (kind < 0.5) {
      // A streak is thin at its tail and round and bright at its head.
      float along = vPlace.y * 0.5 + 0.5;
      float width = mix(0.25, 0.8, along);
      float across = abs(vPlace.x) / width;
      float body = (1.0 - smoothstep(0.35, 1.0, across)) * smoothstep(0.0, 0.3, along) * (1.0 - smoothstep(0.9, 1.0, along));
      float core = (1.0 - smoothstep(0.0, 0.55, across)) * smoothstep(0.35, 0.8, along);
      color = mix(vec3(1.0, 0.66, 0.05), vec3(1.0, 0.95, 0.45), core) * body;
      cover = body * 0.95;
    } else if (kind < 1.5) {
      float angle = atan(vPlace.y, vPlace.x);
      float star = 0.42 + 0.34 * pow(abs(cos(angle * 2.0 + variety * 6.0)), 5.0) + 0.16 * abs(cos(angle * 3.5));
      float body = 1.0 - smoothstep(star * 0.45, star, distance);
      float halo = pow(max(0.0, 1.0 - distance), 2.0);
      color = mix(vec3(1.0, 0.62, 0.08), vec3(1.0, 0.95, 0.58), body) * body + vec3(1.0, 0.50, 0.08) * halo * 0.6 * strength;
      cover = body * 0.95;
    } else if (kind < 2.5) {
      if (distance > 1.0) discard;
      vec4 cloud = texture2D(noise, vPlace * 0.2 + vec2(variety, variety * 3.7 - age * 0.12));
      float body = 0.92 - distance + (cloud.r * 0.65 + cloud.g * 0.35 - 0.5) * 1.25 - age * 0.75;
      float edge = smoothstep(0.02, 0.14, body) * (1.0 - smoothstep(0.92, 1.0, distance));
      color = fireColor(body * 0.95 + (1.0 - age) * 0.28) * edge * 1.15;
      cover = edge * 0.9;
    } else if (kind < 3.5) {
      if (distance > 1.0) discard;
      vec4 cloud = texture2D(noise, vPlace * 0.16 + vec2(variety * 2.3, variety));
      float body = 0.85 - distance + (cloud.b * 0.6 + cloud.a * 0.4 - 0.5) * 1.1 - age * 0.35;
      float edge = smoothstep(0.0, 0.42, body) * (1.0 - smoothstep(0.35, 1.0, age)) * smoothstep(0.0, 0.12, age);
      float lit = 0.68 + 0.32 * clamp(body * 1.6, 0.0, 1.0);
      color = mix(vec3(1.0, 0.93, 0.76), vec3(0.96, 0.88, 0.78), smoothstep(0.1, 0.6, age)) * lit * edge * 0.85;
      cover = edge * 0.85;
    } else if (kind < 4.5) {
      float body = 1.0 - smoothstep(0.3, 1.0, distance);
      float fade = 1.0 - smoothstep(0.55, 1.0, age);
      color = mix(vec3(1.0, 0.75, 0.22), vec3(1.0, 0.25, 0.02), age) * body * fade;
      cover = body * fade * 0.8;
    } else if (kind < 5.5) {
      float body = pow(max(0.0, 1.0 - distance), 1.8);
      color = vec3(1.0, 0.52, 0.10) * body * strength;
      cover = body * strength * 0.6;
    } else if (kind < 6.5) {
      if (distance > 1.0) discard;
      vec4 cloud = texture2D(noise, vPlace * 0.16 + vec2(variety * 2.3, variety));
      float body = 0.95 - distance + (cloud.b * 0.6 + cloud.a * 0.4 - 0.5) * 0.9 - age * 0.3;
      float edge = smoothstep(0.0, 0.3, body) * (1.0 - smoothstep(0.4, 1.0, age)) * smoothstep(0.0, 0.08, age);
      float lit = 0.72 + 0.28 * clamp(body * 1.5 + vPlace.y * 0.3, 0.0, 1.0);
      cover = edge * 0.82;
      color = vec3(0.88, 0.78, 0.62) * lit * cover;
    } else {
      // A chip of stone: a square with one lit side.
      float body = 1.0 - smoothstep(0.62, 0.7, max(abs(vPlace.x), abs(vPlace.y)));
      cover = body * (1.0 - smoothstep(0.8, 1.0, age));
      color = mix(vec3(0.30, 0.25, 0.21), vec3(0.60, 0.53, 0.45), step(0.0, vPlace.x + vPlace.y)) * cover;
    }
    gl_FragColor = vec4(color, cover);
  }
`;
