import {
  DIVIDER_NEAR_Z,
  HALF_PANEL,
  LEFT_LANE,
  LEFTMOST_SOLDIER_X,
  PANEL_X,
  SOLDIER_Z,
} from '../bridge-scene/bridge-layout';
import {
  HIGHEST_SOLDIER_POWER,
  LEFT_PANEL,
  NO_MARK,
  NOT_REARED,
  RED_PANEL,
  RUNNER_REAR_SECONDS,
  RUNNER_SPEED,
  RUNNER_ZOMBIE,
  SHOOTABLE_PANEL,
  WHOLE_PANEL,
  type BossView,
  type BridgeWorldView,
  type ContainerView,
  type ZombieKind,
} from '../bridge-scene/bridge-world-view';
import { createSeededRandom } from '../seeded-random';
import { nearestPlaceOutsideMarks } from './attack-mark-rules';
import {
  BULLET_DAMAGE_BY_POWER,
  BULLET_RANGE,
  MINIGUN_FIRE_RATE_FACTOR,
  SHOT_INTERVAL_SECONDS,
  ZOMBIE_RUN_SPEED,
  type BridgeSimulation,
} from './bridge-simulation';
import { BOSS_APPROACHES, BOSS_WALK_SPEED, PANEL_SPEED, ZOMBIE_COLUMN_COUNT, zombieColumnAt, zombieColumnX } from './bridge-stage-plan';
import { HIGHEST_SHOOTABLE_NUMBER, HITS_PER_PANEL_NUMBER } from './panel-rules';
import { RUNNER_REAR_Z } from './runner-rules';
import { zombieHealthOf } from './zombie-rules';

/** Plays by calling `moveSoldier` only, and looks only at what a person sees. Called once per fixed step. */
export type ScriptedPlayer = (simulation: BridgeSimulation) => void;

const STEPS_PER_SECOND = 60;
/** The simulation puts the soldier wherever it is told at once, so the speed of a real hand is kept here. */
const HAND_UNITS_PER_SECOND = 25;
/** The player looks once in this time and moves by what was seen one look earlier. */
const REACTION_STEPS = 15;
const AIM_JITTER = 0.5;

export const LEFT_LANE_MIDDLE_X = (LEFT_LANE.minX + LEFT_LANE.maxX) / 2;

/** What a person guesses of the walking speed of the horde: a little too fast, to be on the safe side. */
const GUESSED_ZOMBIE_WALK_SPEED = 4.5;
/** The stream misses while it moves from one column to another, and between the zombies of a thin horde. */
const GUESSED_HIT_SHARE = 0.55;
/** What the helicopter does in a second, in the damage of bullets. */
const GUESSED_HELICOPTER_DAMAGE = 14;
const PANEL_LEAD_SECONDS = 0.8;
/** To the right half he has to come through the left one, so he sets out early enough to be past it before the row comes. */
const RIGHT_HALF_LEAD_SECONDS = 1.15;
/** Where he stands for a half: well inside it, also when his hand trembles. */
const LEFT_HALF_X = PANEL_X - HALF_PANEL.asideX - 0.15;
const RIGHT_HALF_X = PANEL_X + HALF_PANEL.asideX;
/** What the horde has to leave him beyond the filling itself before he sets out to fill a shootable panel. */
const SPARE_SECONDS_FOR_FILLING = 0.5;
/** For the way to it, and for the look and the hand that come late. */
const SECONDS_EARLY_TO_FILL = 1.4;
/** How much less spare time he wants to keep while a barrier takes the hits. */
const SECONDS_RISKED_BEHIND_BARRIER = 1;
/** What holds the horde back is worth breaking also, and most of all, when the horde is near, if it takes no longer. */
const SECONDS_TO_RESCUE = 1.2;
const SPARE_SECONDS_TO_START_GROWING = 1.2;
const SPARE_SECONDS_TO_KEEP_GROWING = 0.7;
const SPARE_SECONDS_FOR_CONTAINER = 2;
/** What is farther than this does not hold the player back from growing: more power is the answer to it. */
const PLANNING_SECONDS = 9;
const PLANNING_SECONDS_FOR_BOSS = 16;
/** A bullet hits what stands at most this far aside of it. */
const STREAM_HALF_WIDTH = 0.4;
const BOSS_HALF_WIDTH_TO_AIM_AT = 1.1;
/** What a person guesses of the time that the attacks of a boss take, when all of them are still to come. */
const GUESSED_SECONDS_OF_CHARGES = 9;
const GUESSED_SECONDS_OF_VOLLEYS = 10;
/** The same from the middle of its attacks to its arrival. */
const GUESSED_SECONDS_FROM_CHARGES = 11;
const GUESSED_SECONDS_FROM_VOLLEYS = 15;
/** A person who steps out of a mark does not stop right at its edge. */
const STEP_PAST_MARK = 0.25;
/** A small child: the time from a mark on the road until he starts to move, and the speed of his hand. */
const SLOW_CHILD_REACTION_SECONDS = 0.6;
const SLOW_CHILD_UNITS_PER_SECOND = 8;

/** Moves the finger toward x by no more than a hand moves in one step. */
function moveHandToward(simulation: BridgeSimulation, x: number, unitsPerSecond = HAND_UNITS_PER_SECOND): void {
  const farthest = unitsPerSecond / STEPS_PER_SECOND;
  const distance = x - simulation.soldierTargetX;
  simulation.moveSoldier(simulation.soldierTargetX + Math.min(farthest, Math.max(-farthest, distance)));
}

/** Reads the road: takes panels while the horde leaves time for it, and otherwise aims at what is urgent. */
export function createGoodPlayer(seed: number): ScriptedPlayer {
  return createReadingPlayer(seed, { mayGrow: true, seesMarks: true, seesPanelColour: true });
}

/**
 * The good player, but for the colour of a panel: where a row has two halves he always goes to the right one. How much he
 * loses by it says how much the red panels matter.
 */
export function createColourBlindPlayer(seed: number): ScriptedPlayer {
  return createReadingPlayer(seed, { mayGrow: true, seesMarks: true, seesPanelColour: false });
}

/** The good player, but for the marks of the bosses: how much he loses by it says how much their attacks matter. */
export function createMarkIgnoringPlayer(seed: number): ScriptedPlayer {
  return createReadingPlayer(seed, { mayGrow: true, seesMarks: false, seesPanelColour: true });
}

/** Takes every panel for some time, and then never leaves the left lane again but aims there as the good player does. */
export function createGrowThenFightPlayer(growSeconds: number, seed: number): ScriptedPlayer {
  const fight = createReadingPlayer(seed, { mayGrow: false, seesMarks: true, seesPanelColour: true });
  let steps = 0;
  return (simulation) => {
    steps += 1;
    if (steps < growSeconds * STEPS_PER_SECOND) moveHandToward(simulation, PANEL_X);
    else fight(simulation);
  };
}

export function createIdlePlayer(): ScriptedPlayer {
  return () => {};
}

export function createFixedPlacePlayer(x: number): ScriptedPlayer {
  return (simulation) => moveHandToward(simulation, x);
}

export function createLaneAlternatingPlayer(secondsInLane: number): ScriptedPlayer {
  let steps = 0;
  return (simulation) => {
    const isLeftTurn = Math.floor(steps / (secondsInLane * STEPS_PER_SECOND)) % 2 === 0;
    steps += 1;
    moveHandToward(simulation, isLeftTurn ? LEFT_LANE_MIDDLE_X : PANEL_X);
  };
}

/** Goes evenly from the left edge of the bridge to `rightmostX` and back, whatever comes. */
export function createSweepingPlayer(secondsPerCrossing: number, rightmostX: number): ScriptedPlayer {
  let steps = 0;
  return (simulation) => {
    const crossings = steps / (secondsPerCrossing * STEPS_PER_SECOND);
    steps += 1;
    const share = Math.floor(crossings) % 2 === 0 ? crossings % 1 : 1 - (crossings % 1);
    moveHandToward(simulation, LEFTMOST_SOLDIER_X + share * (rightmostX - LEFTMOST_SOLDIER_X));
  };
}

/** Waits at the gates, where no charge comes, and comes out only to shoot a charger that stands stunned before him. */
export function createStunnedChargerPlayer(): ScriptedPlayer {
  return (simulation) => {
    const stunned = simulation.view.bosses.find((boss) => isBossStanding(boss) && boss.act === 'stunned');
    moveHandToward(simulation, stunned?.x ?? PANEL_X);
  };
}

/** Sees nothing but the bosses and their marks: shoots the nearest boss in reach, and waits at the gates for the next. */
export function createBossOnlyPlayer(): ScriptedPlayer {
  return (simulation) => {
    const { view } = simulation;
    const inReach = view.bosses.filter((boss) => isBossStanding(boss) && boss.z > SOLDIER_Z - BULLET_RANGE);
    const nearest = inReach.sort((first, second) => second.z - first.z)[0];
    moveHandToward(simulation, stepOutOfMarks(view, nearest?.x ?? PANEL_X));
  };
}

/** Sweeps the fight lane whatever comes, and sees only the marks. */
export function createMarkDodgingSweeper(secondsPerCrossing: number): ScriptedPlayer {
  const sweep = createSweepingPlayer(secondsPerCrossing, LEFT_LANE.maxX);
  return (simulation) => {
    const { soldierTargetX, view } = simulation;
    sweep(simulation);
    const sweptX = simulation.soldierTargetX;
    const freeX = stepOutOfMarks(view, sweptX);
    if (freeX === sweptX) return;
    simulation.moveSoldier(soldierTargetX);
    moveHandToward(simulation, freeX);
  };
}

/** Goes through every row of panels at `panelX`, whatever stands there, and sweeps the fight lane between them. */
export function createBlindPanelPlayer(panelX: number, secondsPerCrossing: number): ScriptedPlayer {
  const sweep = createSweepingPlayer(secondsPerCrossing, LEFT_LANE.maxX);
  return (simulation) => {
    const row = nextPanelRow(simulation.view);
    if (row !== undefined && row.seconds < RIGHT_HALF_LEAD_SECONDS) moveHandToward(simulation, panelX);
    else sweep(simulation);
  };
}

/** Never leaves the gate lane: fills every shootable panel, takes every blue half, and lets the horde come. */
export function createPanelOnlyPlayer(): ScriptedPlayer {
  return (simulation) => {
    const row = nextPanelRow(simulation.view);
    moveHandToward(simulation, row === undefined ? PANEL_X : placeForPanelRow(row, true));
  };
}

/** Goes to `startX` and then moves only out of the marks of the bosses, late and slowly. Every attack has to let him. */
export function createSlowChildPlayer(startX: number): ScriptedPlayer {
  let hasArrived = false;
  return (simulation) => {
    hasArrived ||= simulation.soldierTargetX === startX;
    if (!hasArrived) {
      moveHandToward(simulation, startX);
      return;
    }
    const { attackMarks, soldier } = simulation.view;
    const isMarkNoticed = attackMarks.shape.some((shape, slot) => {
      return shape !== NO_MARK && attackMarks.secondsSinceMarked[slot]! >= SLOW_CHILD_REACTION_SECONDS;
    });
    const freeX = isMarkNoticed ? nearestPlaceOutsideMarks(attackMarks, soldier.x) : null;
    if (freeX !== null) moveHandToward(simulation, freeX, SLOW_CHILD_UNITS_PER_SECOND);
  };
}

type ReadingPlayerOptions = { mayGrow: boolean; seesMarks: boolean; seesPanelColour: boolean };

function createReadingPlayer(
  seed: number,
  { mayGrow, seesMarks, seesPanelColour }: ReadingPlayerOptions,
): ScriptedPlayer {
  const random = createSeededRandom(seed * 2654435);
  let steps = 0;
  let isGrowing = false;
  let intendedX = LEFT_LANE_MIDDLE_X;
  let trembledX = LEFT_LANE_MIDDLE_X;
  let nextTargetX = LEFT_LANE_MIDDLE_X;
  let handTargetX = LEFT_LANE_MIDDLE_X;
  return (simulation) => {
    if (simulation.phase !== 'running') return;
    if (steps++ % REACTION_STEPS === 0) {
      handTargetX = nextTargetX;
      const { view } = simulation;
      const spareSeconds = secondsToSpare(view);
      const neededSpareSeconds =
        (isGrowing ? SPARE_SECONDS_TO_KEEP_GROWING : SPARE_SECONDS_TO_START_GROWING) -
        (view.barrier.strength > 0 ? SECONDS_RISKED_BEHIND_BARRIER : 0);
      const row = nextPanelRow(view);
      const panelX = row === undefined ? PANEL_X : placeForPanelRow(row, seesPanelColour);
      const isPanelDue =
        row !== undefined && row.seconds < (panelX === RIGHT_HALF_X ? RIGHT_HALF_LEAD_SECONDS : PANEL_LEAD_SECONDS);
      isGrowing =
        mayGrow &&
        view.soldier.power < HIGHEST_SOLDIER_POWER &&
        ((isPanelDue && spareSeconds > neededSpareSeconds) || isTimeToFillPanel(view, spareSeconds, isGrowing));
      const wantedX = isGrowing ? panelX : chooseAimX(view, spareSeconds, intendedX);
      // A hand that is already where it wants to be rests there and does not tremble.
      if (Math.abs(wantedX - intendedX) > 0.3) {
        intendedX = wantedX;
        trembledX = wantedX + (random() + random() - 1) * AIM_JITTER;
      }
      // The last word, over whatever he wants: he goes out of the marks and comes back when they are gone.
      nextTargetX = seesMarks ? stepOutOfMarks(view, trembledX) : trembledX;
    }
    moveHandToward(simulation, handTargetX);
  };
}

/** The nearest place to x where no mark touches him, and a little farther from the mark where that is free too. */
function stepOutOfMarks({ attackMarks }: BridgeWorldView, x: number): number {
  const freeX = nearestPlaceOutsideMarks(attackMarks, x);
  if (freeX === null || freeX === x) return x;
  const fartherX = freeX + Math.sign(freeX - x) * STEP_PAST_MARK;
  return nearestPlaceOutsideMarks(attackMarks, fartherX) === fartherX ? fartherX : freeX;
}

type PanelRow = { seconds: number; redSide: 'left' | 'right' | null };

/** The nearest row that has not come to the soldier yet. */
function nextPanelRow({ panels }: BridgeWorldView): PanelRow | undefined {
  let nearest: PanelRow | undefined;
  for (let slot = 0; slot < panels.capacity; slot++) {
    const seconds = (SOLDIER_Z - panels.z[slot]!) / PANEL_SPEED;
    if (panels.visible[slot] === 0 || seconds <= 0 || seconds > (nearest?.seconds ?? Infinity)) continue;
    if (panels.side[slot] === WHOLE_PANEL) nearest = { seconds, redSide: null };
    // Of two halves the red one tells all.
    else if (panels.kind[slot] === RED_PANEL) {
      nearest = { seconds, redSide: panels.side[slot] === LEFT_PANEL ? 'left' : 'right' };
    }
  }
  return nearest;
}

function placeForPanelRow({ redSide }: PanelRow, seesPanelColour: boolean): number {
  if (redSide === null) return PANEL_X;
  return redSide === 'right' && seesPanelColour ? LEFT_HALF_X : RIGHT_HALF_X;
}

/**
 * Whether a shootable panel is in reach that he has use for, and the horde leaves the time to fill it. He comes as late
 * as he can: until then his bullets are worth more in the fight lane.
 */
function isTimeToFillPanel(view: BridgeWorldView, spareSeconds: number, isGrowing: boolean): boolean {
  const { panels, soldier } = view;
  for (let slot = 0; slot < panels.capacity; slot++) {
    if (panels.visible[slot] === 0 || panels.kind[slot] !== SHOOTABLE_PANEL) continue;
    const seconds = (SOLDIER_Z - panels.z[slot]!) / PANEL_SPEED;
    const number = panels.number[slot]!;
    if (seconds <= 0 || seconds * PANEL_SPEED > BULLET_RANGE) continue;
    if (number === HIGHEST_SHOOTABLE_NUMBER || soldier.power + number >= HIGHEST_SOLDIER_POWER) continue;
    const hitsLeft = (HIGHEST_SHOOTABLE_NUMBER - number - panels.fillShare[slot]!) * HITS_PER_PANEL_NUMBER;
    const fillSeconds = hitsLeft / shotsPerSecond(view);
    if (seconds > fillSeconds + SECONDS_EARLY_TO_FILL) continue;
    const neededSpareSeconds = isGrowing
      ? SPARE_SECONDS_TO_KEEP_GROWING
      : Math.min(seconds, fillSeconds) + SPARE_SECONDS_FOR_FILLING;
    return spareSeconds > neededSpareSeconds;
  }
  return false;
}

/** Of a zombie of any kind, and after the freeze if there is one. */
function secondsToArrival({ zombies, freeze }: BridgeWorldView, index: number): number {
  const z = zombies.z[index]!;
  const secondsSinceReared = zombies.secondsSinceReared[index]!;
  if (zombies.kind[index] === RUNNER_ZOMBIE) {
    const distanceToRear = secondsSinceReared === NOT_REARED ? Math.max(0, RUNNER_REAR_Z - z) : 0;
    const secondsOfRearing = Math.max(0, RUNNER_REAR_SECONDS - Math.max(0, secondsSinceReared));
    const runZ = Math.max(z, RUNNER_REAR_Z);
    return (
      freeze.secondsLeft +
      distanceToRear / GUESSED_ZOMBIE_WALK_SPEED +
      secondsOfRearing +
      (SOLDIER_Z - runZ) / RUNNER_SPEED
    );
  }
  if (z > DIVIDER_NEAR_Z) return freeze.secondsLeft + (SOLDIER_Z - z) / ZOMBIE_RUN_SPEED;
  return (
    freeze.secondsLeft +
    ((DIVIDER_NEAR_Z - z) / GUESSED_ZOMBIE_WALK_SPEED + (SOLDIER_Z - DIVIDER_NEAR_Z) / ZOMBIE_RUN_SPEED)
  );
}

/** The damage that a zombie takes, its armour too: a piece of it takes a whole bullet, however strong. */
function damageToKill({ zombies, soldier }: BridgeWorldView, index: number): number {
  const armourLeft = zombies.armourLeft[index]!;
  return zombieHealthOf(zombies.kind[index] as ZombieKind) + armourLeft * BULLET_DAMAGE_BY_POWER[soldier.power]!;
}

/** As a person sees it: where the boss is and what it does now, and not how many attacks it has left. */
function secondsToBossArrival({ kind, act, z }: BossView): number {
  const walkSeconds = (SOLDIER_Z - z) / BOSS_WALK_SPEED;
  const isBeforeItsAttacks = z < BOSS_APPROACHES[kind].firstAttackZ;
  switch (kind) {
    case 'brute':
      return walkSeconds;
    case 'charger':
      if (act !== 'walking') return GUESSED_SECONDS_FROM_CHARGES;
      return walkSeconds + (isBeforeItsAttacks ? GUESSED_SECONDS_OF_CHARGES : 0);
    case 'thrower':
      // It throws on its way too; the one that stands is the one that has not set out.
      if (isBeforeItsAttacks) return walkSeconds + GUESSED_SECONDS_OF_VOLLEYS;
      return Math.min(walkSeconds, GUESSED_SECONDS_FROM_VOLLEYS);
  }
}

/** Of the one stream of bullets, when every one of them hits. What a kill leaves over flies on, so nothing is lost. */
function streamDamagePerSecond(view: BridgeWorldView): number {
  return BULLET_DAMAGE_BY_POWER[view.soldier.power]! * shotsPerSecond(view);
}

function shotsPerSecond({ containers }: BridgeWorldView): number {
  const hasMinigun = containers.some(({ cargo, brokenSeconds }) => cargo === 'minigun' && brokenSeconds !== null);
  return (hasMinigun ? MINIGUN_FIRE_RATE_FACTOR : 1) / SHOT_INTERVAL_SECONDS;
}

/** How long the soldier can do something else and still kill everything before it arrives. */
function secondsToSpare(view: BridgeWorldView): number {
  const damagePerSecond =
    streamDamagePerSecond(view) * GUESSED_HIT_SHARE + (view.helicopter.isActive ? GUESSED_HELICOPTER_DAMAGE : 0);
  const { zombies } = view;
  const arrivals = Array.from({ length: zombies.count }, (_, index) => ({
    seconds: secondsToArrival(view, index),
    damage: damageToKill(view, index),
  }));
  arrivals.sort((first, second) => first.seconds - second.seconds);
  let spareSeconds = Infinity;
  let damageSoFar = 0;
  for (const { seconds, damage } of arrivals) {
    if (seconds > PLANNING_SECONDS) break;
    damageSoFar += damage;
    spareSeconds = Math.min(spareSeconds, seconds - damageSoFar / damagePerSecond);
  }
  for (const boss of view.bosses) {
    if (!isBossStanding(boss)) continue;
    const arrivalSeconds = view.freeze.secondsLeft + secondsToBossArrival(boss);
    if (arrivalSeconds > PLANNING_SECONDS_FOR_BOSS) continue;
    const zombiesBefore = arrivals.filter(({ seconds }) => seconds < arrivalSeconds);
    const damageBefore = boss.health * 1.2 + zombiesBefore.reduce((sum, { damage }) => sum + damage, 0);
    spareSeconds = Math.min(spareSeconds, arrivalSeconds - 2 - damageBefore / damagePerSecond);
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
    container.frontZ > SOLDIER_Z - BULLET_RANGE
  );
}

/**
 * The column in which the stream does the most until the next look at the road. A bullet spends its damage on what
 * stands first in the column and flies on only through what it killed, so each column is worth what its nearest things
 * are worth, up to the damage of that time.
 */
function chooseAimX(view: BridgeWorldView, spareSeconds: number, currentX: number): number {
  const damageOfOneLook = streamDamagePerSecond(view) * (REACTION_STEPS / STEPS_PER_SECOND);
  const targetsByColumn = targetsInReach(view, spareSeconds);
  let bestX = currentX;
  let bestScore = 0;
  for (let column = 0; column < ZOMBIE_COLUMN_COUNT; column++) {
    const x = Math.max(LEFTMOST_SOLDIER_X, zombieColumnX(column));
    let damageLeft = damageOfOneLook;
    let score = 0;
    for (const { health, worthPerDamage } of targetsByColumn[column]!) {
      const damage = Math.min(damageLeft, health);
      score += damage * worthPerDamage;
      damageLeft -= damage;
      if (damageLeft <= 0) break;
    }
    // The bullets that a far column costs on the way to it.
    score *= 1 - Math.min(0.5, Math.abs(x - currentX) / HAND_UNITS_PER_SECOND);
    if (score > bestScore) {
      bestScore = score;
      bestX = x;
    }
  }
  return bestX;
}

type AimTarget = { z: number; health: number; worthPerDamage: number };

/** What the bullets of each column meet, from the nearest to the farthest. */
function targetsInReach(view: BridgeWorldView, spareSeconds: number): AimTarget[][] {
  const targetsByColumn: AimTarget[][] = Array.from({ length: ZOMBIE_COLUMN_COUNT }, () => []);
  const addToColumns = (x: number, halfWidth: number, target: AimTarget): void => {
    const lastColumn = zombieColumnAt(x + halfWidth);
    for (let column = zombieColumnAt(x - halfWidth); column <= lastColumn; column++) {
      if (Math.abs(zombieColumnX(column) - x) <= halfWidth) targetsByColumn[column]!.push(target);
    }
  };
  const { zombies } = view;
  for (let index = 0; index < zombies.count; index++) {
    const z = zombies.z[index]!;
    if (z < SOLDIER_Z - BULLET_RANGE) continue;
    const worthPerDamage = Math.exp(-secondsToArrival(view, index) / 2.5);
    addToColumns(zombies.x[index]!, STREAM_HALF_WIDTH, { z, health: damageToKill(view, index), worthPerDamage });
  }
  for (const boss of view.bosses) {
    if (!isBossStanding(boss) || boss.z < SOLDIER_Z - BULLET_RANGE) continue;
    const arrivalSeconds = view.freeze.secondsLeft + secondsToBossArrival(boss);
    // Its whole health has to be gone in time, so it is urgent long before it is near.
    const secondsToKill = boss.health / (streamDamagePerSecond(view) * GUESSED_HIT_SHARE);
    const worthPerDamage = Math.exp(-Math.max(0, arrivalSeconds - 2 - secondsToKill) / 4);
    addToColumns(boss.x, BOSS_HALF_WIDTH_TO_AIM_AT, { z: boss.z, health: boss.health, worthPerDamage });
  }
  for (const container of view.containers) {
    if (!isContainerInReach(container)) continue;
    const worthPerDamage = containerWorthPerDamage(view, container, spareSeconds);
    addToColumns(container.x, 1.8, { z: container.frontZ, health: container.remainingHits, worthPerDamage });
  }
  for (const targets of targetsByColumn) targets.sort((first, second) => second.z - first.z);
  return targetsByColumn;
}

function containerWorthPerDamage(
  view: BridgeWorldView,
  { cargo, remainingHits }: ContainerView,
  spareSeconds: number,
): number {
  if (spareSeconds >= SPARE_SECONDS_FOR_CONTAINER) return 0.5;
  const holdsHordeBack = cargo === 'freeze' || cargo === 'bomb' || cargo === 'barrier';
  return holdsHordeBack && remainingHits / streamDamagePerSecond(view) < SECONDS_TO_RESCUE ? 1 : 0;
}
