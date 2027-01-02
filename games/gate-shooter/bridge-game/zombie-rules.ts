import {
  ARMOURED_ZOMBIE,
  RUNNER_ZOMBIE,
  type BossView,
  type ZombieKind,
} from '../bridge-scene/bridge-world-view';
import { isBossAlive } from './boss-movement';

/** Of an ordinary one, and of an armoured one under its armour: in the scale of BULLET_DAMAGE_BY_POWER. */
export const ZOMBIE_HEALTH = 4;
/** Two bullets of a soldier of power 1, 2 or 3. */
export const RUNNER_HEALTH = 9;
/**
 * How many bullets the armour takes until it falls. Counted in bullets and not in damage, so that it holds up a soldier
 * of the highest power as long as one of the lowest.
 */
export const ARMOUR_BULLETS = 4;

export function zombieHealthOf(kind: ZombieKind): number {
  return kind === RUNNER_ZOMBIE ? RUNNER_HEALTH : ZOMBIE_HEALTH;
}

export function zombieArmourOf(kind: ZombieKind): number {
  return kind === ARMOURED_ZOMBIE ? ARMOUR_BULLETS : 0;
}

/** From all but a charging one: it comes too fast to step aside from, and knocks them down. */
export function asideFromBosses(bosses: readonly BossView[], x: number, z: number): number {
  for (const boss of bosses) {
    if (!isBossAlive(boss) || boss.act === 'charging') continue;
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
