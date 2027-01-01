import { bendForward, cycle, fallingMoves, moveBody, type BossBody, type BossShape } from './boss-body';
import { BOSS_LOOK_BY_KIND } from './boss-look-by-kind';
import type { BossView } from './bridge-world-view';

const STRETCHED_HEIGHT = 1.28;
const SCALE = BOSS_LOOK_BY_KIND.brute.height / STRETCHED_HEIGHT;
/** The giant brute: a huge chest and belly with a small bald head. */
const SHAPE: BossShape = {
  figure: [SCALE, SCALE, SCALE],
  bones: {
    Abdomen: [1.42, 1.12, 1.55],
    Torso: [1.12, 1.12, 0.95],
    Head: [0.44, 0.46, 0.46],
    UpperArmL: [1, 0.86, 1],
    UpperArmR: [1, 0.86, 1],
    LowerArmL: [0.82, 0.8, 0.82],
    LowerArmR: [0.82, 0.8, 0.82],
    UpperLegL: [1.25, 1, 1.25],
    UpperLegR: [1.25, 1, 1.25],
  },
};
/** The zombie walks bent forward and hides its chest from the camera; the brute walks upright. */
const LEAN_BACK = -0.5;
const ARMS_DOWN = 0.75;
const WALK_CYCLES_PER_SECOND = 0.6;

export function poseBrute(body: BossBody, boss: BossView): void {
  if (boss.fallSeconds !== null) {
    moveBody(body, SHAPE, fallingMoves(boss.fallSeconds));
    return;
  }
  moveBody(body, SHAPE, { walk: { weight: 1, moment: cycle(boss.walkSeconds * WALK_CYCLES_PER_SECOND) } });
  const { Abdomen, UpperArmL, UpperArmR } = body.bones;
  Abdomen.rotateX(LEAN_BACK);
  // The arms of the zombie reach forward; those of the brute hang heavily at its sides.
  bendForward(UpperArmL, ARMS_DOWN);
  bendForward(UpperArmR, ARMS_DOWN);
}
