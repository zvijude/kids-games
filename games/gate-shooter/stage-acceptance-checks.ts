import { expect, test } from 'vitest';
import {
  CARELESS_PLAYERS,
  carefulPlayer,
  LONGEST_RUN_SECONDS,
  playStage,
  stageAcceptanceReport,
} from './stage-acceptance';

const LAST_TEACHING_STAGE = 2;
const LONGEST_REPORT_MILLISECONDS = 60_000;
const LOWEST_CAREFUL_WIN_RATE = 0.9;
const LOWEST_CAREFUL_WIN_RATE_WHILE_TEACHING = 0.95;
const HIGHEST_WRONG_WIN_RATE = 0.15;

/** The stages are split between several test files so that vitest checks them at the same time. */
export function checkStages(stageNumbers: number[]): void {
  test.each(stageNumbers)(
    'stage %i is won by playing right and only by it',
    (stageNumber) => {
      const report = stageAcceptanceReport(stageNumber);
      if (stageNumber <= LAST_TEACHING_STAGE) {
        expect(report.carefulWinRate).toBeGreaterThanOrEqual(LOWEST_CAREFUL_WIN_RATE_WHILE_TEACHING);
        return;
      }
      expect(report.carefulWinRate, 'careful player').toBeGreaterThanOrEqual(LOWEST_CAREFUL_WIN_RATE);
      for (const { name, winRate } of report.carelessWinRates) {
        expect(winRate, name).toBeLessThanOrEqual(HIGHEST_WRONG_WIN_RATE);
      }
      for (const [rowIndex, winRate] of report.oneWrongGateWinRates.entries()) {
        expect(winRate, `wrong gate in row ${rowIndex + 1}`).toBeLessThanOrEqual(HIGHEST_WRONG_WIN_RATE);
      }
      expect(report.otherSequencesWinRate, 'other sequences').toBeLessThanOrEqual(HIGHEST_WRONG_WIN_RATE);
    },
    LONGEST_REPORT_MILLISECONDS,
  );

  test.each(stageNumbers)('stage %i ends by itself for every player', (stageNumber) => {
    for (const { name, playerFactory } of [{ name: 'careful', playerFactory: carefulPlayer }, ...CARELESS_PLAYERS]) {
      const { phase, elapsedSeconds } = playStage(stageNumber, playerFactory(1));
      expect(['won', 'lost'], name).toContain(phase);
      expect(elapsedSeconds, name).toBeLessThan(LONGEST_RUN_SECONDS);
    }
  });
}
