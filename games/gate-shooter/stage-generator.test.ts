import { describe, expect, test } from 'vitest';
import { generateStagePlan } from './stage-generator';
import {
  applyGateEffect,
  gateEffectText,
  otherSide,
  ROAD_WIDTH,
  SQUAD_LINE_Y,
  type BossEvent,
  type GateEffect,
  type GateSide,
  type GateSideName,
  type GatesEvent,
  type StagePlan,
  type WaveEvent,
} from './stage-plan';

const STAGE_NUMBERS = Array.from({ length: 120 }, (_, stageIndex) => stageIndex + 1);
const STAGES = STAGE_NUMBERS.map((stageNumber) => generateStagePlan(stageNumber));
const STAGES_AFTER_TEACHING = STAGES.filter(({ stageNumber }) => stageNumber >= 3);

function gatesOf({ events }: StagePlan): GatesEvent[] {
  return events.filter((stageEvent) => stageEvent.kind === 'gates');
}

function wavesOf({ events }: StagePlan): WaveEvent[] {
  return events.filter((stageEvent) => stageEvent.kind === 'wave');
}

function bossOf({ stageNumber, events }: StagePlan): BossEvent {
  const lastEvent = events.at(-1);
  if (lastEvent?.kind !== 'boss') throw new Error(`Stage ${stageNumber} does not end with a boss`);
  return lastEvent;
}

function raisedToCap({ effect, maxAmount }: GateSide): GateEffect {
  return { ...effect, amount: maxAmount };
}

type DecidedRow = { gates: GatesEvent; squadSize: number; betterSide: GateSideName };

/** The rows as a player meets them who loses nobody and raises nothing. */
function decidedRowsOf(stagePlan: StagePlan): DecidedRow[] {
  let squadSize = stagePlan.startSquadSize;
  return gatesOf(stagePlan).map((gates) => {
    const sizeAfterLeft = applyGateEffect(squadSize, gates.left.effect);
    const sizeAfterRight = applyGateEffect(squadSize, gates.right.effect);
    const decidedRow: DecidedRow = { gates, squadSize, betterSide: sizeAfterLeft > sizeAfterRight ? 'left' : 'right' };
    squadSize = Math.max(sizeAfterLeft, sizeAfterRight);
    return decidedRow;
  });
}

describe('generateStagePlan', () => {
  test('gives the same stage every time, and another stage for another number', () => {
    expect(generateStagePlan(7)).toEqual(generateStagePlan(7));
    expect(generateStagePlan(7).events).not.toEqual(generateStagePlan(8).events);
  });

  test('finds a stage for numbers far beyond what anyone plays', () => {
    for (const stageNumber of [299, 547, 898, 5000]) expect(bossOf(generateStagePlan(stageNumber)).health).toBeGreaterThan(0);
  });

  test('has only real, positive numbers and one boss at the end', () => {
    for (const stagePlan of STAGES) {
      expect(bossOf(stagePlan).health).toBeGreaterThan(0);
      expect(stagePlan.events.filter(({ kind }) => kind === 'boss')).toHaveLength(1);
      for (const [eventIndex, { atSecond }] of stagePlan.events.entries()) {
        expect(Number.isFinite(atSecond)).toBe(true);
        expect(atSecond).toBeGreaterThanOrEqual(stagePlan.events[eventIndex - 1]?.atSecond ?? -Infinity);
      }
      for (const { enemyCount, healthPerEnemy, centerX, width } of wavesOf(stagePlan)) {
        expect(Number.isInteger(enemyCount)).toBe(true);
        expect(enemyCount).toBeGreaterThan(0);
        expect(enemyCount).toBeLessThanOrEqual(60);
        expect(healthPerEnemy).toBeGreaterThan(0);
        expect(centerX - width / 2).toBeGreaterThan(-0.5);
        expect(centerX + width / 2).toBeLessThan(ROAD_WIDTH + 0.5);
      }
    }
  });

  test('gets longer and faster up to a limit', () => {
    const [firstStage] = STAGES;
    if (!firstStage) throw new Error('No stages');
    let previousSpeed = 0;
    for (const stagePlan of STAGES) {
      expect(stagePlan.scrollSpeed).toBeGreaterThanOrEqual(previousSpeed);
      expect(stagePlan.scrollSpeed).toBeLessThanOrEqual(firstStage.scrollSpeed * 1.5 + 1e-9);
      expect(stagePlan.enemySpeed).toBeLessThan(stagePlan.scrollSpeed);
      expect(gatesOf(stagePlan).length).toBeGreaterThanOrEqual(4);
      expect(gatesOf(stagePlan).length).toBeLessThanOrEqual(8);
      previousSpeed = stagePlan.scrollSpeed;
    }
  });

  test('brings the first choice about three seconds after the first touch, with the first wave in sight', () => {
    for (const stagePlan of STAGES) {
      const firstGates = gatesOf(stagePlan)[0];
      const firstWave = wavesOf(stagePlan)[0];
      if (!firstGates || !firstWave) throw new Error(`Stage ${stagePlan.stageNumber} is empty`);
      const secondAtSquad = firstGates.atSecond + SQUAD_LINE_Y / stagePlan.scrollSpeed;
      expect(secondAtSquad).toBeGreaterThanOrEqual(2.5);
      expect(secondAtSquad).toBeLessThanOrEqual(4);
      expect(firstWave.atSecond).toBeLessThan(0);
    }
  });

  test('has only gates that are easy to read', () => {
    for (const stagePlan of STAGES) {
      for (const { effect } of gatesOf(stagePlan).flatMap(({ left, right }) => [left, right])) {
        if (effect.operation === 'add') {
          expect(gateEffectText(effect)).toMatch(/^[+\u2212][1-9]\d?0*$/);
        } else {
          expect([2, 3]).toContain(effect.amount);
        }
      }
    }
  });

  test('keeps the same side better for a somewhat smaller or larger squad, even when the other is raised to its cap', () => {
    for (const stagePlan of STAGES_AFTER_TEACHING) {
      for (const { gates, squadSize, betterSide } of decidedRowsOf(stagePlan)) {
        for (const squadFactor of [0.8, 1, 1.2]) {
          const nearbySize = Math.round(squadSize * squadFactor);
          const sizeAfterBetter = applyGateEffect(nearbySize, gates[betterSide].effect);
          const sizeAfterWorse = applyGateEffect(nearbySize, raisedToCap(gates[otherSide(betterSide)]));
          expect(sizeAfterBetter, `stage ${stagePlan.stageNumber}`).toBeGreaterThan(sizeAfterWorse);
        }
      }
    }
  });

  test('has no side and no operation that is always right', () => {
    for (const stagePlan of STAGES_AFTER_TEACHING) {
      const decidedRows = decidedRowsOf(stagePlan);
      expect(new Set(decidedRows.map(({ betterSide }) => betterSide)).size).toBe(2);
      const operationPairs = decidedRows.map(
        ({ gates, betterSide }) =>
          `${gates[betterSide].effect.operation} over ${gates[otherSide(betterSide)].effect.operation}`,
      );
      expect(operationPairs).toContain('multiply over add');
      expect(operationPairs).toContain('add over multiply');
    }
  });

  test('puts each wave in front of the wrong gate', () => {
    for (const stagePlan of STAGES_AFTER_TEACHING) {
      const waves = wavesOf(stagePlan);
      for (const [rowIndex, { betterSide }] of decidedRowsOf(stagePlan).entries()) {
        const wave = waves[rowIndex];
        if (!wave) throw new Error(`No wave for row ${rowIndex}`);
        expect(wave.centerX < ROAD_WIDTH / 2 ? 'left' : 'right').toBe(otherSide(betterSide));
      }
    }
  });
});

describe('gate effects', () => {
  test('give a whole squad that is never below zero', () => {
    expect(applyGateEffect(10, { operation: 'add', amount: 7 })).toBe(17);
    expect(applyGateEffect(10, { operation: 'add', amount: -12 })).toBe(0);
    expect(applyGateEffect(10, { operation: 'multiply', amount: 3 })).toBe(30);
    expect(applyGateEffect(11, { operation: 'divide', amount: 2 })).toBe(5);
    expect(applyGateEffect(1, { operation: 'divide', amount: 2 })).toBe(0);
  });

  test('are written with their sign', () => {
    expect(gateEffectText({ operation: 'add', amount: 10 })).toBe('+10');
    expect(gateEffectText({ operation: 'add', amount: 0 })).toBe('0');
    expect(gateEffectText({ operation: 'add', amount: -5 })).toBe('\u22125');
    expect(gateEffectText({ operation: 'multiply', amount: 2 })).toBe('×2');
    expect(gateEffectText({ operation: 'divide', amount: 2 })).toBe('÷2');
  });
});
