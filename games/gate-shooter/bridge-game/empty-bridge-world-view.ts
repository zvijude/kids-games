import { SOLDIER_Z } from '../bridge-scene/bridge-layout';
import {
  ATTACK_MARK_CAPACITY,
  BOSS_CAPACITY,
  CONTAINER_CAPACITY,
  EXPLOSION_CAPACITY,
  FALLEN_ZOMBIE_CAPACITY,
  NO_MARK,
  PANEL_CAPACITY,
  TRACER_CAPACITY,
  ZOMBIE_CAPACITY,
  type BridgeWorldView,
} from '../bridge-scene/bridge-world-view';

/** For every "seconds since" that has not happened yet. */
export const LONG_AGO_SECONDS = 1000;

export function createEmptyBridgeWorldView(): BridgeWorldView {
  return {
    soldier: {
      x: 0,
      z: SOLDIER_Z,
      power: 0,
      secondsSinceShot: LONG_AGO_SECONDS,
      speedX: 0,
      secondsSincePowerUp: LONG_AGO_SECONDS,
      secondsSincePowerLoss: LONG_AGO_SECONDS,
    },
    zombies: {
      count: 0,
      x: new Float32Array(ZOMBIE_CAPACITY),
      z: new Float32Array(ZOMBIE_CAPACITY),
      stride: new Float32Array(ZOMBIE_CAPACITY),
      variety: new Float32Array(ZOMBIE_CAPACITY),
    },
    fallenZombies: {
      capacity: FALLEN_ZOMBIE_CAPACITY,
      x: new Float32Array(FALLEN_ZOMBIE_CAPACITY),
      z: new Float32Array(FALLEN_ZOMBIE_CAPACITY),
      ageSeconds: new Float32Array(FALLEN_ZOMBIE_CAPACITY).fill(LONG_AGO_SECONDS),
      variety: new Float32Array(FALLEN_ZOMBIE_CAPACITY),
    },
    bosses: Array.from({ length: BOSS_CAPACITY }, () => ({
      isPresent: false,
      kind: 'brute' as const,
      act: 'walking' as const,
      actSeconds: 0,
      x: 0,
      z: 0,
      health: 0,
      maxHealth: 1,
      walkSeconds: 0,
      secondsSinceHit: LONG_AGO_SECONDS,
      fallSeconds: null,
    })),
    attackMarks: {
      capacity: ATTACK_MARK_CAPACITY,
      shape: new Uint8Array(ATTACK_MARK_CAPACITY).fill(NO_MARK),
      bossIndex: new Uint8Array(ATTACK_MARK_CAPACITY),
      x: new Float64Array(ATTACK_MARK_CAPACITY),
      z: new Float64Array(ATTACK_MARK_CAPACITY),
      halfWidth: new Float64Array(ATTACK_MARK_CAPACITY),
      halfLength: new Float64Array(ATTACK_MARK_CAPACITY),
      secondsSinceMarked: new Float64Array(ATTACK_MARK_CAPACITY),
      rockFromX: new Float64Array(ATTACK_MARK_CAPACITY),
      rockFromZ: new Float64Array(ATTACK_MARK_CAPACITY),
    },
    containers: Array.from({ length: CONTAINER_CAPACITY }, () => ({
      isPresent: false,
      x: 0,
      frontZ: 0,
      remainingHits: 0,
      cargo: 'minigun' as const,
      secondsSinceHit: LONG_AGO_SECONDS,
      brokenSeconds: null,
      sinkSeconds: null,
    })),
    panels: {
      capacity: PANEL_CAPACITY,
      z: new Float32Array(PANEL_CAPACITY),
      visible: new Uint8Array(PANEL_CAPACITY),
    },
    tracers: {
      capacity: TRACER_CAPACITY,
      active: new Uint8Array(TRACER_CAPACITY),
      x: new Float32Array(TRACER_CAPACITY),
      z: new Float32Array(TRACER_CAPACITY),
      power: new Uint8Array(TRACER_CAPACITY),
    },
    explosions: {
      capacity: EXPLOSION_CAPACITY,
      x: new Float32Array(EXPLOSION_CAPACITY),
      y: new Float32Array(EXPLOSION_CAPACITY),
      z: new Float32Array(EXPLOSION_CAPACITY),
      radius: new Float32Array(EXPLOSION_CAPACITY),
      ageSeconds: new Float32Array(EXPLOSION_CAPACITY).fill(LONG_AGO_SECONDS),
      variety: new Float32Array(EXPLOSION_CAPACITY),
      isDust: new Uint8Array(EXPLOSION_CAPACITY),
    },
    helicopter: { isActive: false, x: 0, z: 0, targetX: 0, targetZ: 0, secondsSinceShot: LONG_AGO_SECONDS },
  };
}
