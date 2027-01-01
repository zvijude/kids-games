// Proves that a change of the code left the runs of the stages alone: the same seeds give the same games, step by step.
//
//   node games/gate-shooter/tools/compare-seeded-runs.mjs --write=<file.json>      before the change
//   node games/gate-shooter/tools/compare-seeded-runs.mjs --compare=<file.json>    after it
//     --stages=1-3         the stages to play (default: every row of STAGE_STRENGTHS)
//     --const=FREEZE_SECONDS=3
//                          other values for constants of the game, to see which runs they change
//
// Exit status 1 when a run differs, with the names of those that do. A stage that only one of the two has, like a new
// one, is named and not compared. The good player and the strongest lazy one play the played seeds.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { bundleBridgeGame } from './load-bridge-game.mjs';
import { readStageNumbers, readToolOptions } from './read-tool-options.mjs';

/** Also after the end, where the horde runs past or falls. */
const STEPS_AFTER_END = 120;

const options = readToolOptions(process.argv.slice(2), ['write', 'compare', 'stages', 'const']);
if (Boolean(options.get('write')) === Boolean(options.get('compare'))) {
  throw new Error('Exactly one of --write=<file.json> and --compare=<file.json> is needed');
}
// Read before the games are played, so that a wrong name stops at once.
const before = options.has('compare') ? JSON.parse(readFileSync(options.get('compare'), 'utf8')) : null;
const game = await import(await bundleBridgeGame(options.get('const')));
const stageNumbers = readStageNumbers(options.get('stages'), game.STAGE_STRENGTHS.length);

const PLAYERS = {
  good: game.createGoodPlayer,
  'grows 5 s then fights': (seed) => game.createGrowThenFightPlayer(5, seed),
};

/** {phase, power, steps, hash} by the name of the run, by the number of the stage. */
const runsByStage = {};
let largestHorde = { count: 0, runName: '' };
for (const stageNumber of stageNumbers) {
  runsByStage[stageNumber] = {};
  for (const [playerName, createPlayer] of Object.entries(PLAYERS)) {
    for (const seed of game.PLAYED_SEEDS) {
      const runName = `stage ${stageNumber}, ${playerName}, seed ${seed}`;
      const { hordeCount, ...run } = playRun(stageNumber, seed, createPlayer(seed));
      runsByStage[stageNumber][runName] = run;
      if (hordeCount > largestHorde.count) largestHorde = { count: hordeCount, runName };
    }
  }
}
console.log(
  `Largest horde: ${largestHorde.count} (${largestHorde.runName}). ` +
    `ZOMBIE_CAPACITY ${game.ZOMBIE_CAPACITY}, FALLEN_ZOMBIE_CAPACITY ${game.FALLEN_ZOMBIE_CAPACITY}`,
);

if (before === null) {
  writeFileSync(options.get('write'), JSON.stringify(runsByStage, null, 1));
  console.log(`Wrote the runs of stages ${stageNumbers.join(', ')} to ${options.get('write')}`);
} else {
  compareRuns(before, runsByStage);
}

function playRun(stageNumber, seed, player) {
  const hash = createHash('sha1');
  const simulation = new game.BridgeSimulation(stageNumber, seed);
  simulation.start();
  let hordeCount = 0;
  let steps = 0;
  let stepsAfterEnd = 0;
  while (steps < game.LONGEST_STAGE_SECONDS / game.STEP_SECONDS && stepsAfterEnd < STEPS_AFTER_END) {
    if (simulation.phase === 'running') player(simulation);
    else stepsAfterEnd += 1;
    simulation.step(game.STEP_SECONDS);
    steps += 1;
    hordeCount = Math.max(hordeCount, simulation.view.zombies.count);
    addStepToHash(hash, simulation);
  }
  return { hordeCount, phase: simulation.phase, power: simulation.soldierPower, steps, hash: hash.digest('hex') };
}

/** Chosen fields and not the whole view: a field that a new feature adds to the view is no change of the old runs. */
function addStepToHash(hash, { phase, lossCause, view }) {
  const { soldier, zombies, bosses, containers, panels, barrier, freeze } = view;
  hash.update(`${phase} ${lossCause} ${soldier.power} ${soldier.x} ${zombies.count} ${barrier.strength} ${freeze.secondsLeft}`);
  for (const values of [zombies.x, zombies.z, zombies.kind, zombies.armourLeft]) {
    hash.update(values.subarray(0, zombies.count));
  }
  for (const boss of bosses) {
    if (boss.isPresent) hash.update(`${boss.kind} ${boss.x} ${boss.z} ${boss.health} ${boss.act}`);
  }
  for (const container of containers) {
    if (container.isPresent) hash.update(`${container.cargo} ${container.frontZ} ${container.remainingHits}`);
  }
  for (const values of [panels.z, panels.visible, panels.kind, panels.number]) hash.update(values);
}

function compareRuns(runsBefore, runsNow) {
  const comparedStages = Object.keys(runsNow).filter((stageNumber) => stageNumber in runsBefore);
  if (comparedStages.length === 0) throw new Error('The file has none of these stages');
  const allStages = new Set([...Object.keys(runsBefore), ...Object.keys(runsNow)]);
  const otherStages = [...allStages].filter((stageNumber) => !comparedStages.includes(stageNumber));
  if (otherStages.length > 0) console.log(`Not compared, only one of the two has them: stages ${otherStages.join(', ')}`);

  const differentNames = comparedStages.flatMap((stageNumber) => {
    const names = new Set([...Object.keys(runsBefore[stageNumber]), ...Object.keys(runsNow[stageNumber])]);
    return [...names].filter((name) => runsBefore[stageNumber][name]?.hash !== runsNow[stageNumber][name]?.hash);
  });
  if (differentNames.length === 0) {
    console.log(`Identical: every run of stages ${comparedStages.join(', ')}`);
    return;
  }
  console.log(`${differentNames.length} runs differ:`);
  for (const name of differentNames) console.log(`  ${name}`);
  process.exitCode = 1;
}
