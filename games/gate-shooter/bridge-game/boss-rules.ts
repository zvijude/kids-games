import { BRIDGE_NEAR_Z } from '../bridge-scene/bridge-layout';
import { BOSS_CAPACITY } from '../bridge-scene/bridge-world-view';
import { advanceMarkAges } from './attack-mark-rules';
import { startAct, walkAhead, walkToSoldier, type BossSurroundings } from './boss-movement';
import { advanceCharger } from './charger-rules';
import { STEP_SECONDS } from './game-step';
import { advanceThrower, landRocks } from './thrower-rules';

/** What a charger and a thrower remember of their attacks: nobody sees it, so it is not in the view. */
export type BossProgress = {
  /** Charges, also the skipped ones, or volleys. */
  attacksDone: number;
  secondsSinceAttack: number;
};

const BOSS_FALL_SECONDS = 1.3;

/** One for each slot of `view.bosses`. A slot holds one boss in a stage, so nothing is ever reset. */
export function createBossProgresses(): BossProgress[] {
  return Array.from({ length: BOSS_CAPACITY }, () => ({ attacksDone: 0, secondsSinceAttack: Infinity }));
}

/**
 * While they are frozen nothing of a living boss goes on, neither its act nor its marks and rocks. The light of a hit
 * and the fall of a dead one do: the soldier still shoots.
 */
export function advanceBosses(
  surroundings: BossSurroundings,
  progresses: readonly BossProgress[],
  areFrozen: boolean,
): void {
  const { bosses, attackMarks } = surroundings.view;
  if (!areFrozen) {
    advanceMarkAges(attackMarks);
    landRocks(surroundings);
  }
  for (const [bossIndex, boss] of bosses.entries()) {
    if (!boss.isPresent) continue;
    boss.secondsSinceHit += STEP_SECONDS;
    if (boss.fallSeconds !== null) {
      boss.fallSeconds += STEP_SECONDS;
      if (boss.fallSeconds > BOSS_FALL_SECONDS) boss.isPresent = false;
      continue;
    }
    if (areFrozen) continue;
    boss.actSeconds += STEP_SECONDS;
    const { x, z } = boss;
    if (!surroundings.isRunning()) {
      if (boss.act !== 'walking') startAct(boss, 'walking');
      walkAhead(surroundings.view, boss);
    } else if (boss.kind === 'charger') {
      advanceCharger(surroundings, bossIndex, progresses[bossIndex]!);
    } else if (boss.kind === 'thrower') {
      advanceThrower(surroundings, bossIndex, progresses[bossIndex]!);
    } else {
      walkToSoldier(surroundings, boss);
    }
    if (boss.kind === 'brute' || boss.x !== x || boss.z !== z) boss.walkSeconds += STEP_SECONDS;
    if (boss.z > BRIDGE_NEAR_Z) boss.isPresent = false;
  }
}
