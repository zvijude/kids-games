// Finds the seconds to give to take-scene-screenshots.mjs: when each thing of a stage is first seen well.
//
//   node games/gate-shooter/tools/find-picture-moments.mjs [options]
//     --stages=4-10        the stages to play (default: every row of STAGE_STRENGTHS)
//     --seed=1             another layout and player (default: 1, the only one that the pictures show)
//
// It plays exactly as bridge-picture.ts plays, so a second printed here is the same moment there. What breaks, falls,
// is worn or is taken is printed at the moment it begins, so its effect is best seen 0.1 to 0.5 s later.
import { bundleBridgeGame } from './load-bridge-game.mjs';
import { readNumberList, readStageNumbers, readToolOptions } from './read-tool-options.mjs';

/** Near enough to fill a part of the picture and not yet under the soldier. */
const NEAR_Z = -20;
/** A mark is seen for about a second and a half. */
const MARK_SECONDS = 1;

const options = readToolOptions(process.argv.slice(2), ['stages', 'seed']);
const game = await import(await bundleBridgeGame());
const stageNumbers = readStageNumbers(options.get('stages'), game.STAGE_STRENGTHS.length);
const [seed] = readNumberList(options.get('seed') ?? '1');

/** A kind that is missing here is printed by its number. */
const ZOMBIE_NAMES = new Map([
  [game.ORDINARY_ZOMBIE, 'ordinary zombie'],
  [game.ARMOURED_ZOMBIE, 'armoured zombie'],
  [game.RUNNER_ZOMBIE, 'runner'],
]);
const PANEL_NAMES = new Map([
  [game.PLUS_PANEL, '"+1" panel'],
  [game.RED_PANEL, 'red panel'],
  [game.SHOOTABLE_PANEL, 'shootable panel'],
]);
const inReachZ = game.SOLDIER_Z - game.BULLET_RANGE;

for (const stageNumber of stageNumbers) {
  console.log(`stage ${stageNumber}`);
  for (const { seconds, text } of findMoments(stageNumber)) console.log(`  ${seconds.toFixed(2).padStart(6)}  ${text}`);
}

function findMoments(stageNumber) {
  const simulation = new game.BridgeSimulation(stageNumber, seed);
  const player = game.createGoodPlayer(seed);
  const { view } = simulation;
  const moments = new Map();
  let seconds = 0;
  const note = (name, detail = '') => {
    if (!moments.has(name)) moments.set(name, { seconds, text: name + detail });
  };
  let largestHorde = { seconds: 0, count: 0 };
  simulation.start();
  for (let step = 1; simulation.phase === 'running' && step < game.LONGEST_STAGE_SECONDS / game.STEP_SECONDS; step++) {
    const visibleBefore = view.panels.visible.slice();
    const barrierBefore = view.barrier.strength;
    player(simulation);
    simulation.step(game.STEP_SECONDS);
    seconds = step * game.STEP_SECONDS;
    if (view.zombies.count > largestHorde.count) largestHorde = { seconds, count: view.zombies.count };
    noteZombies(view, note);
    noteBosses(view, note);
    noteContainers(view, note);
    notePanels(view, visibleBefore, note);
    if (view.barrier.strength < barrierBefore) note(view.barrier.strength === 0 ? 'barrier falls' : 'barrier worn');
    if (simulation.isClearingRoad) note('last boss falls', `, ${view.zombies.count} zombies left`);
  }
  note(`end: ${simulation.phase}`, simulation.lossCause === null ? '' : ` (${simulation.lossCause})`);
  const horde = { seconds: largestHorde.seconds, text: `largest horde: ${largestHorde.count} zombies` };
  return [...moments.values(), horde].sort((first, second) => first.seconds - second.seconds);
}

function noteZombies({ zombies, fallenArmour }, note) {
  for (let index = 0; index < zombies.count; index++) {
    const kind = zombies.kind[index];
    if (zombies.z[index] > NEAR_Z) note(`${ZOMBIE_NAMES.get(kind) ?? `zombie of kind ${kind}`} near`);
    const armourLeft = zombies.armourLeft[index];
    if (armourLeft > 0 && armourLeft < game.zombieArmourOf(kind)) note('armour hit');
    const secondsSinceReared = zombies.secondsSinceReared[index];
    if (secondsSinceReared >= 0) note('runner rears');
    if (secondsSinceReared > game.RUNNER_REAR_SECONDS) note('runner runs');
  }
  if (fallenArmour.ageSeconds.some((age) => age < game.FALLEN_ARMOUR_SECONDS)) note('armour falls');
}

function noteBosses({ bosses, attackMarks, zombies }, note) {
  for (const boss of bosses) {
    if (!boss.isPresent || boss.fallSeconds !== null) continue;
    if (boss.z > NEAR_Z) note(`boss ${boss.kind} near`);
    if (boss.act !== 'walking') note(`boss ${boss.kind} ${boss.act}`);
  }
  for (let slot = 0; slot < attackMarks.capacity; slot++) {
    if (attackMarks.shape[slot] === game.NO_MARK || attackMarks.secondsSinceMarked[slot] < MARK_SECONDS) continue;
    const zombiesInReach = zombies.z.subarray(0, zombies.count).filter((z) => z > inReachZ).length;
    const { kind } = bosses[attackMarks.bossIndex[slot]];
    note(`boss ${kind} mark on the road`, `, ${zombiesInReach} zombies within ${game.BULLET_RANGE} units`);
  }
}

function noteContainers({ containers }, note) {
  for (const { isPresent, cargo, frontZ, secondsSinceHit, brokenSeconds, sinkSeconds } of containers) {
    if (!isPresent) continue;
    // The bullets start before the soldier, so the first ones hit a little beyond their range.
    const isInReach = frontZ > inReachZ || secondsSinceHit < game.STEP_SECONDS;
    if (brokenSeconds !== null) note(`${cargo} breaks`);
    else if (isInReach && sinkSeconds === null) note(`${cargo} in reach`);
  }
}

function notePanels({ panels, soldier }, visibleBefore, note) {
  const soldierSide = soldier.x >= game.PANEL_X ? game.RIGHT_PANEL : game.LEFT_PANEL;
  for (let slot = 0; slot < panels.capacity; slot++) {
    const name = PANEL_NAMES.get(panels.kind[slot]) ?? `panel of kind ${panels.kind[slot]}`;
    if (panels.visible[slot] === 1) {
      if (panels.z[slot] > NEAR_Z) note(`${name} near`);
      // Only its highest number leaves it full.
      if (panels.fillShare[slot] === 1) note(`${name} at its full number`, ` ${panels.number[slot]}`);
      if (panels.secondsSinceShownAgain[slot] === 0) note('panels shown again');
      continue;
    }
    if (visibleBefore[slot] === 0 || panels.z[slot] > game.BRIDGE_NEAR_Z) continue;
    // It went where he stands because he took it, and with it the other half of its row. Anywhere else on the road it is
    // hidden, since he has the highest power.
    if (Math.abs(panels.z[slot] - game.SOLDIER_Z) > 1) {
      note('panels hidden');
      continue;
    }
    const isOnHisSide = panels.side[slot] === game.WHOLE_PANEL || panels.side[slot] === soldierSide;
    if (isOnHisSide) note(`${name} taken`, `, number ${panels.number[slot]}`);
  }
}
