import { createSeededRandom } from './seeded-random';
import {
  FIXED_STEP_SECONDS,
  ShooterSimulation,
  type EnemyView,
  type GateRowView,
  type ShooterPhase,
} from './shooter-simulation';
import { generateStagePlan } from './stage-generator';
import {
  applyGateEffect,
  otherSide,
  ROAD_WIDTH,
  SQUAD_FIRE_WIDTH,
  SQUAD_LEFTMOST_X,
  SQUAD_LINE_Y,
  SQUAD_RIGHTMOST_X,
  type GateSideName,
  type StagePlan,
} from './stage-plan';

// Far beyond the longest run the rules allow: a run that reaches it is stuck, and is counted as not won.
export const LONGEST_RUN_SECONDS = 90;

const CAREFUL_RUNS = 20;
const CARELESS_RUNS = 7;
const ONE_WRONG_GATE_RUNS = 7;

const STEPS_BETWEEN_DECISIONS = 6;
// 0.25 seconds from what the player sees to the finger that moves, counted in decisions with the wait between them.
const DECISIONS_OF_REACTION_DELAY = 2;
const POSITION_ERROR = 0.4;
const DECISIONS_BETWEEN_ERRORS = 7;
const SECONDS_TO_COMMIT_TO_GATE = 0.95;
const DISTANCE_FROM_ROAD_MIDDLE_AT_GATE = 0.75;
const SECONDS_OF_THREAT = 6;
const AIM_POSITION_COUNT = 18;
// A player does not leave the group it shoots for one that is only slightly more dangerous.
const STAY_ON_AIM_BONUS = 1.2;
const SWEEP_SHORTEST_SECONDS = 1.5;
const SWEEP_LONGEST_SECONDS = 4;

/** Returns where the squad should go, or null to leave it where it is. Called ten times a second. */
export type ScriptedPlayer = (simulation: ShooterSimulation) => number | null;
export type PlayerFactory = (seed: number) => ScriptedPlayer;
export type NamedPlayer = { name: string; playerFactory: PlayerFactory };
export type RunResult = {
  /** Still 'running' when the run was stopped at LONGEST_RUN_SECONDS. */
  phase: ShooterPhase;
  elapsedSeconds: number;
  sidesTaken: GateSideName[];
};
export type StageAcceptanceReport = {
  carefulWinRate: number;
  carelessWinRates: { name: string; winRate: number }[];
  /** One for each gate row, from the first. */
  oneWrongGateWinRates: number[];
  /** Of all the left and right sequences except the right one, aiming as the careful player. */
  otherSequencesWinRate: number;
};

type SideChooser = (gateRow: GateRowView, squadSize: number, rowIndex: number) => GateSideName;

// Drawing a stage takes longer than playing it, and a stage is played hundreds of times.
const stagePlans = new Map<number, StagePlan>();

function stagePlanOf(stageNumber: number): StagePlan {
  const knownPlan = stagePlans.get(stageNumber);
  if (knownPlan) return knownPlan;
  const stagePlan = generateStagePlan(stageNumber);
  stagePlans.set(stageNumber, stagePlan);
  return stagePlan;
}

export function playStage(stageNumber: number, scriptedPlayer: ScriptedPlayer): RunResult {
  // The game itself always uses the stage number as the seed.
  const simulation = new ShooterSimulation(stagePlanOf(stageNumber), stageNumber);
  simulation.start();
  const sidesTaken: GateSideName[] = [];
  const longestRunSteps = LONGEST_RUN_SECONDS / FIXED_STEP_SECONDS;
  for (let stepIndex = 0; stepIndex < longestRunSteps && simulation.phase === 'running'; stepIndex += 1) {
    if (stepIndex % STEPS_BETWEEN_DECISIONS === 0) {
      const targetX = scriptedPlayer(simulation);
      if (targetX !== null) simulation.moveTarget(targetX);
      for (const shooterFeedback of simulation.takeFeedback()) {
        if (shooterFeedback.kind === 'gatePassed') sidesTaken.push(shooterFeedback.x < ROAD_WIDTH / 2 ? 'left' : 'right');
      }
    }
    simulation.step(FIXED_STEP_SECONDS);
  }
  return { phase: simulation.phase, elapsedSeconds: simulation.elapsedSeconds, sidesTaken };
}

export function winRate(stageNumber: number, playerFactory: PlayerFactory, runs: number): number {
  let winCount = 0;
  for (let seed = 1; seed <= runs; seed += 1) {
    if (playStage(stageNumber, playerFactory(seed)).phase === 'won') winCount += 1;
  }
  return winCount / runs;
}

export function stageAcceptanceReport(stageNumber: number): StageAcceptanceReport {
  const gateRowCount = stagePlanOf(stageNumber).events.filter(({ kind }) => kind === 'gates').length;
  return {
    carefulWinRate: winRate(stageNumber, carefulPlayer, CAREFUL_RUNS),
    carelessWinRates: CARELESS_PLAYERS.map(({ name, playerFactory }) => ({
      name,
      winRate: winRate(stageNumber, playerFactory, CARELESS_RUNS),
    })),
    oneWrongGateWinRates: Array.from({ length: gateRowCount }, (_, wrongRowIndex) =>
      winRate(stageNumber, carefulPlayerWithOneWrongGate(wrongRowIndex), ONE_WRONG_GATE_RUNS),
    ),
    otherSequencesWinRate: otherSequencesWinRate(stageNumber, gateRowCount),
  };
}

function otherSequencesWinRate(stageNumber: number, gateRowCount: number): number {
  const rightSequence = playStage(stageNumber, carefulPlayer(1)).sidesTaken.join(' ');
  const otherSequences = allSideSequences(gateRowCount).filter((sides) => sides.join(' ') !== rightSequence);
  const winCount = otherSequences.filter(
    (sides) => playStage(stageNumber, fixedSidesPlayer(sides)(1)).phase === 'won',
  ).length;
  return winCount / otherSequences.length;
}

// --- The players ---

export const carefulPlayer: PlayerFactory = (seed) => aimingPlayer(betterSide, seed);

/** Plays as the careful player but takes the worse side of one row. */
export function carefulPlayerWithOneWrongGate(wrongRowIndex: number): PlayerFactory {
  return (seed) =>
    aimingPlayer((gateRow, squadSize, rowIndex) => {
      const side = betterSide(gateRow, squadSize);
      return rowIndex === wrongRowIndex ? otherSide(side) : side;
    }, seed);
}

/** Aims as the careful player and takes the given sides, whatever is written on the gates. */
export function fixedSidesPlayer(sides: readonly GateSideName[]): PlayerFactory {
  return (seed) => aimingPlayer((_gateRow, _squadSize, rowIndex) => sides[rowIndex] ?? 'left', seed);
}

export function allSideSequences(rowCount: number): GateSideName[][] {
  return Array.from({ length: 2 ** rowCount }, (_, sequenceNumber) =>
    Array.from({ length: rowCount }, (_, rowIndex) => ((sequenceNumber >> rowIndex) & 1 ? 'right' : 'left')),
  );
}

/** What a player tries without thinking about the stage. */
export const CARELESS_PLAYERS: NamedPlayer[] = [
  { name: 'never moves', playerFactory: () => () => null },
  { name: 'holds left', playerFactory: () => () => ROAD_WIDTH / 4 },
  { name: 'holds right', playerFactory: () => () => (ROAD_WIDTH * 3) / 4 },
  { name: 'always takes the multiply side', playerFactory: (seed) => aimingPlayer(multiplySide, seed) },
  { name: 'sweeps left and right', playerFactory: sweepingPlayer },
  { name: 'right gates, never aims', playerFactory: (seed) => gateWatchingPlayer(betterSide, seed) },
  { name: 'only pumps gates', playerFactory: (seed) => gateWatchingPlayer(raisableSide, seed) },
];

function betterSide(gateRow: GateRowView, squadSize: number): GateSideName {
  return applyGateEffect(squadSize, gateRow.left) >= applyGateEffect(squadSize, gateRow.right) ? 'left' : 'right';
}

function multiplySide(gateRow: GateRowView, squadSize: number): GateSideName {
  const isLeftMultiply = gateRow.left.operation === 'multiply';
  const isRightMultiply = gateRow.right.operation === 'multiply';
  if (isLeftMultiply === isRightMultiply) return betterSide(gateRow, squadSize);
  return isLeftMultiply ? 'left' : 'right';
}

function raisableSide(gateRow: GateRowView, squadSize: number): GateSideName {
  const isLeftAdd = gateRow.left.operation === 'add';
  const isRightAdd = gateRow.right.operation === 'add';
  if (isLeftAdd === isRightAdd) return betterSide(gateRow, squadSize);
  return isLeftAdd ? 'left' : 'right';
}

/** Shoots the most dangerous group, raises the chosen gate when nothing threatens, and stands at the gate in time. */
function aimingPlayer(chooseSide: SideChooser, seed: number): ScriptedPlayer {
  let previousAimX = ROAD_WIDTH / 2;
  return withHumanHand((simulation) => {
    const gateRow = nextGateRow(simulation);
    const side = gateRow && chooseSide(gateRow, simulation.squadSize, passedGateRowCount(simulation));
    const secondsToGate = gateRow ? (SQUAD_LINE_Y - gateRow.y) / simulation.stagePlan.scrollSpeed : Infinity;
    const isAtGate = side !== null && secondsToGate < SECONDS_TO_COMMIT_TO_GATE;
    const [lowestX, highestX] = isAtGate ? positionsInFrontOf(side) : [SQUAD_LEFTMOST_X, SQUAD_RIGHTMOST_X];
    const aimX = mostDangerousX(simulation, lowestX, highestX, previousAimX);
    const targetX = aimX ?? (side ? sideMiddle(side) : ROAD_WIDTH / 2);
    previousAimX = targetX;
    return targetX;
  }, seed);
}

/** Stands in front of the chosen side of the next row all the time, and so raises it. */
function gateWatchingPlayer(chooseSide: SideChooser, seed: number): ScriptedPlayer {
  return withHumanHand((simulation) => {
    const gateRow = nextGateRow(simulation);
    return gateRow ? sideMiddle(chooseSide(gateRow, simulation.squadSize, passedGateRowCount(simulation))) : null;
  }, seed);
}

function sweepingPlayer(seed: number): ScriptedPlayer {
  const nextRandom = createSeededRandom(seed);
  const sweepSeconds = SWEEP_SHORTEST_SECONDS + nextRandom() * (SWEEP_LONGEST_SECONDS - SWEEP_SHORTEST_SECONDS);
  const startAngle = nextRandom() * 2 * Math.PI;
  return ({ elapsedSeconds }) => {
    const angle = startAngle + (elapsedSeconds / sweepSeconds) * 2 * Math.PI;
    return ROAD_WIDTH / 2 + (Math.sin(angle) * (SQUAD_RIGHTMOST_X - SQUAD_LEFTMOST_X)) / 2;
  };
}

/** A finger acts on what was seen a moment ago, and does not stop exactly where it was meant to. */
function withHumanHand(chooseTargetX: ScriptedPlayer, seed: number): ScriptedPlayer {
  const nextRandom = createSeededRandom(seed);
  const plannedTargets: (number | null)[] = Array.from({ length: DECISIONS_OF_REACTION_DELAY }, () => null);
  let decisionCount = 0;
  let positionError = 0;
  return (simulation) => {
    if (decisionCount % DECISIONS_BETWEEN_ERRORS === 0) positionError = (nextRandom() * 2 - 1) * POSITION_ERROR;
    decisionCount += 1;
    plannedTargets.push(chooseTargetX(simulation));
    const targetX = plannedTargets.shift() ?? null;
    return targetX === null ? null : targetX + positionError;
  };
}

// --- What a player sees ---

function nextGateRow(simulation: ShooterSimulation): GateRowView | null {
  return simulation.gateRows().find(({ takenSide }) => takenSide === null) ?? null;
}

function passedGateRowCount({ stagePlan, elapsedSeconds }: ShooterSimulation): number {
  const secondsOnRoad = SQUAD_LINE_Y / stagePlan.scrollSpeed;
  return stagePlan.events.filter(({ kind, atSecond }) => kind === 'gates' && atSecond + secondsOnRoad <= elapsedSeconds)
    .length;
}

function sideMiddle(side: GateSideName): number {
  return side === 'left' ? ROAD_WIDTH / 4 : (ROAD_WIDTH * 3) / 4;
}

function positionsInFrontOf(side: GateSideName): [number, number] {
  return side === 'left'
    ? [SQUAD_LEFTMOST_X, ROAD_WIDTH / 2 - DISTANCE_FROM_ROAD_MIDDLE_AT_GATE]
    : [ROAD_WIDTH / 2 + DISTANCE_FROM_ROAD_MIDDLE_AT_GATE, SQUAD_RIGHTMOST_X];
}

/** Null when there is nothing to shoot at from these positions. */
function mostDangerousX(
  simulation: ShooterSimulation,
  lowestX: number,
  highestX: number,
  previousAimX: number,
): number | null {
  const enemies = simulation.enemies();
  if (enemies.length === 0) return null;
  const gateRow = nextGateRow(simulation);
  const { enemySpeed } = simulation.stagePlan;
  let bestX: number | null = null;
  let bestDanger = 0;
  for (let positionIndex = 0; positionIndex < AIM_POSITION_COUNT; positionIndex += 1) {
    const x = lowestX + ((highestX - lowestX) * positionIndex) / (AIM_POSITION_COUNT - 1);
    let danger = 0;
    for (const enemy of enemies) {
      const isInStream = Math.abs(enemy.x - x) <= SQUAD_FIRE_WIDTH / 2;
      if (isInStream && !isBehindRaisableGate(enemy, gateRow)) danger += dangerOf(enemy, enemySpeed);
    }
    if (Math.abs(x - previousAimX) < SQUAD_FIRE_WIDTH / 4) danger *= STAY_ON_AIM_BONUS;
    if (danger > bestDanger) {
      bestDanger = danger;
      bestX = x;
    }
  }
  return bestX;
}

function dangerOf({ y, kind }: EnemyView, enemySpeed: number): number {
  const secondsToSquad = Math.max(0, (SQUAD_LINE_Y - y) / enemySpeed);
  if (secondsToSquad > SECONDS_OF_THREAT) return 0;
  // The boss is one body as wide as a few soldiers: it gets the fire when no group of soldiers is nearer.
  return (kind === 'boss' ? 4 : 1) / (secondsToSquad + 0.3) ** 2;
}

/** A gate that can be raised takes the bullets meant for what comes behind it. */
function isBehindRaisableGate(enemy: EnemyView, gateRow: GateRowView | null): boolean {
  if (!gateRow || gateRow.y < enemy.y) return false;
  const gateEffect = enemy.x < ROAD_WIDTH / 2 ? gateRow.left : gateRow.right;
  return gateEffect.operation === 'add';
}
