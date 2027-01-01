import { expect, test } from 'vitest';
import { playAllSeeds, playGoodPlayer, winRate } from './bridge-acceptance';
import { LONGEST_CHECK_MILLISECONDS } from './bridge-acceptance-checks';
import { createColourBlindPlayer } from './scripted-players';

/** All the stages that have red panels; every stage after 10 repeats stage 10. */
const STAGES_WITH_RED_PANELS = [6, 8, 10];
const SMALLEST_LOSS_BY_COLOUR_BLINDNESS = 0.15;

/**
 * The lazy players lose to the horde with or without red panels, so they do not show that the colour matters. This does:
 * the good player who takes the same half of every row, whatever its colour.
 */
test('a good player who does not see the colour of the panels wins less often', () => {
  const goodRate = winRate(STAGES_WITH_RED_PANELS.flatMap(playGoodPlayer));
  const blindRates = STAGES_WITH_RED_PANELS.map((stageNumber) => {
    return winRate(playAllSeeds(stageNumber, createColourBlindPlayer));
  });
  const blindRate = blindRates.reduce((sum, rate) => sum + rate, 0) / blindRates.length;
  console.log(`red panels: good ${goodRate.toFixed(2)}, colour-blind ${blindRate.toFixed(2)} (${blindRates.join(', ')})`);
  expect(goodRate - blindRate).toBeGreaterThanOrEqual(SMALLEST_LOSS_BY_COLOUR_BLINDNESS);
}, LONGEST_CHECK_MILLISECONDS);
