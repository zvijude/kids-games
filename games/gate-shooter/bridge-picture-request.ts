/** The address `?stage=4&seconds=20` asks for one frozen moment of a stage, for tools/take-scene-screenshots.mjs. */
export type BridgePictureRequest = { stageNumber: number; seconds: number };

/** Null when the address asks for no picture, or for one that cannot be: then the game itself opens. */
export function readBridgePictureRequest(search: string): BridgePictureRequest | null {
  const parameters = new URLSearchParams(search);
  const stageText = parameters.get('stage');
  const secondsText = parameters.get('seconds');
  if (!stageText || !secondsText) return null;
  const stageNumber = Number(stageText);
  const seconds = Number(secondsText);
  if (!Number.isSafeInteger(stageNumber) || stageNumber < 1 || !Number.isFinite(seconds) || seconds < 0) return null;
  return { stageNumber, seconds };
}
