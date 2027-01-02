// Measures how often the scripted players of bridge-game/ win, and searches for better numbers of a stage.
//
//   node games/gate-shooter/tools/measure-win-rates.mjs [options]
//     --stages=4-10,12     the stages to play (default: every row of STAGE_STRENGTHS)
//     --seeds=1-100        the layouts to play (default: 1-20, and 1-100 with --search)
//     --players=good,lazy  any of: good; marks (the good player who ignores the marks of the bosses); colourBlind (the
//                          good player who does not see red); lazy (every lazy player); or a part of the name of a lazy
//                          player, like "grows 5 s" (default: good,lazy)
//     --set='{"10":{"lastWave":40,"health1":2400}}'
//                          other numbers for rows of STAGE_STRENGTHS. health1 is the health of bosses[1], and hits2 and
//                          sink2 are the hits and the sinkSeconds of containers[2]. The number after the last row
//                          adds a stage; what its row leaves out it has from PLAIN_STAGE. panelPauseFactor is the pace
//                          of the gates: 2 makes the pauses between them twice as long. mostRowsInBurst is how many rows
//                          come together at most, and one burst in burstsPerShootablePanel has a gate to shoot at
//     --const=FREEZE_SECONDS=3,ARMOUR_BULLETS=5
//                          other values for constants of the game
//     --losses             also lists every lost run of good, marks and colourBlind
//     --workers=3          how many games are played at once (default: one less than the processors)
//
//     --search='{"lastWave":[40,44,48],"health1":[2400,2800]}'
//                          tries random combinations of these values in the one stage of --stages, always together with
//                          the row as it is, and prints the best ones as they are written in --set
//     --count=40           how many combinations to try (default: 40)
//
// The rates of the seeds that the game really uses (PLAYED_SEEDS) and of the other seeds are always apart. FAILS marks
// what breaks a limit of bridge-acceptance-checks.ts, and ON THE LIMIT what would break it with one more run. The tests
// play only the played seeds; the same limits on the other seeds show whether a stage is good or only lucky. All the
// numbers after the rate, but for the losses, are of the runs that were won.
//
// To save time the search plays the good player on the played seeds first, then the lazy players that are strongest in
// the row as it is, and only what stays within the limits goes on to the other seeds. So measure the chosen combination
// again with --set and every lazy player before it is written into the stage.
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { bundleBridgeGame } from './load-bridge-game.mjs';
import { readNumberList, readStageNumbers, readToolOptions } from './read-tool-options.mjs';

const OPTION_NAMES = ['stages', 'seeds', 'players', 'set', 'const', 'losses', 'workers', 'search', 'count'];
const SHOWN_LAZY_PLAYERS = 5;
const LAZY_PLAYERS_IN_SEARCH = 5;
const SHOWN_COMBINATIONS = 15;
/** The short names of --set and --search for the numbers inside the lists of a row. */
const NUMBERS_IN_LISTS = {
  health: { list: 'bosses', field: 'health' },
  hits: { list: 'containers', field: 'hits' },
  sink: { list: 'containers', field: 'sinkSeconds' },
};

if (isMainThread) {
  const options = readToolOptions(process.argv.slice(2), OPTION_NAMES);
  const bundleAddress = await bundleBridgeGame(options.get('const'));
  const game = await import(bundleAddress);
  const setup = readSetup(options, game);
  const workers = startWorkers(bundleAddress, setup.workerCount);
  if (options.has('search')) await searchStage(options, game, setup, workers);
  else await measureStages(options, game, setup, workers);
  await workers.stop();
} else {
  await playForMainThread();
}

// --- the workers -----------------------------------------------------------------------------------------------------

/** The players that read the road, by their name in --players. */
function readingPlayersOf(game) {
  return {
    good: game.createGoodPlayer,
    marks: game.createMarkIgnoringPlayer,
    colourBlind: game.createColourBlindPlayer,
  };
}

async function playForMainThread() {
  const game = await import(workerData.bundleAddress);
  const creators = new Map([
    ...Object.entries(readingPlayersOf(game)),
    ...game.LAZY_PLAYERS.map(({ name, create }) => [name, create]),
  ]);
  parentPort.on('message', ({ index, run }) => {
    const { stageNumber, row, playerName, seed } = run;
    game.STAGE_STRENGTHS[stageNumber - 1] = row;
    const player = creators.get(playerName)(seed);
    parentPort.postMessage({ index, playthrough: game.playBridgeStage(stageNumber, seed, player) });
  });
}

function startWorkers(bundleAddress, workerCount) {
  const workers = Array.from(
    { length: workerCount },
    () => new Worker(fileURLToPath(import.meta.url), { workerData: { bundleAddress } }),
  );
  return {
    /** Each of `runs` is {stageNumber, row, playerName, seed}, and comes back in its place with its playthrough added. */
    async play(runs) {
      const playedRuns = [];
      let nextIndex = 0;
      const playUntilNoneIsLeft = (worker) =>
        new Promise((resolve, reject) => {
          const giveNext = () => {
            if (nextIndex >= runs.length) {
              // Not removeAllListeners: that also removes those of node itself, and the next call would wait forever.
              worker.off('message', takePlaythrough);
              worker.off('error', reject);
              resolve();
              return;
            }
            const index = nextIndex++;
            worker.postMessage({ index, run: runs[index] });
          };
          const takePlaythrough = ({ index, playthrough }) => {
            playedRuns[index] = { ...runs[index], ...playthrough };
            giveNext();
          };
          worker.on('message', takePlaythrough);
          worker.on('error', reject);
          giveNext();
        });
      await Promise.all(workers.map(playUntilNoneIsLeft));
      return playedRuns;
    },
    stop: () => Promise.all(workers.map((worker) => worker.terminate())),
  };
}

// --- what is asked ---------------------------------------------------------------------------------------------------

function readSetup(options, game) {
  const rows = readRows(options.get('set') ?? '{}', game);
  const stageNumbers = readStageNumbers(options.get('stages'), rows.length);
  for (const stageText of Object.keys(JSON.parse(options.get('set') ?? '{}'))) {
    if (!stageNumbers.includes(Number(stageText))) throw new Error(`--set changes stage ${stageText}, which is not in --stages`);
  }
  const seeds = readNumberList(options.get('seeds') ?? (options.has('search') ? '1-100' : '1-20'));
  const workerCount = Number(options.get('workers') ?? Math.max(1, availableParallelism() - 1));
  if (!(Number.isInteger(workerCount) && workerCount >= 1)) throw new Error('--workers is a whole number from 1 up');
  return {
    rows,
    stageNumbers,
    workerCount,
    playedSeeds: seeds.filter((seed) => game.PLAYED_SEEDS.includes(seed)),
    otherSeeds: seeds.filter((seed) => !game.PLAYED_SEEDS.includes(seed)),
  };
}

/** The rows of STAGE_STRENGTHS with the numbers of --set in them. */
function readRows(setText, game) {
  const rows = structuredClone(game.STAGE_STRENGTHS);
  for (const [stageText, values] of Object.entries(JSON.parse(setText))) {
    const index = Number(stageText) - 1;
    if (!(Number.isInteger(index) && index >= 0 && index <= rows.length)) {
      throw new Error(`--set: no stage ${stageText}; a new one would be ${rows.length + 1}`);
    }
    rows[index] = changeRow(rows[index] ?? game.PLAIN_STAGE, values, game);
  }
  return rows;
}

function changeRow(row, values, game) {
  const changed = structuredClone(row);
  for (const [name, value] of Object.entries(values)) {
    const { holder, field } = findNumber(changed, name);
    holder[field] = value;
  }
  checkFields(changed, game.STAGE_STRENGTHS, 'the row');
  return changed;
}

/** Where a name of --set or --search stands in a row. */
function findNumber(row, name) {
  const [, word, index] = /^(health|hits|sink)(\d+)$/.exec(name) ?? [];
  if (word === undefined) return { holder: row, field: name };
  const { list, field } = NUMBERS_IN_LISTS[word];
  const holder = row[list]?.[index];
  if (holder === undefined) throw new Error(`${name}: the row has no ${list}[${index}]`);
  return { holder, field };
}

/** A misspelled field would change nothing, and a missing one would play on with NaN; `examples` show what is right. */
function checkFields(value, examples, place) {
  const knownFields = new Set(examples.flatMap(Object.keys));
  for (const field of Object.keys(value)) {
    if (!knownFields.has(field)) throw new Error(`${place} has no field ${field}; it has ${[...knownFields].join(', ')}`);
  }
  for (const field of knownFields) {
    const examplesOfField = examples.filter((example) => field in example).map((example) => example[field]);
    if (!(field in value)) {
      if (examplesOfField.length === examples.length) throw new Error(`${place} lacks ${field}`);
      continue;
    }
    const isList = Array.isArray(examplesOfField[0]);
    if (typeof value[field] !== typeof examplesOfField[0] || Array.isArray(value[field]) !== isList) {
      throw new Error(`${field} of ${place} is not like ${JSON.stringify(examplesOfField[0])}`);
    }
    if (!isList) continue;
    for (const [index, entry] of value[field].entries()) checkFields(entry, examplesOfField.flat(), `${field}[${index}]`);
  }
}

function readPlayerNames(text, game) {
  const readingNames = Object.keys(readingPlayersOf(game));
  const lazyNames = game.LAZY_PLAYERS.map(({ name }) => name);
  const names = text.split(',').flatMap((wanted) => {
    if (readingNames.includes(wanted)) return [wanted];
    const wantedLazyNames = wanted === 'lazy' ? lazyNames : lazyNames.filter((name) => wanted !== '' && name.includes(wanted));
    if (wantedLazyNames.length > 0) return wantedLazyNames;
    throw new Error(`No player "${wanted}". There are: ${readingNames.join(', ')}, lazy, or a part of: ${lazyNames.join(' | ')}`);
  });
  return [...new Set(names)];
}

// --- the measures ----------------------------------------------------------------------------------------------------

function winsOf(runs) {
  return runs.filter(({ phase }) => phase === 'won');
}

function winRateOf(runs) {
  return winsOf(runs).length / runs.length;
}

function verdictOnGood(runs, game) {
  const wins = winsOf(runs);
  const isWrongLength = wins.some(
    ({ seconds }) => seconds < game.SHORTEST_WIN_SECONDS || seconds > game.LONGEST_WIN_SECONDS,
  );
  const isGateLaneEmpty =
    game.meanShareWithoutGate(wins) >= game.HIGHEST_SHARE_WITHOUT_GATE ||
    wins.some(({ longestSecondsWithoutGate }) => longestSecondsWithoutGate > game.LONGEST_SECONDS_WITHOUT_GATE);
  if (isWrongLength || isGateLaneEmpty || winRateOf(runs) < game.LOWEST_GOOD_WIN_RATE) return 'FAILS';
  return (wins.length - 1) / runs.length < game.LOWEST_GOOD_WIN_RATE ? 'ON THE LIMIT' : '';
}

/** Of the runs of one lazy player. */
function verdictOnLazy(stageNumber, runs, game) {
  if (stageNumber <= game.LAST_TEACHING_STAGE) return '';
  if (winRateOf(runs) > game.HIGHEST_LAZY_WIN_RATE || runs.some(({ phase }) => phase === 'unfinished')) return 'FAILS';
  return (winsOf(runs).length + 1) / runs.length > game.HIGHEST_LAZY_WIN_RATE ? 'ON THE LIMIT' : '';
}

/** From the one that wins most; among equals, the one that lasts longest is the nearest to a win. */
function sortLazyPlayers(runs) {
  const meanSeconds = (runsOfPlayer) => runsOfPlayer.reduce((sum, { seconds }) => sum + seconds, 0) / runsOfPlayer.length;
  return [...Map.groupBy(runs, ({ playerName }) => playerName)]
    .map(([name, runsOfPlayer]) => ({ name, runs: runsOfPlayer }))
    .sort(
      (first, second) =>
        winRateOf(second.runs) - winRateOf(first.runs) || meanSeconds(second.runs) - meanSeconds(first.runs),
    );
}

// --- the rates of stages ---------------------------------------------------------------------------------------------

async function measureStages(options, game, setup, workers) {
  if (options.has('count')) throw new Error('--count belongs to --search');
  const playerNames = readPlayerNames(options.get('players') ?? 'good,lazy', game);
  const seeds = [...setup.playedSeeds, ...setup.otherSeeds];
  for (const stageNumber of setup.stageNumbers) {
    const row = setup.rows[stageNumber - 1];
    const runs = await workers.play(
      playerNames.flatMap((playerName) => seeds.map((seed) => ({ stageNumber, row, playerName, seed }))),
    );
    for (const [seedsName, seedsOfGroup] of [['played seeds', setup.playedSeeds], ['other seeds', setup.otherSeeds]]) {
      if (seedsOfGroup.length === 0) continue;
      const runsOfGroup = runs.filter(({ seed }) => seedsOfGroup.includes(seed));
      printStage(`stage ${stageNumber} | ${seedsName} (${seedsOfGroup.length})`, stageNumber, runsOfGroup, options, game);
    }
  }
}

function printStage(title, stageNumber, runs, options, game) {
  const readingNames = Object.keys(readingPlayersOf(game));
  for (const name of readingNames) {
    const runsOfPlayer = runs.filter(({ playerName }) => playerName === name);
    if (runsOfPlayer.length === 0) continue;
    const verdict = name === 'good' ? verdictOnGood(runsOfPlayer, game) : '';
    console.log(`${title} | ${name} ${winRateOf(runsOfPlayer).toFixed(3)} ${verdict} | ${describeRuns(runsOfPlayer)}`);
    if (!options.has('losses')) continue;
    for (const { seed, phase, seconds, lossCause } of runsOfPlayer) {
      if (phase !== 'won') console.log(`    seed ${seed}: ${lossCause ?? phase} at ${seconds.toFixed(1)} s`);
    }
  }
  const lazyPlayers = sortLazyPlayers(runs.filter(({ playerName }) => !readingNames.includes(playerName)));
  if (lazyPlayers.length > 0) {
    const best = lazyPlayers
      .filter((player) => winRateOf(player.runs) > 0)
      .slice(0, SHOWN_LAZY_PLAYERS)
      .map((player) => `${player.name} ${winRateOf(player.runs).toFixed(3)} ${verdictOnLazy(stageNumber, player.runs, game)}`);
    console.log(`${title} | lazy, the best of ${lazyPlayers.length} | ${best.join(' | ') || 'none ever wins'}`);
  }
  for (const { playerName, seed } of runs.filter(({ phase }) => phase === 'unfinished')) {
    console.log(`${title} | UNFINISHED: ${playerName}, seed ${seed}`);
  }
}

function meanOf(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function describeRuns(runs) {
  const wins = winsOf(runs);
  const describeWins = (field, factor = 1) => describeValues(wins.map((run) => run[field] * factor));
  const describeValues = (values) => {
    if (values.length === 0) return '-';
    return `${Math.min(...values).toFixed(0)}-${Math.max(...values).toFixed(0)} (mean ${meanOf(values).toFixed(1)})`;
  };
  const losses = runs.filter(({ phase }) => phase !== 'won');
  const causes = [...Map.groupBy(losses, ({ lossCause, phase }) => lossCause ?? phase)];
  return [
    `win seconds ${describeWins('seconds')}`,
    `from last boss to win ${describeWins('secondsFromLastBossToWin')}`,
    `highest power ${describeWins('highestPower')}`,
    `percent of the time at power 10 ${describeWins('shareAtHighestPower', 100)}`,
    `percent of the time with no gate in sight ${describeWins('shareWithoutGate', 100)}`,
    `longest seconds with no gate while he can grow ${describeWins('longestSecondsWithoutGate')}`,
    `power left ${describeWins('powerLeft')}`,
    `levels lost ${describeWins('lostPower')}`,
    `zombies in sight at the middle ${describeValues(wins.map(({ zombiesInSight }) => zombiesInSight[zombiesInSight.length >> 1]))}`,
    `and in the last third ${describeValues(wins.map(({ zombiesInSight }) => meanOf(zombiesInSight.slice(-zombiesInSight.length / 3))))}`,
    `wins in which each boss attacked ${[0, 1].map((boss) => wins.filter(({ attackingBosses }) => attackingBosses.includes(boss)).length).join(', ')}`,
    `losses: ${causes.map(([cause, runsOfCause]) => `${cause} ${runsOfCause.length}`).join(', ') || 'none'}`,
  ].join(' | ');
}

// --- the search ------------------------------------------------------------------------------------------------------

async function searchStage(options, game, setup, workers) {
  if (options.has('players') || options.has('losses')) throw new Error('--search chooses its players, and lists no losses');
  if (setup.stageNumbers.length !== 1) throw new Error('--search needs exactly one stage in --stages');
  if (setup.playedSeeds.length === 0) throw new Error('--search starts with the played seeds, and --seeds has none of them');
  const [stageNumber] = setup.stageNumbers;
  const valuesByName = JSON.parse(options.get('search'));
  const candidates = pickCandidates(setup.rows[stageNumber - 1], valuesByName, Number(options.get('count') ?? 40), game);
  const play = async (playedCandidates, playerNames, seeds) => {
    const runs = await workers.play(
      playedCandidates.flatMap((candidate) =>
        playerNames.flatMap((playerName) =>
          seeds.map((seed) => ({ stageNumber, row: candidate.row, playerName, seed })),
        ),
      ),
    );
    const runsByRow = Map.groupBy(runs, ({ row }) => row);
    return playedCandidates.map((candidate) => runsByRow.get(candidate.row) ?? []);
  };

  const currentCandidates = candidates.filter(({ isCurrent }) => isCurrent);
  const [lazyRunsOfCurrent] = await play(currentCandidates, readPlayerNames('lazy', game), setup.playedSeeds);
  const lazyNames = sortLazyPlayers(lazyRunsOfCurrent).slice(0, LAZY_PLAYERS_IN_SEARCH).map(({ name }) => name);
  console.log(`stage ${stageNumber}, the strongest lazy players: ${lazyNames.join(' | ')}`);

  const goodPlayedRuns = await play(candidates, ['good'], setup.playedSeeds);
  for (const [index, candidate] of candidates.entries()) candidate.good = { played: goodPlayedRuns[index], other: [] };
  const winnable = candidates.filter(({ isCurrent, good }) => isCurrent || verdictOnGood(good.played, game) !== 'FAILS');

  const lazyPlayedRuns = await play(winnable, lazyNames, setup.playedSeeds);
  for (const [index, candidate] of winnable.entries()) candidate.lazy = { played: lazyPlayedRuns[index], other: [] };
  const finalists = winnable.filter(
    ({ isCurrent, lazy }) => isCurrent || verdictOnBestLazy(stageNumber, lazy.played, game) !== 'FAILS',
  );

  const otherRuns = await play(finalists, ['good', ...lazyNames], setup.otherSeeds);
  for (const [index, { good, lazy }] of finalists.entries()) {
    good.other = otherRuns[index].filter(({ playerName }) => playerName === 'good');
    lazy.other = otherRuns[index].filter(({ playerName }) => playerName !== 'good');
  }
  console.log(
    `${candidates.length} combinations; the good player wins enough in ${winnable.length}, and the lazy ones lose ` +
      `enough in ${finalists.length} of these (the row as it is always goes on)`,
  );
  const goodRateOf = ({ good }) => winRateOf([...good.played, ...good.other]);
  const lazyRateOf = ({ lazy }) => bestLazyRate([...lazy.played, ...lazy.other]);
  finalists.sort((first, second) => goodRateOf(second) - goodRateOf(first) || lazyRateOf(first) - lazyRateOf(second));
  const shown = finalists.filter(({ isCurrent }, index) => isCurrent || index < SHOWN_COMBINATIONS);
  for (const candidate of shown) console.log(describeCandidate(stageNumber, candidate, game));

  console.log('Mean rates by value: of the good player in all combinations, and then only in those that went on to the end');
  for (const [name, values] of Object.entries(valuesByName)) {
    for (const value of values) {
      const hasValue = (candidate) => JSON.stringify(candidate.values[name]) === JSON.stringify(value);
      const all = candidates.filter(hasValue);
      const last = finalists.filter(hasValue);
      console.log(
        `  ${name} ${JSON.stringify(value)}: played seeds good ${describeMean(all.map(({ good }) => winRateOf(good.played)))}` +
          ` of ${all.length} | to the end, all seeds: good ${describeMean(last.map(goodRateOf))}` +
          ` best lazy ${describeMean(last.map(lazyRateOf))} of ${last.length}`,
      );
    }
  }
}

/** The row as it is and then different random combinations, `count` together or as many as there are. */
function pickCandidates(row, valuesByName, count, game) {
  if (!(Number.isInteger(count) && count >= 1)) throw new Error('--count is a whole number from 1 up');
  const entries = Object.entries(valuesByName);
  for (const [name, values] of entries) {
    if (!Array.isArray(values) || values.length === 0) throw new Error(`--search: ${name} needs a list of values`);
  }
  const candidates = new Map();
  const add = (values, isCurrent) => {
    const text = JSON.stringify(values);
    if (!candidates.has(text)) candidates.set(text, { values, isCurrent, row: changeRow(row, values, game) });
  };
  const currentValues = entries.map(([name]) => {
    const { holder, field } = findNumber(row, name);
    return [name, holder[field]];
  });
  add(Object.fromEntries(currentValues), true);
  // Few combinations may be there, and a random pick does not say when it has met them all.
  for (let pick = 0; candidates.size < count && pick < count * 50; pick++) {
    const picked = entries.map(([name, values]) => [name, values[Math.floor(Math.random() * values.length)]]);
    add(Object.fromEntries(picked), false);
  }
  return [...candidates.values()];
}

function verdictOnBestLazy(stageNumber, runs, game) {
  const verdicts = sortLazyPlayers(runs).map((player) => verdictOnLazy(stageNumber, player.runs, game));
  return ['FAILS', 'ON THE LIMIT', ''].find((verdict) => verdicts.includes(verdict));
}

function bestLazyRate(runs) {
  return winRateOf(sortLazyPlayers(runs)[0].runs);
}

function describeCandidate(stageNumber, { values, isCurrent, good, lazy }, game) {
  const describeSeeds = (seedsName, goodRuns, lazyRuns) =>
    goodRuns.length === 0
      ? `${seedsName}: none`
      : `${seedsName}: good ${winRateOf(goodRuns).toFixed(3)} ${verdictOnGood(goodRuns, game)} ` +
        `best lazy ${bestLazyRate(lazyRuns).toFixed(3)} ${verdictOnBestLazy(stageNumber, lazyRuns, game)}`;
  const meanOfWins = (field) => describeMean(winsOf([...good.played, ...good.other]).map((run) => run[field]));
  return [
    describeSeeds('played seeds', good.played, lazy.played),
    describeSeeds('other seeds', good.other, lazy.other),
    `share of the time at power 10 ${meanOfWins('shareAtHighestPower')}, with no gate in sight ${meanOfWins('shareWithoutGate')}, longest seconds with no gate while he can grow ${meanOfWins('longestSecondsWithoutGate')}, levels lost ${meanOfWins('lostPower')}`,
    `${JSON.stringify(values)}${isCurrent ? ' the row as it is' : ''}`,
  ].join(' | ');
}

function describeMean(values) {
  return values.length === 0 ? '-' : meanOf(values).toFixed(3);
}
