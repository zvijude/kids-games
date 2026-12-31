import { describe, expect, test } from 'vitest';
import { DIVIDER_NEAR_Z, LEFT_LANE } from '../bridge-scene/bridge-layout';
import { createBridgeStagePlan, ZOMBIE_COLUMN_COUNT, zombieColumnX } from './bridge-stage-plan';

/** Long enough for the pause between two small waves. */
const STRETCH_SECONDS = 8;
const STAGES = Array.from({ length: 10 }, (_, index) => index + 1);
const SEEDS = [1, 4, 7, 12, 20];

function thirdOfFightLane(x: number): number {
  return Math.floor(((x - LEFT_LANE.minX) / (LEFT_LANE.maxX - LEFT_LANE.minX)) * 3);
}

describe('the zombies of a stage', () => {
  test('have columns over the whole fight lane and no wider', () => {
    expect(zombieColumnX(0) - LEFT_LANE.minX).toBeLessThan(0.7);
    expect(LEFT_LANE.maxX - zombieColumnX(ZOMBIE_COLUMN_COUNT - 1)).toBeLessThan(0.7);
    expect(zombieColumnX(0)).toBeGreaterThan(LEFT_LANE.minX);
    expect(zombieColumnX(ZOMBIE_COLUMN_COUNT - 1)).toBeLessThan(LEFT_LANE.maxX);
  });

  test.each(STAGES)('of stage %i come in every third of the lane in any stretch of a few seconds', (stageNumber) => {
    for (const seed of SEEDS) {
      const { zombies, zombieWalkSpeed } = createBridgeStagePlan(stageNumber, seed);
      const arrivals = zombies.map(({ column, startZ }) => ({
        seconds: (DIVIDER_NEAR_Z - startZ) / zombieWalkSpeed,
        third: thirdOfFightLane(zombieColumnX(column)),
      }));
      const lastSeconds = arrivals[arrivals.length - 1]!.seconds;
      for (let from = arrivals[0]!.seconds; from + STRETCH_SECONDS < lastSeconds; from += 0.5) {
        const thirds = new Set(
          arrivals.filter(({ seconds }) => seconds >= from && seconds < from + STRETCH_SECONDS).map(({ third }) => third),
        );
        expect([...thirds].sort(), `seed ${seed}, from second ${from.toFixed(1)}`).toEqual([0, 1, 2]);
      }
    }
  });

  test.each(STAGES)('of stage %i stand in clumps, so that it matters where to aim', (stageNumber) => {
    const groupSize = 40;
    const evenShareOfThreeColumns = (groupSize * 3) / ZOMBIE_COLUMN_COUNT;
    const thickness: number[] = [];
    for (const seed of SEEDS) {
      const { zombies } = createBridgeStagePlan(stageNumber, seed);
      for (let first = 0; first + groupSize <= zombies.length; first += groupSize) {
        const group = zombies.slice(first, first + groupSize);
        const countsOfThreeColumns = Array.from(
          { length: ZOMBIE_COLUMN_COUNT - 2 },
          (_, left) => group.filter(({ column }) => column >= left && column < left + 3).length,
        );
        thickness.push(Math.max(...countsOfThreeColumns) / evenShareOfThreeColumns);
      }
    }
    // Forty zombies that are scattered evenly give 1.6 here.
    expect(thickness.reduce((sum, value) => sum + value, 0) / thickness.length).toBeGreaterThan(2);
  });
});
