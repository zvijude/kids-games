import { expect, test } from 'vitest';
import { LAZY_PLAYERS, playAllSeeds, playGoodPlayer, winRate, type StagePlaythrough } from './bridge-acceptance';
import { createMarkIgnoringPlayer } from './scripted-players';

/** Up to this stage the game still teaches, and a player who does not read the road may win too. */
const LAST_TEACHING_STAGE = 2;
const LOWEST_GOOD_WIN_RATE = 0.9;
const HIGHEST_LAZY_WIN_RATE = 0.15;
/** Not a limit of the game: hundreds of stages are played, and a busy machine needs several times as long as an idle one. */
export const LONGEST_CHECK_MILLISECONDS = 400_000;

/** Each stage has a test file of its own, so that vitest checks the stages at the same time. */
export function checkBridgeStage(stageNumber: number): void {
  test(
    `stage ${stageNumber}: the good player wins, in a stage of the right length`,
    () => {
      const playthroughs = playGoodPlayer(stageNumber);
      const wins = playthroughs.filter(({ phase }) => phase === 'won');
      console.log(describeGoodPlaythroughs(stageNumber, playthroughs));
      // Only reported: how far it is below the good player says how much the attacks of the bosses matter.
      const ignoringRate = winRate(playAllSeeds(stageNumber, createMarkIgnoringPlayer));
      console.log(`stage ${stageNumber} good player who ignores the marks: ${ignoringRate.toFixed(2)}`);
      expect(winRate(playthroughs)).toBeGreaterThanOrEqual(LOWEST_GOOD_WIN_RATE);
      for (const { seconds } of wins) {
        expect(seconds).toBeGreaterThanOrEqual(30);
        expect(seconds).toBeLessThanOrEqual(90);
      }
    },
    LONGEST_CHECK_MILLISECONDS,
  );

  if (stageNumber <= LAST_TEACHING_STAGE) return;
  test(
    `stage ${stageNumber}: a player who does not read the road loses`,
    () => {
      const rates = LAZY_PLAYERS.map(({ name, create }) => {
        const playthroughs = playAllSeeds(stageNumber, create);
        expect(playthroughs.filter(({ phase }) => phase === 'unfinished'), name).toHaveLength(0);
        return { name, rate: winRate(playthroughs) };
      });
      const line = rates.filter(({ rate }) => rate > 0).map(({ name, rate }) => `${name}: ${rate.toFixed(2)}`);
      console.log(`stage ${stageNumber} lazy players that ever win: ${line.join(', ') || 'none'}`);
      expect(rates.filter(({ rate }) => rate > HIGHEST_LAZY_WIN_RATE)).toEqual([]);
    },
    LONGEST_CHECK_MILLISECONDS,
  );
}

function describeGoodPlaythroughs(stageNumber: number, playthroughs: readonly StagePlaythrough[]): string {
  const range = (values: number[]): string => `${Math.min(...values).toFixed(0)}-${Math.max(...values).toFixed(0)}`;
  const wins = playthroughs.filter(({ phase }) => phase === 'won');
  const losses = playthroughs.flatMap(({ phase, lossCause, seconds }, index) =>
    phase === 'won' ? [] : [`seed ${index + 1} ${lossCause} ${seconds.toFixed(0)}s`],
  );
  return [
    `stage ${stageNumber} good player: ${winRate(playthroughs).toFixed(2)}`,
    `win seconds ${range(wins.map(({ seconds }) => seconds))}`,
    `highest power ${range(wins.map(({ highestPower }) => highestPower))}`,
    `levels lost on the way ${wins.map(({ lostPower }) => lostPower).join(',')}`,
    `power left ${wins.map(({ powerLeft }) => powerLeft).join(',')}`,
    `containers broken ${wins.map(({ brokenContainers }) => brokenContainers).join('')}`,
    `losses: ${losses.join(', ') || 'none'}`,
  ].join(' | ');
}
