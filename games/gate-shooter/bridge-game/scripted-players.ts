import { DIVIDER_NEAR_Z, LEFT_LANE, RIGHT_LANE, SQUAD_Z } from '../bridge-scene/bridge-layout';
import { SQUAD_CAPACITY, type BossView, type BridgeWorldView, type ContainerView } from '../bridge-scene/bridge-world-view';
import { createSeededRandom } from '../seeded-random';
import {
  BULLET_RANGE,
  SHOT_INTERVAL_SECONDS,
  ZOMBIE_HITS_TO_FALL,
  ZOMBIE_RUN_SPEED,
  type BridgeSimulation,
} from './bridge-simulation';
import { BRUTE_SPEED, PANEL_SPEED } from './bridge-stage-plan';
import { formationHalfWidth } from './squad-formation';

/** Plays by calling `moveSquad` only, and looks only at what a person sees. Called once per fixed step. */
export type ScriptedPlayer = (simulation: BridgeSimulation) => void;

const STEPS_PER_SECOND = 60;
/** The player looks once in this time and moves by what was seen one look earlier. */
const REACTION_STEPS = 15;
const AIM_JITTER = 0.5;

const LEFT_LANE_MIDDLE_X = (LEFT_LANE.minX + LEFT_LANE.maxX) / 2;
const RIGHT_LANE_MIDDLE_X = (RIGHT_LANE.minX + RIGHT_LANE.maxX) / 2;

/** What a person guesses of the walking speed of the horde: a little too fast, to be on the safe side. */
const GUESSED_ZOMBIE_WALK_SPEED = 3;
/** A squad never hits with all its bullets. */
const GUESSED_HIT_SHARE = 0.65;
const PANEL_LEAD_SECONDS = 0.9;
const SPARE_SECONDS_TO_START_GROWING = 1.6;
const SPARE_SECONDS_TO_KEEP_GROWING = 0.7;
const SPARE_SECONDS_FOR_CONTAINER = 3;
/** What is farther than this does not hold the player back from growing: a bigger squad is the answer to it. */
const PLANNING_SECONDS = 9;
const PLANNING_SECONDS_FOR_BOSS = 16;

/** Reads the road: grows while panels pass and the horde leaves time for it, and otherwise aims at what is urgent. */
export function createGoodPlayer(seed: number): ScriptedPlayer {
  return createReadingPlayer(seed, true);
}

/** Takes every panel for some time, and then never leaves the left lane again but aims there as the good player does. */
export function createGrowThenFightPlayer(growSeconds: number, seed: number): ScriptedPlayer {
  const fight = createReadingPlayer(seed, false);
  let steps = 0;
  return (simulation) => {
    steps += 1;
    if (steps < growSeconds * STEPS_PER_SECOND) simulation.moveSquad(RIGHT_LANE_MIDDLE_X);
    else fight(simulation);
  };
}

export function createIdlePlayer(): ScriptedPlayer {
  return () => {};
}

export function createFixedPlacePlayer(x: number): ScriptedPlayer {
  return (simulation) => simulation.moveSquad(x);
}

export function createLaneAlternatingPlayer(secondsInLane: number): ScriptedPlayer {
  let steps = 0;
  return (simulation) => {
    const isLeftTurn = Math.floor(steps / (secondsInLane * STEPS_PER_SECOND)) % 2 === 0;
    steps += 1;
    simulation.moveSquad(isLeftTurn ? LEFT_LANE_MIDDLE_X : RIGHT_LANE_MIDDLE_X);
  };
}

export function createSweepingPlayer(secondsPerCrossing: number): ScriptedPlayer {
  let steps = 0;
  return (simulation) => {
    const crossings = steps / (secondsPerCrossing * STEPS_PER_SECOND);
    steps += 1;
    const share = Math.floor(crossings) % 2 === 0 ? crossings % 1 : 1 - (crossings % 1);
    simulation.moveSquad(LEFT_LANE.minX + share * (RIGHT_LANE.maxX - LEFT_LANE.minX));
  };
}

function createReadingPlayer(seed: number, mayGrow: boolean): ScriptedPlayer {
  const random = createSeededRandom(seed * 2654435);
  let steps = 0;
  let isGrowing = false;
  let intendedX = LEFT_LANE_MIDDLE_X;
  let nextTargetX = LEFT_LANE_MIDDLE_X;
  return (simulation) => {
    if (steps++ % REACTION_STEPS !== 0 || simulation.phase !== 'running') return;
    simulation.moveSquad(nextTargetX);
    const { view } = simulation;
    const spareSeconds = secondsToSpare(view);
    const neededSpareSeconds = isGrowing ? SPARE_SECONDS_TO_KEEP_GROWING : SPARE_SECONDS_TO_START_GROWING;
    isGrowing =
      mayGrow &&
      view.squad.count < SQUAD_CAPACITY &&
      secondsToNextPanel(view) < PANEL_LEAD_SECONDS &&
      spareSeconds > neededSpareSeconds;
    const wantedX = isGrowing ? RIGHT_LANE_MIDDLE_X : chooseAimX(view, spareSeconds);
    // A hand that is already where it wants to be rests there and does not tremble.
    if (Math.abs(wantedX - intendedX) > 0.3) {
      intendedX = wantedX;
      nextTargetX = wantedX + (random() + random() - 1) * AIM_JITTER;
    }
  };
}

function secondsToNextPanel({ panels }: BridgeWorldView): number {
  let nearestSeconds = Infinity;
  for (let slot = 0; slot < panels.capacity; slot++) {
    const seconds = (SQUAD_Z - panels.z[slot]!) / PANEL_SPEED;
    if (panels.visible[slot] === 1 && seconds > 0) nearestSeconds = Math.min(nearestSeconds, seconds);
  }
  return nearestSeconds;
}

function secondsToArrival(zombieZ: number): number {
  if (zombieZ > DIVIDER_NEAR_Z) return (SQUAD_Z - zombieZ) / ZOMBIE_RUN_SPEED;
  return (DIVIDER_NEAR_Z - zombieZ) / GUESSED_ZOMBIE_WALK_SPEED + (SQUAD_Z - DIVIDER_NEAR_Z) / ZOMBIE_RUN_SPEED;
}

/** How long the squad can do something else and still kill everything before it arrives. */
function secondsToSpare(view: BridgeWorldView): number {
  const hasMinigun = view.containers.some(({ cargo, brokenSeconds }) => cargo === 'minigun' && brokenSeconds !== null);
  const hitsPerSecond =
    ((view.squad.count * GUESSED_HIT_SHARE) / SHOT_INTERVAL_SECONDS) * (hasMinigun ? 2 : 1) +
    (view.helicopter.isActive ? 20 : 0);
  const { zombies } = view;
  const arrivals = Array.from({ length: zombies.count }, (_, index) => secondsToArrival(zombies.z[index]!));
  arrivals.sort((first, second) => first - second);
  let spareSeconds = Infinity;
  arrivals.forEach((arrivalSeconds, index) => {
    if (arrivalSeconds > PLANNING_SECONDS) return;
    spareSeconds = Math.min(spareSeconds, arrivalSeconds - ((index + 1) * ZOMBIE_HITS_TO_FALL) / hitsPerSecond);
  });
  for (const boss of view.bosses) {
    if (!isBossStanding(boss)) continue;
    const arrivalSeconds = (SQUAD_Z - boss.z) / BRUTE_SPEED;
    if (arrivalSeconds > PLANNING_SECONDS_FOR_BOSS) continue;
    const zombiesBefore = arrivals.filter((seconds) => seconds < arrivalSeconds).length;
    const hitsBefore = boss.health * 1.4 + zombiesBefore * ZOMBIE_HITS_TO_FALL;
    spareSeconds = Math.min(spareSeconds, arrivalSeconds - 2 - hitsBefore / hitsPerSecond);
  }
  return spareSeconds;
}

function isBossStanding(boss: BossView): boolean {
  return boss.isPresent && boss.fallSeconds === null;
}

function isContainerInReach(container: ContainerView): boolean {
  return (
    container.isPresent &&
    container.brokenSeconds === null &&
    container.sinkSeconds === null &&
    container.frontZ > SQUAD_Z - BULLET_RANGE
  );
}

/** The place in the left lane from which the bullets do the most about what comes first. */
function chooseAimX(view: BridgeWorldView, spareSeconds: number): number {
  const halfWidth = Math.max(0.6, formationHalfWidth(view.squad.count));
  const { zombies } = view;
  let bestX = LEFT_LANE_MIDDLE_X;
  let bestScore = 0;
  for (let x = LEFT_LANE.minX + 0.4 + halfWidth; x <= LEFT_LANE.maxX - 0.4 - halfWidth + 0.01; x += 0.4) {
    let score = 0;
    for (let index = 0; index < zombies.count; index++) {
      if (Math.abs(zombies.x[index]! - x) > halfWidth + 0.2 || zombies.z[index]! < SQUAD_Z - BULLET_RANGE) continue;
      score += Math.exp(-secondsToArrival(zombies.z[index]!) / 3);
    }
    for (const boss of view.bosses) {
      if (!isBossStanding(boss) || boss.z < SQUAD_Z - BULLET_RANGE) continue;
      const overlap = Math.max(0, 1 - Math.abs(boss.x - x) / (halfWidth + 1.35));
      score += overlap * (boss.health / 20) * Math.exp((boss.z - SQUAD_Z) / BRUTE_SPEED / 8);
    }
    for (const container of view.containers) {
      if (!isContainerInReach(container) || spareSeconds < SPARE_SECONDS_FOR_CONTAINER) continue;
      score += 8 * Math.max(0, 1 - Math.abs(container.x - x) / (halfWidth + 2.1));
    }
    if (score > bestScore) {
      bestScore = score;
      bestX = x;
    }
  }
  return bestX;
}
