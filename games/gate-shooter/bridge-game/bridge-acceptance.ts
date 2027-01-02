import { SEEN_FAR_Z } from '../bridge-scene/bridge-camera';
import { HALF_PANEL, LEFT_LANE, PANEL_X, RIGHT_LANE, RIGHTMOST_SOLDIER_X, SOLDIER_Z } from '../bridge-scene/bridge-layout';
import { HIGHEST_SOLDIER_POWER, NO_MARK, type AttackMarksView, type PanelQueueView, type ZombieCrowdView } from '../bridge-scene/bridge-world-view';
import { BridgeSimulation } from './bridge-simulation';
import {
  createBlindPanelPlayer,
  createBossOnlyPlayer,
  createFixedPlacePlayer,
  createGoodPlayer,
  createGrowThenFightPlayer,
  createIdlePlayer,
  createLaneAlternatingPlayer,
  createMarkDodgingSweeper,
  createPanelOnlyPlayer,
  createSlowChildPlayer,
  createStunnedChargerPlayer,
  createSweepingPlayer,
  LEFT_LANE_MIDDLE_X,
  type ScriptedPlayer,
} from './scripted-players';

/** The seeds that the screen picks from, so what is played is exactly what is proven here. */
export const PLAYED_SEEDS: readonly number[] = Array.from({ length: 20 }, (_, index) => index + 1);

export const LONGEST_STAGE_SECONDS = 120;

// The limits that bridge-acceptance-checks.ts holds every stage to. They are here and not there because
// tools/measure-win-rates.mjs reads them too, and cannot load a file that imports vitest.
/** Up to this stage the game still teaches, and a player who does not read the road may win too. */
export const LAST_TEACHING_STAGE = 2;
export const LOWEST_GOOD_WIN_RATE = 0.9;
export const HIGHEST_LAZY_WIN_RATE = 0.15;
/** How long a stage that the good player wins may take him. */
export const SHORTEST_WIN_SECONDS = 30;
export const LONGEST_WIN_SECONDS = 90;
/** The gate lane is not empty for most of a stage: the mean over the layouts, with the time at the highest power in it. */
export const HIGHEST_SHARE_WITHOUT_GATE = 0.5;
/** Nor for long at once while he can still grow. */
export const LONGEST_SECONDS_WITHOUT_GATE = 6;

type NamedPlayer = { name: string; create: (seed: number) => ScriptedPlayer };

export const LAZY_PLAYERS: readonly NamedPlayer[] = [
  { name: 'never touches', create: createIdlePlayer },
  ...fixedPlaces().map((x) => ({ name: `stays at ${x.toFixed(1)}`, create: () => createFixedPlacePlayer(x) })),
  ...[1.5, 3, 6].map((seconds) => ({
    name: `alternates every ${seconds} s`,
    create: () => createLaneAlternatingPlayer(seconds),
  })),
  ...[5, 10, 20, 30].map((seconds) => ({
    name: `grows ${seconds} s then fights`,
    create: (seed: number) => createGrowThenFightPlayer(seconds, seed),
  })),
  ...[3, 8].map((seconds) => ({
    name: `sweeps the whole bridge in ${seconds} s`,
    create: () => createSweepingPlayer(seconds, RIGHTMOST_SOLDIER_X),
  })),
  { name: 'sweeps the fight lane in 3 s', create: () => createSweepingPlayer(3, LEFT_LANE.maxX) },
  { name: 'sweeps the fight lane in 3 s, out of the marks', create: () => createMarkDodgingSweeper(3) },
  ...[LEFT_LANE_MIDDLE_X, PANEL_X].map((x) => ({
    name: `stays at ${x.toFixed(1)}, out of the marks`,
    create: () => createSlowChildPlayer(x),
  })),
  { name: 'comes out of the gate lane only to a stunned charger', create: createStunnedChargerPlayer },
  { name: 'comes out of the gate lane only to a boss', create: createBossOnlyPlayer },
  ...[PANEL_X - HALF_PANEL.asideX, PANEL_X + HALF_PANEL.asideX].map((x) => ({
    name: `goes through every gate at ${x.toFixed(1)} and sweeps between`,
    create: () => createBlindPanelPlayer(x, 3),
  })),
  { name: 'lives at the gates and takes the best of each', create: createPanelOnlyPlayer },
];

export type StagePlaythrough = {
  phase: 'won' | 'lost' | 'unfinished';
  lossCause: string | null;
  seconds: number;
  highestPower: number;
  /** Levels that zombies took from him, all together. */
  lostPower: number;
  powerLeft: number;
  brokenContainers: number;
  /** The part of the time in which he had the highest power, so that no gate was seen. */
  shareAtHighestPower: number;
  /** The part of the time in which no gate was in sight, for whatever reason. */
  shareWithoutGate: number;
  /** The longest time with no gate in sight while he could still grow. */
  longestSecondsWithoutGate: number;
  /** From the death of the last boss to the win; null when the stage was not won. */
  secondsFromLastBossToWin: number | null;
  /** How crowded the picture is: the zombies on the seen part of the road, counted once in each second. */
  zombiesInSight: number[];
  /** The places in the stage's list of the bosses that lived to mark an attack on the road. A brute has none. */
  attackingBosses: number[];
};

export function playBridgeStage(stageNumber: number, seed: number, player: ScriptedPlayer): StagePlaythrough {
  const simulation = new BridgeSimulation(stageNumber, seed);
  simulation.start();
  let steps = 0;
  let highestPower = 0;
  let lostPower = 0;
  let stepsAtHighestPower = 0;
  let stepsClearingRoad = 0;
  let stepsWithoutGate = 0;
  let stepsWaitingForGate = 0;
  let mostStepsWaitingForGate = 0;
  const zombiesInSight: number[] = [];
  const attackingBosses = new Set<number>();
  while (simulation.phase === 'running' && steps < LONGEST_STAGE_SECONDS * 60) {
    const powerBefore = simulation.soldierPower;
    player(simulation);
    simulation.step(1 / 60);
    highestPower = Math.max(highestPower, simulation.soldierPower);
    lostPower += Math.max(0, powerBefore - simulation.soldierPower);
    const isAtHighestPower = simulation.soldierPower === HIGHEST_SOLDIER_POWER;
    if (isAtHighestPower) stepsAtHighestPower += 1;
    const isGateSeen = isGateInSight(simulation.view.panels);
    if (!isGateSeen) stepsWithoutGate += 1;
    stepsWaitingForGate = isGateSeen || isAtHighestPower ? 0 : stepsWaitingForGate + 1;
    mostStepsWaitingForGate = Math.max(mostStepsWaitingForGate, stepsWaitingForGate);
    if (simulation.isClearingRoad) stepsClearingRoad += 1;
    if (steps % 60 === 0) zombiesInSight.push(countZombiesInSight(simulation.view.zombies));
    noteAttackingBosses(simulation.view.attackMarks, attackingBosses);
    steps += 1;
  }
  const { phase, lossCause, view } = simulation;
  return {
    phase: phase === 'won' || phase === 'lost' ? phase : 'unfinished',
    lossCause,
    seconds: steps / 60,
    highestPower,
    lostPower,
    powerLeft: simulation.soldierPower,
    brokenContainers: view.containers.filter(({ brokenSeconds }) => brokenSeconds !== null).length,
    shareAtHighestPower: stepsAtHighestPower / steps,
    shareWithoutGate: stepsWithoutGate / steps,
    longestSecondsWithoutGate: mostStepsWaitingForGate / 60,
    secondsFromLastBossToWin: phase === 'won' ? stepsClearingRoad / 60 : null,
    zombiesInSight,
    attackingBosses: [...attackingBosses].sort(),
  };
}

function noteAttackingBosses({ capacity, shape, bossIndex }: AttackMarksView, attackingBosses: Set<number>): void {
  for (let slot = 0; slot < capacity; slot++) if (shape[slot] !== NO_MARK) attackingBosses.add(bossIndex[slot]!);
}

function isGateInSight({ visible, z }: PanelQueueView): boolean {
  return z.some((gateZ, slot) => visible[slot] === 1 && gateZ > SEEN_FAR_Z && gateZ < SOLDIER_Z);
}

function countZombiesInSight({ count, z }: ZombieCrowdView): number {
  let inSight = 0;
  for (let index = 0; index < count; index++) if (z[index]! > SEEN_FAR_Z) inSight += 1;
  return inSight;
}

export function playAllSeeds(stageNumber: number, createPlayer: (seed: number) => ScriptedPlayer): StagePlaythrough[] {
  return PLAYED_SEEDS.map((seed) => playBridgeStage(stageNumber, seed, createPlayer(seed)));
}

export function winRate(playthroughs: readonly StagePlaythrough[]): number {
  return playthroughs.filter(({ phase }) => phase === 'won').length / playthroughs.length;
}

export function meanShareWithoutGate(playthroughs: readonly StagePlaythrough[]): number {
  return playthroughs.reduce((sum, { shareWithoutGate }) => sum + shareWithoutGate, 0) / playthroughs.length;
}

export function playGoodPlayer(stageNumber: number): StagePlaythrough[] {
  return playAllSeeds(stageNumber, createGoodPlayer);
}

function fixedPlaces(): number[] {
  const places: number[] = [];
  for (let x = LEFT_LANE.minX; x < RIGHT_LANE.maxX; x += 0.6)places.push(x);
  return [...places, RIGHT_LANE.maxX];
}
