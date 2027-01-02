import { HIDDEN_FAR_Z, SOLDIER_Z } from '../bridge-scene/bridge-layout';
import type { BombWaveView, BossView } from '../bridge-scene/bridge-world-view';
import { isBossAlive } from './boss-movement';
import { STEP_SECONDS } from './game-step';

/**
 * From the soldier to the far end of the road. Killing the horde in one step instead would look like a cut, and much
 * longer than FALLEN_ZOMBIE_SECONDS the first ones would be gone before the last ones fall.
 */
export const BOMB_WAVE_SECONDS = 0.8;
/** The part of its full health that a boss loses to one bomb: it kills only a boss that has no more than this left. */
export const BOMB_BOSS_HEALTH_SHARE = 0.2;

const BOMB_WAVE_SPEED = (SOLDIER_Z - HIDDEN_FAR_Z) / BOMB_WAVE_SECONDS;

/** The bosses that the wave on the road now has hurt already: each one is hurt once. */
export type BossesHurtByWave = Set<BossView>;

export function startBombWave(wave: BombWaveView, hurtBosses: BossesHurtByWave, soldierX: number): void {
  wave.isActive = true;
  wave.x = soldierX;
  wave.frontZ = SOLDIER_Z;
  wave.secondsSinceBlast = 0;
  hurtBosses.clear();
}

/** The wave still counts in the step in which it comes to the far end, and is gone from the next one on. */
export function advanceBombWave(wave: BombWaveView): void {
  wave.secondsSinceBlast += STEP_SECONDS;
  if (!wave.isActive) return;
  if (wave.frontZ === HIDDEN_FAR_Z) wave.isActive = false;
  else wave.frontZ = Math.max(HIDDEN_FAR_Z, wave.frontZ - BOMB_WAVE_SPEED * STEP_SECONDS);
}

/** Everything nearer than the front was passed, also what came toward the wave and crossed it within one step. */
export function hasWavePassed(wave: BombWaveView, z: number): boolean {
  return wave.isActive && z >= wave.frontZ;
}

/** The living bosses that the wave passed since the last call. */
export function takeBossesPassedByWave(
  wave: BombWaveView,
  hurtBosses: BossesHurtByWave,
  bosses: readonly BossView[],
): BossView[] {
  const passed = bosses.filter((boss) => isBossAlive(boss) && !hurtBosses.has(boss) && hasWavePassed(wave, boss.z));
  for (const boss of passed) hurtBosses.add(boss);
  return passed;
}

/** Whole, since the health of a boss is a number over its head. */
export function bombDamageTo(boss: BossView): number {
  return Math.round(boss.maxHealth * BOMB_BOSS_HEALTH_SHARE);
}

/** After a loss the horde runs past, and a wave would cut into it; after a win there is nobody left for it to reach. */
export function endBombWave(wave: BombWaveView): void {
  wave.isActive = false;
}
