import { createSeededRandom } from './seeded-random';
import {
  applyGateEffect,
  DAMAGE_PER_SOLDIER_PER_SECOND,
  ENEMY_CHARGE_START_Y,
  otherSide,
  ROAD_WIDTH,
  soldiersPerWaveRow,
  SQUAD_LINE_Y,
  WAVE_SOLDIER_SPACING,
  type GateEffect,
  type GateSide,
  type GateSideName,
  type GatesEvent,
  type StageEvent,
  type StagePlan,
  type WaveEvent,
} from './stage-plan';

// A stage is drawn at random and then checked on arithmetic: it is kept only when the one path of right gates, aimed
// by a human, ends clearly stronger than every other path. The constants under "Calibration" make this arithmetic
// agree with the real simulation; the proof itself is in the stage-acceptance tests.

const START_SQUAD_SIZE = 10;
const FIRST_GATE_SECOND = 3.5;
const GATE_SPEED_AT_STAGE_1 = SQUAD_LINE_Y / 6;
const ENEMY_SPEED_AT_STAGE_1 = 1.9;
const FASTEST_SPEED_FACTOR = 1.5;
const FASTEST_STAGE = 25;
const FEWEST_GATE_ROWS = 4;
const MOST_GATE_ROWS = 8;
const SECONDS_BETWEEN_GATES_AT_FEWEST_ROWS = 6.8;
const SECONDS_BETWEEN_GATES_AT_MOST_ROWS = 4.2;
const LAST_TEACHING_STAGE = 2;

// The last soldiers of a wave begin their charge this long before the squad has to stand at its gate.
const WAVE_ENDS_BEFORE_GATE_SECONDS = 0.9;
const HORDE_AFTER_LAST_GATE_SECONDS = 3.6;
const BOSS_AFTER_HORDE_SECONDS = 3;
/** No gate comes after the horde, so it alone must finish a squad that was weakened at the last gate. */
const HORDE_EXTRA_LOAD = 0.1;
const HORDE_WIDTH = 6.5;
const MOST_ENEMIES_IN_WAVE = 36;
const MOST_ENEMIES_IN_HORDE = 56;

// Calibration
/** Share of the stream of fire that lands on a wave: the wave is wider than the stream and gets thinner. */
const FIRE_SHARE_ON_WAVE = 0.95;
const FIRE_SHARE_ON_HORDE = 1;
/** The horde is wide enough to be hit before the last gate, and dense enough to be hit during its charge. */
const EXTRA_FIRING_SECONDS_ON_HORDE = 2;
const CAREFUL_AIM = 0.85;
/** A right player whose aim is off all stage long, and who never raises a gate, must still beat the boss. */
const UNLUCKY_AIM = 0.83;
const PERFECT_AIM = 1;
/** In health per soldier: how gradually a wave that is too large begins to cost soldiers. */
const LEAK_WIDTH = 0.17;
/** An enemy that is not aimed at still meets the stream at the end of its charge. */
const NO_AIM = 0.05;
/** Spent on standing at the gate, crossing the road and noticing the next wave. */
const SECONDS_LOST_PER_GATE = 0.5;
const SECONDS_LOST_BEHIND_RAISABLE_GATE = 1.2;
/** The first wave is met by a player who only now begins. */
const FIRING_SECONDS_ON_FIRST_WAVE = 2.8;
/** In the slow stages the far end of the road is seen long before anyone turns to shoot at it. */
const LONGEST_FIRING_SECONDS_ON_WAVE = 4.5;
/** The horde is shot down before its last soldiers reach the charge line, and the boss gets the fire from then on. */
const HORDE_ENDS_EARLY_SECONDS = 0.6;
/** How far towards its cap a careful player raises the right gate in the time left from shooting. */
const CAREFUL_RAISE_SHARE = 0.3;
/** Most rivals are dead before the boss. The boss is then set against a rival of this share of the careful player. */
const WEAKEST_RIVAL_SHARE = 0.35;

const CLEAR_SIDE_RATIO = 1.3;
const SQUAD_FACTORS = [0.8, 1, 1.2];
// Only the horde and the boss come after the last row, so a wrong gate there has little time to grow into a loss.
const LAST_ROW_SQUAD_FACTORS = [0.8, 1, 1.4];
const PUMPING_SECONDS_TO_CAP = 2.5;
const RATIO_OVER_RIVALS_WANTED = 1.6;
const RATIO_OVER_RIVALS_LOWEST = 1.35;
const ATTEMPTS_PER_RATIO = 40_000;
const LARGEST_EXPECTED_SQUAD = 1500;
// With fewer soldiers the rounding of a divided squad decides more than the player does.
const SMALLEST_EXPECTED_SQUAD = 16;

/** What sets the difficulty of a stage. */
type StageShape = {
  gateRowCount: number;
  speedFactor: number;
  secondsBetweenGates: number;
  /** Health of a wave as a share of the damage that a careful player can put into it in time. */
  waveLoad: number;
  /** Where the boss stands between the best rival (0) and the careful player (1), on a scale of ratios. */
  bossShare: number;
  isTeaching: boolean;
};

type FightModel = { health: number; firingSeconds: number; fireShare: number };
type RowModel = { wave: FightModel; left: GateSide; right: GateSide; betterSide: GateSideName };
type StageModel = { rows: RowModel[]; horde: FightModel; bossFiringSeconds: number };

export function generateStagePlan(stageNumber: number): StagePlan {
  const stageShape = stageShapeOf(stageNumber);
  for (const wantedRatio of [RATIO_OVER_RIVALS_WANTED, RATIO_OVER_RIVALS_LOWEST]) {
    for (let attemptNumber = 0; attemptNumber < ATTEMPTS_PER_RATIO; attemptNumber += 1) {
      const nextRandom = createSeededRandom(stageNumber * 1_000_003 + attemptNumber);
      const stageModel = drawStageModel(stageShape, nextRandom);
      if (!stageModel) continue;
      const carefulPower = rightPathPower(stageModel, CAREFUL_AIM, CAREFUL_RAISE_SHARE);
      const rivalPower = Math.max(carefulPower * WEAKEST_RIVAL_SHARE, bestRivalPower(stageModel));
      if (carefulPower < rivalPower * wantedRatio) continue;
      const bossHealth = readableAmount(rivalPower * (carefulPower / rivalPower) ** stageShape.bossShare);
      if (rightPathPower(stageModel, UNLUCKY_AIM, 0) < bossHealth) continue;
      return stagePlanOf(stageNumber, stageShape, stageModel, bossHealth, nextRandom);
    }
  }
  throw new Error(`No fair stage found for stage ${stageNumber}`);
}

function stageShapeOf(stageNumber: number): StageShape {
  const isTeaching = stageNumber <= LAST_TEACHING_STAGE;
  const progress = Math.min(1, (stageNumber - 1) / (FASTEST_STAGE - 1));
  const gateRowCount = Math.min(MOST_GATE_ROWS, FEWEST_GATE_ROWS + Math.max(0, Math.floor((stageNumber - 3) / 2)));
  const rowProgress = (gateRowCount - FEWEST_GATE_ROWS) / (MOST_GATE_ROWS - FEWEST_GATE_ROWS);
  return {
    gateRowCount,
    speedFactor: 1 + (FASTEST_SPEED_FACTOR - 1) * progress,
    secondsBetweenGates:
      SECONDS_BETWEEN_GATES_AT_FEWEST_ROWS +
      (SECONDS_BETWEEN_GATES_AT_MOST_ROWS - SECONDS_BETWEEN_GATES_AT_FEWEST_ROWS) * rowProgress,
    waveLoad: isTeaching ? 0.5 : 0.56 + 0.1 * progress,
    bossShare: isTeaching ? 0.3 : 0.58 + 0.07 * progress,
    isTeaching,
  };
}

// --- Drawing a candidate ---

function drawStageModel(stageShape: StageShape, nextRandom: () => number): StageModel | null {
  const rows: RowModel[] = [];
  let expectedSquad = START_SQUAD_SIZE;
  for (const [rowIndex, drawRow] of rowDrawersOf(stageShape, nextRandom).entries()) {
    const betterSide: GateSideName = nextRandom() < 0.5 ? 'left' : 'right';
    const firingSeconds = waveFiringSeconds(stageShape, rows.at(-1), otherSide(betterSide));
    const wave = drawFight(expectedSquad, stageShape.waveLoad, firingSeconds, FIRE_SHARE_ON_WAVE, nextRandom);
    const squadAtGate = expectedSquad - soldiersLostInFight(expectedSquad, wave, CAREFUL_AIM);
    const sides = drawRow(squadAtGate, nextRandom);
    const better = gateSideOf(sides.better, sides.betterCap, squadAtGate);
    const worse = gateSideOf(sides.worse, sides.worseCap, squadAtGate);
    const isLastRow = rowIndex === stageShape.gateRowCount - 1;
    const squadFactors = isLastRow ? LAST_ROW_SQUAD_FACTORS : SQUAD_FACTORS;
    if (!isClearlyDecided(better, worse, squadAtGate, squadFactors)) return null;
    rows.push({
      wave,
      left: betterSide === 'left' ? better : worse,
      right: betterSide === 'left' ? worse : better,
      betterSide,
    });
    expectedSquad = applyGateEffect(squadAtGate, raisedTowardsCap(better, CAREFUL_RAISE_SHARE));
    if (expectedSquad < SMALLEST_EXPECTED_SQUAD || expectedSquad > LARGEST_EXPECTED_SQUAD) return null;
  }
  if (new Set(rows.map(({ betterSide }) => betterSide)).size < 2) return null;
  const horde = drawFight(
    expectedSquad,
    stageShape.waveLoad + HORDE_EXTRA_LOAD,
    Math.min(HORDE_AFTER_LAST_GATE_SECONDS, visibleSeconds(stageShape)) + EXTRA_FIRING_SECONDS_ON_HORDE,
    FIRE_SHARE_ON_HORDE,
    nextRandom,
  );
  return { rows, horde, bossFiringSeconds: BOSS_AFTER_HORDE_SECONDS + HORDE_ENDS_EARLY_SECONDS };
}

/**
 * Every stage that does not teach has a row in which the multiply side is right and a row in which it is wrong. One
 * of the two comes first, because the few soldiers of the start do not survive a loss.
 */
function rowDrawersOf({ gateRowCount, isTeaching }: StageShape, nextRandom: () => number): RowDrawer[] {
  if (isTeaching) return Array.from({ length: gateRowCount }, () => pickOne(TEACHING_ROW_DRAWERS, nextRandom));
  const [firstDrawer, laterDrawer] = nextRandom() < 0.5
    ? [drawAddOverMultiply, drawMultiplyOverAdd]
    : [drawMultiplyOverAdd, drawAddOverMultiply];
  const moreDrawers = shuffled(MORE_ROW_DRAWERS, nextRandom).slice(0, gateRowCount - 2);
  return [firstDrawer, ...shuffled([laterDrawer, ...moreDrawers], nextRandom)];
}

function drawFight(
  expectedSquad: number,
  waveLoad: number,
  firingSeconds: number,
  fireShare: number,
  nextRandom: () => number,
): FightModel {
  const damageInTime = expectedSquad * DAMAGE_PER_SOLDIER_PER_SECOND * firingSeconds * fireShare * CAREFUL_AIM;
  const health = Math.max(3, Math.round(damageInTime * waveLoad * between(0.9, 1.1, nextRandom)));
  return { health, firingSeconds, fireShare };
}

/** Until a wave begins to charge it can be hit only while it is on the road. */
function visibleSeconds({ speedFactor }: StageShape): number {
  return ENEMY_CHARGE_START_Y / (ENEMY_SPEED_AT_STAGE_1 * speedFactor);
}

function waveFiringSeconds(stageShape: StageShape, previousRow: RowModel | undefined, waveSide: GateSideName): number {
  if (!previousRow) return FIRING_SECONDS_ON_FIRST_WAVE;
  // A gate that can be raised takes the bullets meant for the wave behind it until it has passed the squad.
  const isBehindRaisableGate = previousRow[waveSide].effect.operation === 'add';
  const secondsLost = isBehindRaisableGate ? SECONDS_LOST_BEHIND_RAISABLE_GATE : SECONDS_LOST_PER_GATE;
  return Math.min(
    stageShape.secondsBetweenGates - secondsLost,
    visibleSeconds(stageShape),
    LONGEST_FIRING_SECONDS_ON_WAVE,
  );
}

/** `squad` in the drawers is the size a careful player is expected to bring to the row. */
type DrawnSides = { better: GateEffect; betterCap: number; worse: GateEffect; worseCap: number };
type RowDrawer = (squad: number, nextRandom: () => number) => DrawnSides;

function drawMultiplyOverAdd(squad: number, nextRandom: () => number): DrawnSides {
  const multiplier = nextRandom() < 0.6 ? 2 : 3;
  const share = multiplier === 2 ? between(0.25, 0.4, nextRandom) : between(0.5, 0.95, nextRandom);
  // Any higher and the multiply side is no longer clearly better for a squad smaller than expected.
  const highestCapShare = multiplier === 2 ? 0.43 : 1.04;
  return {
    ...multiplySides(multiplier),
    worse: { operation: 'add', amount: readableAmount(squad * share) },
    worseCap: squad * Math.min(highestCapShare, share + 0.15),
  };
}

function drawAddOverMultiply(squad: number, nextRandom: () => number): DrawnSides {
  const share = between(1.95, 2.3, nextRandom);
  return {
    better: { operation: 'add', amount: readableAmount(squad * share) },
    betterCap: squad * (share + 0.3),
    worse: { operation: 'multiply', amount: 2 },
    worseCap: 2,
  };
}

function drawMultiplyOverLoss(squad: number, nextRandom: () => number): DrawnSides {
  return {
    ...multiplySides(2),
    worse: { operation: 'add', amount: -readableAmount(squad * between(0.2, 0.5, nextRandom)) },
    worseCap: squad * 0.3,
  };
}

function drawAddOverSmallAdd(squad: number, nextRandom: () => number): DrawnSides {
  return {
    better: { operation: 'add', amount: readableAmount(squad * between(0.75, 1, nextRandom)) },
    betterCap: squad * 1.2,
    worse: { operation: 'add', amount: readableAmount(squad * between(0.1, 0.25, nextRandom)) },
    worseCap: squad * 0.35,
  };
}

function drawSmallLossOverDivide(squad: number, nextRandom: () => number): DrawnSides {
  const share = between(0.12, 0.26, nextRandom);
  return {
    better: { operation: 'add', amount: -readableAmount(squad * share) },
    betterCap: squad * (0.2 - share),
    worse: { operation: 'divide', amount: 2 },
    worseCap: 2,
  };
}

function drawDivideOverLargeLoss(squad: number, nextRandom: () => number): DrawnSides {
  const share = between(0.88, 1, nextRandom);
  return {
    better: { operation: 'divide', amount: 2 },
    betterCap: 2,
    worse: { operation: 'add', amount: -readableAmount(squad * share) },
    worseCap: -squad * 0.84,
  };
}

function drawAddOverDivide(squad: number, nextRandom: () => number): DrawnSides {
  return {
    better: { operation: 'add', amount: readableAmount(squad * between(0.4, 0.8, nextRandom)) },
    betterCap: squad,
    worse: { operation: 'divide', amount: 2 },
    worseCap: 2,
  };
}

function multiplySides(multiplier: number): Pick<DrawnSides, 'better' | 'betterCap'> {
  return { better: { operation: 'multiply', amount: multiplier }, betterCap: multiplier };
}

const TEACHING_ROW_DRAWERS: RowDrawer[] = [drawMultiplyOverLoss, drawAddOverDivide, drawAddOverSmallAdd];
/** Taken without repeating, so that no stage is a chain of divisions. */
const MORE_ROW_DRAWERS: RowDrawer[] = [
  drawMultiplyOverAdd,
  drawAddOverMultiply,
  drawAddOverSmallAdd,
  drawMultiplyOverLoss,
  drawSmallLossOverDivide,
  drawSmallLossOverDivide,
  drawDivideOverLargeLoss,
  drawDivideOverLargeLoss,
];

/** The same side stays better, by a clear ratio, for a squad somewhat smaller or larger than expected. */
function isClearlyDecided(
  better: GateSide,
  worse: GateSide,
  squad: number,
  squadFactors: readonly number[],
): boolean {
  return squadFactors.every((squadFactor) => {
    const squadSize = squad * squadFactor;
    const sizeAfterWorse = applyGateEffect(squadSize, raisedTowardsCap(worse, 1));
    return applyGateEffect(squadSize, better.effect) >= CLEAR_SIDE_RATIO * sizeAfterWorse;
  });
}

function gateSideOf(effect: GateEffect, cap: number, squad: number): GateSide {
  if (effect.operation !== 'add') return { effect, damagePerStep: 0, maxAmount: effect.amount };
  const maxAmount = Math.max(effect.amount, Math.floor(cap));
  const stepCount = Math.max(1, maxAmount - effect.amount);
  return {
    effect,
    damagePerStep: (squad * DAMAGE_PER_SOLDIER_PER_SECOND * PUMPING_SECONDS_TO_CAP) / stepCount,
    maxAmount,
  };
}

/** A whole number with at most two digits that are not zero: 7, 45, 120. */
function readableAmount(amount: number): number {
  const roundingUnit = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, amount))) - 1);
  return Math.max(1, Math.round(amount / roundingUnit) * roundingUnit);
}

// --- The arithmetic of a whole stage ---

/**
 * Far below what the squad can shoot in time nothing is lost, far above it everything beyond that is, and between
 * the two the curve is smooth: a few soldiers get through even when there is fire to spare.
 */
function soldiersLostInFight(squadSize: number, { health, firingSeconds, fireShare }: FightModel, aim: number): number {
  // A gate took the whole squad. The division below would give NaN, which passes every comparison unnoticed.
  if (squadSize <= 0) return health;
  const damageInTimePerSoldier = DAMAGE_PER_SOLDIER_PER_SECOND * firingSeconds * fireShare * aim;
  const excessPerSoldier = (health / squadSize - damageInTimePerSoldier) / LEAK_WIDTH;
  // The same curve far to the right, where the exponent would overflow.
  if (excessPerSoldier > 30) return squadSize * LEAK_WIDTH * excessPerSoldier;
  return squadSize * LEAK_WIDTH * Math.log1p(Math.exp(excessPerSoldier));
}

/** The largest boss that a squad of this size beats after the last gate. 0 when the squad does not get to it. */
function powerAgainstBoss({ horde, bossFiringSeconds }: StageModel, squadSize: number, aim: number): number {
  const squadAtBoss = squadSize - soldiersLostInFight(squadSize, horde, aim);
  return Math.max(0, squadAtBoss) * (1 + DAMAGE_PER_SOLDIER_PER_SECOND * bossFiringSeconds * aim);
}

/** Always the right gate. */
function rightPathPower(stageModel: StageModel, aim: number, raiseShare: number): number {
  let squadSize = START_SQUAD_SIZE;
  for (const row of stageModel.rows) {
    squadSize -= soldiersLostInFight(squadSize, row.wave, aim);
    if (squadSize <= 0) return 0;
    squadSize = applyGateEffect(squadSize, raisedTowardsCap(row[row.betterSide], raiseShare));
  }
  return powerAgainstBoss(stageModel, squadSize, aim);
}

/** The strongest end without playing right: any path with a wrong gate, or the right gates without aiming. */
function bestRivalPower(stageModel: StageModel): number {
  return Math.max(
    rightPathPower(stageModel, NO_AIM, 1),
    bestPowerWithWrongGate(stageModel, 0, START_SQUAD_SIZE, false),
  );
}

function bestPowerWithWrongGate(
  stageModel: StageModel,
  rowIndex: number,
  squadSize: number,
  hasTakenWrongGate: boolean,
): number {
  const row = stageModel.rows[rowIndex];
  if (!row) return hasTakenWrongGate ? powerAgainstBoss(stageModel, squadSize, PERFECT_AIM) : 0;
  const squadAtGate = squadSize - soldiersLostInFight(squadSize, row.wave, PERFECT_AIM);
  if (squadAtGate <= 0) return 0;
  const better = row[row.betterSide];
  const worse = row[otherSide(row.betterSide)];
  return Math.max(
    bestPowerWithWrongGate(
      stageModel,
      rowIndex + 1,
      applyGateEffect(squadAtGate, raisedTowardsCap(better, CAREFUL_RAISE_SHARE)),
      hasTakenWrongGate,
    ),
    bestPowerWithWrongGate(stageModel, rowIndex + 1, applyGateEffect(squadAtGate, raisedTowardsCap(worse, 1)), true),
  );
}

function raisedTowardsCap({ effect, maxAmount }: GateSide, raiseShare: number): GateEffect {
  return { ...effect, amount: effect.amount + Math.floor((maxAmount - effect.amount) * raiseShare) };
}

// --- Placing the candidate on the road ---

function stagePlanOf(
  stageNumber: number,
  stageShape: StageShape,
  stageModel: StageModel,
  bossHealth: number,
  nextRandom: () => number,
): StagePlan {
  const scrollSpeed = GATE_SPEED_AT_STAGE_1 * stageShape.speedFactor;
  const enemySpeed = ENEMY_SPEED_AT_STAGE_1 * stageShape.speedFactor;
  const events: StageEvent[] = [];
  let gateSecond = 0;
  for (const [rowIndex, row] of stageModel.rows.entries()) {
    gateSecond = FIRST_GATE_SECOND + rowIndex * stageShape.secondsBetweenGates;
    events.push(waveEndingAt(gateSecond - WAVE_ENDS_BEFORE_GATE_SECONDS, enemySpeed, {
      health: row.wave.health,
      mostEnemies: MOST_ENEMIES_IN_WAVE,
      centerX: oppositeCenterX(row.betterSide, nextRandom),
      width: between(3, 4, nextRandom),
    }));
    const gatesEvent: GatesEvent = {
      kind: 'gates',
      atSecond: gateSecond - SQUAD_LINE_Y / scrollSpeed,
      left: row.left,
      right: row.right,
    };
    events.push(gatesEvent);
  }
  const hordeSecond = gateSecond + HORDE_AFTER_LAST_GATE_SECONDS;
  events.push(waveEndingAt(hordeSecond, enemySpeed, {
    health: stageModel.horde.health,
    mostEnemies: MOST_ENEMIES_IN_HORDE,
    centerX: ROAD_WIDTH / 2,
    width: HORDE_WIDTH,
  }));
  events.sort((firstEvent, secondEvent) => firstEvent.atSecond - secondEvent.atSecond);
  events.push({
    kind: 'boss',
    atSecond: hordeSecond + BOSS_AFTER_HORDE_SECONDS - ENEMY_CHARGE_START_Y / enemySpeed,
    health: bossHealth,
  });
  return { stageNumber, startSquadSize: START_SQUAD_SIZE, scrollSpeed, enemySpeed, events };
}

/** The wave stands where the better gate is not, so that shooting it and taking the gate compete for the player. */
function oppositeCenterX(betterSide: GateSideName, nextRandom: () => number): number {
  const distanceFromRail = between(1.9, 2.6, nextRandom);
  return betterSide === 'left' ? ROAD_WIDTH - distanceFromRail : distanceFromRail;
}

/** `endSecond` is when the last row of the wave begins to charge. */
function waveEndingAt(
  endSecond: number,
  enemySpeed: number,
  { health, mostEnemies, centerX, width }: { health: number; mostEnemies: number; centerX: number; width: number },
): WaveEvent {
  // Not a whole number on purpose: rounding it would swing the wave between 18 and 36 soldiers, and few strong
  // soldiers are much harder to shoot in time than many weak ones.
  const enemyCount = Math.min(mostEnemies, health);
  const healthPerEnemy = health / enemyCount;
  const depth = (Math.ceil(enemyCount / soldiersPerWaveRow(width)) - 1) * WAVE_SOLDIER_SPACING;
  return {
    kind: 'wave',
    atSecond: endSecond - (ENEMY_CHARGE_START_Y + depth) / enemySpeed,
    centerX,
    width,
    enemyCount,
    healthPerEnemy,
  };
}

function between(lowest: number, highest: number, nextRandom: () => number): number {
  return lowest + (highest - lowest) * nextRandom();
}

function pickOne<Item>(items: readonly Item[], nextRandom: () => number): Item {
  const item = items[Math.floor(nextRandom() * items.length)];
  if (item === undefined) throw new Error('Nothing to pick from');
  return item;
}

function shuffled<Item>(items: readonly Item[], nextRandom: () => number): Item[] {
  return items
    .map((item) => ({ item, order: nextRandom() }))
    .sort((firstEntry, secondEntry) => firstEntry.order - secondEntry.order)
    .map(({ item }) => item);
}
