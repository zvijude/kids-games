import type { BossKind } from './bridge-scene/bridge-world-view';

/**
 * The address `?stage=4&seconds=20` asks for one frozen moment of a stage, for tools/take-scene-screenshots.mjs. With
 * `&boss=charger` every boss of the stage is of that kind; null keeps the kinds of the stage.
 */
export type BridgePictureRequest = { stageNumber: number; seconds: number; bossKind: BossKind | null };

const BOSS_KINDS: readonly BossKind[] = ['brute', 'charger', 'thrower'];

/** Null when the address asks for no picture, or for one that cannot be: then the game itself opens. */
export function readBridgePictureRequest(search: string): BridgePictureRequest | null {
  const parameters = new URLSearchParams(search);
  const stageText = parameters.get('stage');
  const secondsText = parameters.get('seconds');
  const bossText = parameters.get('boss');
  if (!stageText || !secondsText) return null;
  const stageNumber = Number(stageText);
  const seconds = Number(secondsText);
  if (!Number.isSafeInteger(stageNumber) || stageNumber < 1 || !Number.isFinite(seconds) || seconds < 0) return null;
  const bossKind = BOSS_KINDS.find((kind) => kind === bossText) ?? null;
  if (bossText !== null && bossKind === null) return null;
  return { stageNumber, seconds, bossKind };
}
