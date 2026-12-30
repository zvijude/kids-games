import { describe, expect, test } from 'vitest';
import { FIXED_STEP_SECONDS, ShooterSimulation, type ShooterFeedback } from './shooter-simulation';
import { generateStagePlan } from './stage-generator';
import {
  ROAD_WIDTH,
  SQUAD_LEFTMOST_X,
  SQUAD_LINE_Y,
  SQUAD_RIGHTMOST_X,
  type GateSide,
  type StageEvent,
  type StagePlan,
} from './stage-plan';

const SCROLL_SPEED = 2;
const ENEMY_SPEED = 2;
const LEFT_X = 2;
const RIGHT_X = 7;
const ROAD_MIDDLE_X = ROAD_WIDTH / 2;
// Late enough that no test meets it by accident.
const FAR_BOSS: StageEvent = { kind: 'boss', atSecond: 60, health: 5 };
const TIMES_TWO: GateSide = { effect: { operation: 'multiply', amount: 2 }, damagePerStep: 0, maxAmount: 2 };

function addSide(amount: number, maxAmount = amount, damagePerStep = 1): GateSide {
  return { effect: { operation: 'add', amount }, damagePerStep, maxAmount };
}

function stagePlanWith(startSquadSize: number, events: StageEvent[]): StagePlan {
  return { stageNumber: 1, startSquadSize, scrollSpeed: SCROLL_SPEED, enemySpeed: ENEMY_SPEED, events };
}

function simulationWith(startSquadSize: number, events: StageEvent[]): ShooterSimulation {
  return new ShooterSimulation(stagePlanWith(startSquadSize, events), 1);
}

function secondWhenAt(y: number, speed: number): number {
  return -y / speed;
}

function gatesAt(y: number, left: GateSide, right: GateSide): StageEvent {
  return { kind: 'gates', atSecond: secondWhenAt(y, SCROLL_SPEED), left, right };
}

function waveAt(y: number, centerX: number, enemyCount: number, healthPerEnemy: number): StageEvent {
  return { kind: 'wave', atSecond: secondWhenAt(y, ENEMY_SPEED), centerX, width: 1.8, enemyCount, healthPerEnemy };
}

function bossAt(y: number, health: number): StageEvent {
  return { kind: 'boss', atSecond: secondWhenAt(y, ENEMY_SPEED), health };
}

function runSeconds(simulation: ShooterSimulation, seconds: number): ShooterFeedback[] {
  const feedback: ShooterFeedback[] = [];
  for (let stepIndex = 0; stepIndex < Math.round(seconds / FIXED_STEP_SECONDS); stepIndex += 1) {
    simulation.step(FIXED_STEP_SECONDS);
    feedback.push(...simulation.takeFeedback());
  }
  return feedback;
}

describe('waiting', () => {
  test('shows what is already on the road and keeps it still', () => {
    const simulation = simulationWith(10, [gatesAt(4, TIMES_TWO, addSide(5)), waveAt(3, LEFT_X, 3, 1), FAR_BOSS]);
    const enemiesBefore = simulation.enemies();
    simulation.step(1);
    expect(simulation.phase).toBe('waiting');
    expect(simulation.elapsedSeconds).toBe(0);
    expect(simulation.gateRows()[0]?.y).toBeCloseTo(4);
    expect(enemiesBefore).toHaveLength(3);
    expect(simulation.enemies()).toEqual(enemiesBefore);
    expect(simulation.bullets()).toEqual([]);
  });

  test('ends with the first movement or with start', () => {
    const movedSimulation = simulationWith(10, [FAR_BOSS]);
    movedSimulation.moveTarget(3);
    expect(movedSimulation.phase).toBe('running');
    const startedSimulation = simulationWith(10, [FAR_BOSS]);
    startedSimulation.start();
    expect(startedSimulation.phase).toBe('running');
    expect(startedSimulation.targetX).toBe(ROAD_MIDDLE_X);
  });
});

describe('the squad', () => {
  test('follows the target at a limited speed and stays on the road', () => {
    const simulation = simulationWith(10, [FAR_BOSS]);
    simulation.moveTarget(-50);
    expect(simulation.targetX).toBe(SQUAD_LEFTMOST_X);
    simulation.step(0.1);
    expect(simulation.squadX).toBeCloseTo(ROAD_MIDDLE_X - 1.4);
    simulation.step(1);
    expect(simulation.squadX).toBeCloseTo(SQUAD_LEFTMOST_X);
    simulation.moveTarget(50);
    simulation.step(1);
    expect(simulation.squadX).toBeCloseTo(SQUAD_RIGHTMOST_X);
  });

  test('is drawn with at most 60 soldiers and is never wider than 3', () => {
    for (const squadSize of [1, 10, 60, 100_000]) {
      const simulation = simulationWith(squadSize, [FAR_BOSS]);
      const positions = simulation.squadSoldierPositions();
      expect(positions).toHaveLength(Math.min(60, squadSize));
      for (const { x } of positions) expect(Math.abs(x - simulation.squadX)).toBeLessThanOrEqual(1.5);
    }
  });
});

describe('time', () => {
  test('gives the same run however it is cut into frames', () => {
    const stagePlan = generateStagePlan(3);
    const evenSimulation = new ShooterSimulation(stagePlan, 3);
    const unevenSimulation = new ShooterSimulation(stagePlan, 3);
    evenSimulation.moveTarget(LEFT_X);
    unevenSimulation.moveTarget(LEFT_X);
    for (let stepIndex = 0; stepIndex < 300; stepIndex += 1) evenSimulation.step(FIXED_STEP_SECONDS);
    for (let frameIndex = 0; frameIndex < 100; frameIndex += 1) {
      unevenSimulation.step(FIXED_STEP_SECONDS * 0.4);
      unevenSimulation.step(FIXED_STEP_SECONDS * 2.6);
    }
    expect(unevenSimulation.elapsedSeconds).toBe(evenSimulation.elapsedSeconds);
    expect(unevenSimulation.squadSize).toBe(evenSimulation.squadSize);
    expect(unevenSimulation.enemies()).toEqual(evenSimulation.enemies());
  });
});

describe('gates', () => {
  test('apply the side on which the middle of the squad stands', () => {
    for (const { targetX, squadSize } of [
      { targetX: ROAD_MIDDLE_X - 0.01, squadSize: 20 },
      { targetX: ROAD_MIDDLE_X, squadSize: 15 },
    ]) {
      const simulation = simulationWith(10, [gatesAt(SQUAD_LINE_Y - 0.4, TIMES_TWO, addSide(5)), FAR_BOSS]);
      simulation.moveTarget(targetX);
      const feedback = runSeconds(simulation, 0.5);
      expect(simulation.squadSize).toBe(squadSize);
      expect(simulation.gateRows()[0]?.takenSide).toBe(squadSize === 20 ? 'left' : 'right');
      expect(feedback.filter(({ kind }) => kind === 'gatePassed')).toHaveLength(1);
    }
  });

  test('that take the last soldier lose the stage', () => {
    const simulation = simulationWith(10, [gatesAt(SQUAD_LINE_Y - 0.2, addSide(-12), TIMES_TWO), FAR_BOSS]);
    simulation.moveTarget(LEFT_X);
    runSeconds(simulation, 1);
    expect(simulation.phase).toBe('lost');
    expect(simulation.lossCause).toBe('gate');
  });

  test('are raised by bullets up to their cap, through zero, and only on the side that is shot', () => {
    const simulation = simulationWith(20, [gatesAt(2, addSide(-8, 3), addSide(-8, 3)), FAR_BOSS]);
    simulation.moveTarget(LEFT_X);
    const feedback = runSeconds(simulation, 4);
    expect(simulation.gateRows()[0]?.left.amount).toBe(3);
    expect(simulation.gateRows()[0]?.right.amount).toBe(-8);
    expect(feedback).toContainEqual(expect.objectContaining({ kind: 'gateRaised', side: 'left' }));
  });

  test('stop bullets while they can be raised, and let them through at the cap or when they multiply', () => {
    const enemyHealthBehind = (left: GateSide): number => {
      const simulation = simulationWith(20, [gatesAt(6, left, TIMES_TWO), waveAt(1, LEFT_X, 1, 100), FAR_BOSS]);
      simulation.moveTarget(LEFT_X);
      runSeconds(simulation, 2);
      return simulation.enemies()[0]?.health ?? 0;
    };
    expect(enemyHealthBehind(addSide(5, 5000))).toBe(100);
    expect(enemyHealthBehind(addSide(5, 5))).toBeLessThan(100);
    expect(enemyHealthBehind(TIMES_TWO)).toBeLessThan(100);
  });

  test('stop exactly at the cap under the fire of a huge squad', () => {
    const simulation = simulationWith(1_000_000, [
      gatesAt(2, addSide(-990, 37, 0.001), addSide(5, 1_000_000_000, 0.001)),
      FAR_BOSS,
    ]);
    simulation.moveTarget(LEFT_X);
    let highestBulletCount = 0;
    for (let stepIndex = 0; stepIndex < 120; stepIndex += 1) {
      simulation.step(FIXED_STEP_SECONDS);
      highestBulletCount = Math.max(highestBulletCount, simulation.bullets().length);
    }
    expect(simulation.gateRows()[0]?.left.amount).toBe(37);
    expect(highestBulletCount).toBeLessThanOrEqual(150);
    simulation.moveTarget(RIGHT_X);
    runSeconds(simulation, 2);
    const raisedAmount = simulation.gateRows()[0]?.right.amount ?? 0;
    expect(Number.isInteger(raisedAmount)).toBe(true);
    expect(raisedAmount).toBeLessThanOrEqual(1_000_000_000);
    runSeconds(simulation, 3);
    expect(Number.isInteger(simulation.squadSize)).toBe(true);
    expect(simulation.squadSize).toBeGreaterThan(1_000_000);
  });
});

describe('enemies', () => {
  test('that are not shot cost one soldier for each point of health', () => {
    // Behind the muzzles from the start, so that no bullet can hit them.
    const simulation = simulationWith(20, [waveAt(SQUAD_LINE_Y - 0.1, ROAD_MIDDLE_X, 3, 2), FAR_BOSS]);
    simulation.start();
    const feedback = runSeconds(simulation, 0.5);
    expect(simulation.squadSize).toBe(14);
    expect(simulation.enemies()).toEqual([]);
    const lostCount = feedback.reduce((sum, entry) => sum + (entry.kind === 'soldiersLost' ? entry.count : 0), 0);
    expect(lostCount).toBe(6);
  });

  test('with parts of a health point cost the same as their sum', () => {
    const simulation = simulationWith(20, [waveAt(SQUAD_LINE_Y - 0.1, ROAD_MIDDLE_X, 3, 1.5), FAR_BOSS]);
    simulation.start();
    runSeconds(simulation, 0.5);
    expect(simulation.squadSize).toBe(16);
  });

  test('that are shot in time cost nothing', () => {
    const simulation = simulationWith(20, [waveAt(2, ROAD_MIDDLE_X, 6, 1), FAR_BOSS]);
    simulation.start();
    const feedback = runSeconds(simulation, 6);
    expect(simulation.squadSize).toBe(20);
    expect(feedback.filter(({ kind }) => kind === 'enemyDied')).toHaveLength(6);
  });

  test('reach a squad that stands at the other rail, and one that runs from side to side', () => {
    for (const isRunning of [false, true]) {
      const simulation = simulationWith(50, [waveAt(8, 1, 6, 1), FAR_BOSS]);
      simulation.moveTarget(SQUAD_RIGHTMOST_X);
      for (let halfSecond = 0; halfSecond < 12; halfSecond += 1) {
        if (isRunning) simulation.moveTarget(halfSecond % 2 === 0 ? SQUAD_LEFTMOST_X : SQUAD_RIGHTMOST_X);
        runSeconds(simulation, 0.5);
      }
      expect(simulation.enemies()).toEqual([]);
    }
  });

  test('lose the stage for the player when they are as many as the squad', () => {
    const simulation = simulationWith(6, [waveAt(SQUAD_LINE_Y - 0.1, ROAD_MIDDLE_X, 3, 2), FAR_BOSS]);
    simulation.start();
    runSeconds(simulation, 0.5);
    expect(simulation.phase).toBe('lost');
    expect(simulation.lossCause).toBe('army');
    expect(simulation.squadSize).toBe(0);
  });
});

describe('damage', () => {
  test('that one enemy does not need goes on to the enemy behind it', () => {
    // One soldier fires one bullet of 0.15 in a volley: it must kill both of the enemies in one column.
    const simulation = simulationWith(1, [
      { kind: 'wave', atSecond: secondWhenAt(8, ENEMY_SPEED), centerX: ROAD_MIDDLE_X, width: 0.6, enemyCount: 2, healthPerEnemy: 0.07 },
      FAR_BOSS,
    ]);
    simulation.start();
    runSeconds(simulation, 0.25 + 0.35);
    expect(simulation.enemies()).toEqual([]);
  });

  test('is the same for a squad with more soldiers than muzzles', () => {
    const simulation = simulationWith(300, [bossAt(5, 1000)]);
    simulation.start();
    // Two volleys of 300 * 0.6 / 4 have arrived, and the third is on its way.
    runSeconds(simulation, 0.85);
    expect(simulation.enemies()[0]?.health).toBeCloseTo(1000 - 2 * 45);
  });
});

describe('the boss', () => {
  test('costs its remaining health and then the stage is won', () => {
    const simulation = simulationWith(100, [bossAt(SQUAD_LINE_Y - 1, 30)]);
    simulation.start();
    const feedback = runSeconds(simulation, 0.1);
    expect(simulation.phase).toBe('won');
    expect(simulation.squadSize).toBe(70);
    expect(feedback).toContainEqual(expect.objectContaining({ kind: 'bossDied' }));
  });

  test('wins against a squad of the same size', () => {
    const simulation = simulationWith(30, [bossAt(SQUAD_LINE_Y - 1, 30)]);
    simulation.start();
    runSeconds(simulation, 0.1);
    expect(simulation.phase).toBe('lost');
    expect(simulation.lossCause).toBe('boss');
  });

  test('does not end the stage while enough enemies are left to beat the squad', () => {
    const simulation = simulationWith(100, [bossAt(SQUAD_LINE_Y - 1, 10), waveAt(-20, ROAD_MIDDLE_X, 6, 20)]);
    simulation.start();
    runSeconds(simulation, 0.2);
    expect(simulation.squadSize).toBe(90);
    expect(simulation.phase).toBe('running');
    runSeconds(simulation, 20);
    expect(simulation.phase).toBe('won');
  });
});

describe('after the end', () => {
  test('things go on moving but the result does not change', () => {
    const lostSimulation = simulationWith(5, [
      waveAt(SQUAD_LINE_Y - 0.1, ROAD_MIDDLE_X, 3, 2),
      waveAt(5, ROAD_MIDDLE_X, 3, 2),
      gatesAt(11, TIMES_TWO, TIMES_TWO),
      FAR_BOSS,
    ]);
    lostSimulation.start();
    runSeconds(lostSimulation, 0.5);
    expect(lostSimulation.phase).toBe('lost');
    const highestEnemyY = Math.min(...lostSimulation.enemies().map(({ y }) => y));
    runSeconds(lostSimulation, 1.5);
    expect(Math.min(...lostSimulation.enemies().map(({ y }) => y))).toBeGreaterThan(highestEnemyY + 2);
    expect(lostSimulation.squadSize).toBe(0);

    const wonSimulation = simulationWith(100, [
      bossAt(SQUAD_LINE_Y - 1, 30),
      waveAt(SQUAD_LINE_Y - 3, 1, 3, 2),
      gatesAt(11, TIMES_TWO, TIMES_TWO),
    ]);
    wonSimulation.start();
    runSeconds(wonSimulation, 4);
    expect(wonSimulation.phase).toBe('won');
    expect(wonSimulation.squadSize).toBe(70);
    expect(wonSimulation.gateRows().every(({ takenSide }) => takenSide === null)).toBe(true);
  });
});

describe('feedback', () => {
  test('is given once, and does not pile up when nobody takes it', () => {
    const simulation = simulationWith(500, [gatesAt(0, addSide(0, 100_000, 0.5), TIMES_TWO), FAR_BOSS]);
    simulation.moveTarget(LEFT_X);
    for (let stepIndex = 0; stepIndex < 360; stepIndex += 1) simulation.step(FIXED_STEP_SECONDS);
    const feedback = simulation.takeFeedback();
    expect(feedback.length).toBeGreaterThan(0);
    expect(feedback.length).toBeLessThanOrEqual(200);
    expect(simulation.takeFeedback()).toEqual([]);
  });
});
