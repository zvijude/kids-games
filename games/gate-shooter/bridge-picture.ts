import { BridgeSimulation } from './bridge-game/bridge-simulation';
import { createBridgeStagePlan } from './bridge-game/bridge-stage-plan';
import { STEP_SECONDS } from './bridge-game/game-step';
import { createGoodPlayer } from './bridge-game/scripted-players';
import type { PlayedStage } from './bridge-hud-state';
import type { BridgePictureRequest } from './bridge-picture-request';

const LAYOUT_SEED = 1;
const PLAYER_SEED = 1;

export type BridgePicture = PlayedStage & { simulation: BridgeSimulation };

/** Lets the good player play the stage until the asked moment. At second 0 the stage still waits for its first touch. */
export function playUntilPicture({ stageNumber, seconds, bossKind }: BridgePictureRequest): BridgePicture {
  const plan = createBridgeStagePlan(stageNumber, LAYOUT_SEED);
  const bosses = plan.bosses.map((boss) => ({ ...boss, kind: bossKind ?? boss.kind }));
  const simulation = new BridgeSimulation(stageNumber, LAYOUT_SEED, { ...plan, bosses });
  const player = createGoodPlayer(PLAYER_SEED);
  let secondsSinceEnd: number | null = null;
  if (seconds > 0) simulation.start();
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) {
    player(simulation);
    simulation.step(STEP_SECONDS);
    if (simulation.phase === 'won' || simulation.phase === 'lost') {
      secondsSinceEnd = secondsSinceEnd === null ? 0 : secondsSinceEnd + STEP_SECONDS;
    }
  }
  return { stageNumber, simulation, secondsSinceEnd };
}
