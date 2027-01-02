import {
  ATTACK_MARK_CAPACITY,
  BOSS_CAPACITY,
  CONTAINER_CAPACITY,
  EXPLOSION_CAPACITY,
  EXPLOSION_SECONDS,
  FALLEN_ARMOUR_CAPACITY,
  FALLEN_ARMOUR_SECONDS,
  FALLEN_ZOMBIE_CAPACITY,
  FALLEN_ZOMBIE_SECONDS,
  NOT_REARED,
  PANEL_CAPACITY,
  TRACER_CAPACITY,
  ZOMBIE_CAPACITY,
  type BridgeWorldView,
} from '../bridge-scene/bridge-world-view';

/**
 * Where everything that moves stood one step before the view of the simulation, slot by slot as in that view. Whatever
 * enters a slot writes its first place here too: the picture is a blend of the two, and would otherwise draw the new
 * thing flying in from where the one before it in the slot ended.
 */
export type PreviousPlaces = {
  /** How much later the view is than these places: one step of the game, and 0 until the first one. */
  secondsToView: number;
  /**
   * The same for what a freeze stops: the acts of the bosses and the ages of their marks. 0 in a step in which they
   * stand: an age that stands, drawn a part of a step back, would tremble between the frames.
   */
  enemySecondsToView: number;
  /** In the order of `view.zombies`, which changes from step to step: packed anew together with it. */
  zombieX: Float32Array;
  zombieZ: Float32Array;
  tracerZ: Float32Array;
  panelZ: Float32Array;
  bossX: Float64Array;
  bossZ: Float64Array;
  /** Blended as a place is and not as an age, since it also stands whenever a charger or a thrower stands. */
  bossWalkSeconds: Float64Array;
  containerFrontZ: Float64Array;
  helicopterX: number;
  helicopterZ: number;
  freezeSecondsLeft: number;
  bombWaveFrontZ: number;
};

export function createPreviousPlaces(): PreviousPlaces {
  return {
    secondsToView: 0,
    enemySecondsToView: 0,
    zombieX: new Float32Array(ZOMBIE_CAPACITY),
    zombieZ: new Float32Array(ZOMBIE_CAPACITY),
    tracerZ: new Float32Array(TRACER_CAPACITY),
    panelZ: new Float32Array(PANEL_CAPACITY),
    bossX: new Float64Array(BOSS_CAPACITY),
    bossZ: new Float64Array(BOSS_CAPACITY),
    bossWalkSeconds: new Float64Array(BOSS_CAPACITY),
    containerFrontZ: new Float64Array(CONTAINER_CAPACITY),
    helicopterX: 0,
    helicopterZ: 0,
    freezeSecondsLeft: 0,
    bombWaveFrontZ: 0,
  };
}

/**
 * How far the picture is on its way from the previous step, 0, to the last one, 1. The simulation leaves between minus
 * and plus half a step unspent, so the picture is always exactly half a step behind the time that passed: this constant
 * delay is what makes things advance by the length of each frame.
 */
export function blendShareOf(unspentSeconds: number, stepSeconds: number): number {
  return Math.min(1, Math.max(0, unspentSeconds / stepSeconds + 0.5));
}

export type DrawnWorld = {
  /** The same object at every call, so that the renderer knows it is still the same stage. */
  readAt(share: number, soldierX: number): BridgeWorldView;
};

/**
 * The world between its last two steps. Call it once for each simulation: it shares with the view whatever does not
 * move, and allocates nothing after that. The soldier is not blended, since he has to stand under the finger.
 */
export function createDrawnWorld(view: BridgeWorldView, previous: PreviousPlaces): DrawnWorld {
  const drawn: BridgeWorldView = {
    soldier: { ...view.soldier },
    zombies: {
      ...view.zombies,
      x: new Float32Array(ZOMBIE_CAPACITY),
      z: new Float32Array(ZOMBIE_CAPACITY),
      secondsSinceReared: new Float32Array(ZOMBIE_CAPACITY),
    },
    fallenZombies: { ...view.fallenZombies, ageSeconds: new Float32Array(FALLEN_ZOMBIE_CAPACITY) },
    fallenArmour: { ...view.fallenArmour, ageSeconds: new Float32Array(FALLEN_ARMOUR_CAPACITY) },
    bosses: view.bosses.map((boss) => ({ ...boss })),
    // A mark never moves, so only its age is its own here.
    attackMarks: { ...view.attackMarks, secondsSinceMarked: new Float64Array(ATTACK_MARK_CAPACITY) },
    containers: view.containers.map((container) => ({ ...container })),
    panels: {
      ...view.panels,
      z: new Float32Array(PANEL_CAPACITY),
      secondsSinceNumberRose: new Float32Array(PANEL_CAPACITY),
      secondsSinceShownAgain: new Float32Array(PANEL_CAPACITY),
    },
    tracers: { ...view.tracers, z: new Float32Array(TRACER_CAPACITY) },
    explosions: { ...view.explosions, ageSeconds: new Float32Array(EXPLOSION_CAPACITY) },
    helicopter: { ...view.helicopter },
    freeze: { ...view.freeze },
    bombWave: { ...view.bombWave },
    barrier: { ...view.barrier },
  };

  return {
    readAt(share, soldierX) {
      const between = (before: number, now: number): number => before + (now - before) * share;
      // What lives by its age moves with it, so the age too is the one of the moment that is drawn.
      const secondsBehind = (1 - share) * previous.secondsToView;
      const ageThen = (age: number): number => Math.max(0, age - secondsBehind);
      const enemySecondsBehind = (1 - share) * previous.enemySecondsToView;
      const enemyAgeThen = (age: number): number => Math.max(0, age - enemySecondsBehind);
      const ageThenOrNull = (age: number | null): number | null => (age === null ? null : ageThen(age));
      // An effect that has ended stands just past its last moment, and an earlier age would bring it back.
      const effectAgeThen = (age: number, wholeSeconds: number): number => (age >= wholeSeconds ? age : ageThen(age));

      const { soldier, zombies, fallenZombies, panels, tracers, explosions, helicopter, freeze, bombWave, barrier } = drawn;
      Object.assign(soldier, view.soldier);
      soldier.x = soldierX;
      soldier.secondsSinceShot = ageThen(soldier.secondsSinceShot);
      soldier.secondsSincePowerUp = ageThen(soldier.secondsSincePowerUp);
      soldier.secondsSincePowerLoss = ageThen(soldier.secondsSincePowerLoss);

      zombies.count = view.zombies.count;
      for (let index = 0; index < zombies.count; index++) {
        zombies.x[index] = between(previous.zombieX[index]!, view.zombies.x[index]!);
        zombies.z[index] = between(previous.zombieZ[index]!, view.zombies.z[index]!);
        const secondsSinceReared = view.zombies.secondsSinceReared[index]!;
        zombies.secondsSinceReared[index] =
          secondsSinceReared === NOT_REARED ? NOT_REARED : enemyAgeThen(secondsSinceReared);
      }
      for (let slot = 0; slot < FALLEN_ZOMBIE_CAPACITY; slot++) {
        fallenZombies.ageSeconds[slot] = effectAgeThen(view.fallenZombies.ageSeconds[slot]!, FALLEN_ZOMBIE_SECONDS);
      }
      for (let slot = 0; slot < FALLEN_ARMOUR_CAPACITY; slot++) {
        drawn.fallenArmour.ageSeconds[slot] = effectAgeThen(view.fallenArmour.ageSeconds[slot]!, FALLEN_ARMOUR_SECONDS);
      }
      for (let slot = 0; slot < EXPLOSION_CAPACITY; slot++) {
        explosions.ageSeconds[slot] = effectAgeThen(view.explosions.ageSeconds[slot]!, EXPLOSION_SECONDS);
      }
      for (let slot = 0; slot < TRACER_CAPACITY; slot++) {
        tracers.z[slot] = between(previous.tracerZ[slot]!, view.tracers.z[slot]!);
      }
      for (let slot = 0; slot < PANEL_CAPACITY; slot++) {
        panels.z[slot] = between(previous.panelZ[slot]!, view.panels.z[slot]!);
        panels.secondsSinceNumberRose[slot] = ageThen(view.panels.secondsSinceNumberRose[slot]!);
        panels.secondsSinceShownAgain[slot] = ageThen(view.panels.secondsSinceShownAgain[slot]!);
      }

      for (let index = 0; index < BOSS_CAPACITY; index++) {
        const boss = Object.assign(drawn.bosses[index]!, view.bosses[index]!);
        boss.x = between(previous.bossX[index]!, boss.x);
        boss.z = between(previous.bossZ[index]!, boss.z);
        boss.actSeconds = enemyAgeThen(boss.actSeconds);
        boss.walkSeconds = between(previous.bossWalkSeconds[index]!, boss.walkSeconds);
        boss.secondsSinceHit = ageThen(boss.secondsSinceHit);
        boss.fallSeconds = ageThenOrNull(boss.fallSeconds);
      }
      for (let slot = 0; slot < ATTACK_MARK_CAPACITY; slot++) {
        drawn.attackMarks.secondsSinceMarked[slot] = enemyAgeThen(view.attackMarks.secondsSinceMarked[slot]!);
      }
      for (let index = 0; index < CONTAINER_CAPACITY; index++) {
        const container = Object.assign(drawn.containers[index]!, view.containers[index]!);
        container.frontZ = between(previous.containerFrontZ[index]!, container.frontZ);
        container.secondsSinceHit = ageThen(container.secondsSinceHit);
        container.brokenSeconds = ageThenOrNull(container.brokenSeconds);
        container.sinkSeconds = ageThenOrNull(container.sinkSeconds);
      }
      Object.assign(helicopter, view.helicopter);
      helicopter.x = between(previous.helicopterX, helicopter.x);
      helicopter.z = between(previous.helicopterZ, helicopter.z);
      helicopter.secondsSinceShot = ageThen(helicopter.secondsSinceShot);
      freeze.secondsLeft = between(previous.freezeSecondsLeft, view.freeze.secondsLeft);
      Object.assign(bombWave, view.bombWave);
      bombWave.frontZ = between(previous.bombWaveFrontZ, bombWave.frontZ);
      bombWave.secondsSinceBlast = ageThen(bombWave.secondsSinceBlast);
      Object.assign(barrier, view.barrier);
      barrier.secondsSinceHit = ageThen(barrier.secondsSinceHit);
      return drawn;
    },
  };
}
