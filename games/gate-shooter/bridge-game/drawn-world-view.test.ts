import { describe, expect, it } from 'vitest';
import { DIVIDER_NEAR_Z, HIDDEN_FAR_Z, LEFT_LANE, PANEL_X, SOLDIER_Z } from '../bridge-scene/bridge-layout';
import {
  ORDINARY_ZOMBIE,
  RUNNER_REAR_SECONDS,
  RUNNER_SPEED,
  RUNNER_ZOMBIE,
  CIRCLE_MARK,
  EXPLOSION_SECONDS,
  FREEZE_SECONDS,
  HIGHEST_SOLDIER_POWER,
  NO_MARK,
  STRIPE_MARK,
  type BridgeWorldView,
} from '../bridge-scene/bridge-world-view';
import { createSeededRandom } from '../seeded-random';
import { BOMB_WAVE_SECONDS } from './bomb-rules';
import { BridgeSimulation } from './bridge-simulation';
import { createBridgeStagePlan, PANEL_SPEED, type BridgeStagePlan, type PlannedBoss } from './bridge-stage-plan';
import { blendShareOf, createDrawnWorld } from './drawn-world-view';
import { ENDLESS_HITS, startPlannedStage, startPowerUpStage, stepUntil } from './power-up-test-stage';
import { HIGHEST_SHOOTABLE_NUMBER } from './panel-rules';
import { RUNNER_REAR_Z } from './runner-rules';
import { createGoodPlayer } from './scripted-players';

const STEP_SECONDS = 1 / 60;

function evenFrames(framesPerSecond: number, seconds: number): number[] {
  return Array.from({ length: Math.round(seconds * framesPerSecond) }, () => 1 / framesPerSecond);
}

/** From 4 to 40 ms, as on a phone that is busy. */
function unevenFrames(seconds: number): number[] {
  const random = createSeededRandom(5);
  const frames: number[] = [];
  for (let played = 0; played < seconds; played += frames.at(-1)!) frames.push(0.004 + random() * 0.036);
  return frames;
}

const FRAME_SEQUENCES: [string, number[]][] = [
  ['60 Hz', evenFrames(60, 3)],
  ['90 Hz', evenFrames(90, 3)],
  ['120 Hz', evenFrames(120, 3)],
  ['uneven frames', unevenFrames(3)],
];

/** Every zombie carries a random number of its own, which finds it again wherever it is packed. */
function zombieIndex({ zombies }: BridgeWorldView, variety: number): number {
  return zombies.variety.subarray(0, zombies.count).indexOf(variety);
}

describe('blendShareOf', () => {
  it('goes from the previous step to the last one over the whole range of the unspent time', () => {
    expect(blendShareOf(-STEP_SECONDS / 2, STEP_SECONDS)).toBeCloseTo(0);
    expect(blendShareOf(0, STEP_SECONDS)).toBeCloseTo(0.5);
    expect(blendShareOf(STEP_SECONDS / 2, STEP_SECONDS)).toBeCloseTo(1);
  });
});

describe.each(FRAME_SEQUENCES)('the drawn world at %s', (_, frames) => {
  /** Stage 1 has no container to hold the zombies back, and from the gate lane the bullets hit nothing. */
  function playFrames(read: (drawn: BridgeWorldView, frameSeconds: number, simulation: BridgeSimulation) => void): void {
    const simulation = new BridgeSimulation(1, 1);
    const drawnWorld = createDrawnWorld(simulation.view, simulation.previousPlaces);
    simulation.start();
    simulation.moveSoldier(PANEL_X);
    for (const frameSeconds of frames) {
      simulation.step(frameSeconds);
      read(drawnWorld.readAt(simulation.blendShare, simulation.drawnSoldierX), frameSeconds, simulation);
    }
  }

  it('moves a walking zombie by the length of each frame', () => {
    let variety: number | null = null;
    let previousZ: number | null = null;
    const speeds: number[] = [];
    let seconds = 0;
    playFrames((drawn, frameSeconds) => {
      seconds += frameSeconds;
      // The first steps are not measured: until the second one there are no two steps of walking to draw between.
      if (seconds < 0.1) return;
      variety ??= drawn.zombies.variety[0]!;
      const z = drawn.zombies.z[zombieIndex(drawn, variety)]!;
      if (previousZ !== null) speeds.push((z - previousZ) / frameSeconds);
      previousZ = z;
    });
    expect(speeds.length).toBeGreaterThan(50);
    const { zombieWalkSpeed } = createBridgeStagePlan(1, 1);
    for (const speed of speeds) expect(speed).toBeCloseTo(zombieWalkSpeed, 2);
  });

  it('moves a bullet by the length of each frame', () => {
    const speeds: number[] = [];
    const previousZ = new Map<number, number>();
    playFrames(({ tracers }, frameSeconds) => {
      for (let slot = 0; slot < tracers.capacity; slot++) {
        const z = tracers.z[slot]!;
        const before = previousZ.get(slot);
        // Well away from the gun and from the end of its range, where a slot goes over to the next bullet.
        const isFlying = tracers.active[slot] === 1 && z < SOLDIER_Z - 4;
        if (isFlying && before !== undefined) speeds.push((before - z) / frameSeconds);
        if (isFlying) previousZ.set(slot, z);
        else previousZ.delete(slot);
      }
    });
    expect(speeds.length).toBeGreaterThan(500);
    for (const speed of speeds) expect(speed).toBeCloseTo(42, 1);
  });

  it('draws the soldier at the place of the finger of this very frame', () => {
    let fingerX = PANEL_X;
    playFrames((drawn, _frameSeconds, simulation) => {
      expect(drawn.soldier.x).toBeCloseTo(fingerX, 10);
      fingerX = fingerX > 0 ? fingerX - 0.37 : PANEL_X;
      simulation.moveSoldier(fingerX);
    });
  });
});

describe('the drawn world of whole stages', () => {
  it.each([[1, 1], [5, 4], [10, 9]])('never blends a thing with the one before it in its slot (stage %i)', (stage, seed) => {
    const simulation = new BridgeSimulation(stage, seed);
    const player = createGoodPlayer(seed);
    const { view, previousPlaces } = simulation;
    const zombiePlaces = new Map<number, { x: number; z: number }>();
    const tracerZ = view.tracers.z.slice();
    const panelZ = view.panels.z.slice();
    let comparedZombies = 0;
    let bornTracers = 0;
    let bornPanels = 0;
    simulation.start();
    for (let step = 0; step < 60 / STEP_SECONDS; step++) {
      const { zombies, tracers, panels } = view;
      zombiePlaces.clear();
      for (let index = 0; index < zombies.count; index++) {
        zombiePlaces.set(zombies.variety[index]!, { x: zombies.x[index]!, z: zombies.z[index]! });
      }
      tracerZ.set(tracers.z);
      const activeBefore = tracers.active.slice();
      panelZ.set(panels.z);
      const visibleBefore = panels.visible.slice();
      player(simulation);
      simulation.step(STEP_SECONDS);

      for (let index = 0; index < zombies.count; index++) {
        const before = zombiePlaces.get(zombies.variety[index]!);
        // One that has just entered comes from the far end, where nobody sees it.
        if (before === undefined) {
          expect(previousPlaces.zombieZ[index]).toBeLessThan(HIDDEN_FAR_Z + 1);
          continue;
        }
        comparedZombies += 1;
        if (previousPlaces.zombieX[index] !== before.x || previousPlaces.zombieZ[index] !== before.z) {
          throw new Error(`Step ${step}: zombie ${index} is blended with another one`);
        }
      }
      for (let slot = 0; slot < tracers.capacity; slot++) {
        if (tracers.active[slot] === 0) continue;
        // A bullet that hit a boss right before the soldier ended where the next one in its slot is after its first step.
        const isNew = activeBefore[slot] === 0 || tracers.z[slot]! > tracerZ[slot]!;
        if (isNew) bornTracers += 1;
        if (Math.abs(previousPlaces.tracerZ[slot]! - (isNew ? SOLDIER_Z - 1.7 : tracerZ[slot]!)) > 0.0001) {
          throw new Error(`Step ${step}: bullet ${slot} is blended with another one`);
        }
      }
      for (let slot = 0; slot < panels.capacity; slot++) {
        if (panels.visible[slot] === 0) continue;
        // One that was hidden at the highest power came down the road unseen, so it has its own place to be blended with.
        const isNew = visibleBefore[slot] === 0 && panels.secondsSinceShownAgain[slot] !== 0;
        if (isNew) bornPanels += 1;
        const isOther = isNew
          ? Math.abs(panels.z[slot]! - previousPlaces.panelZ[slot]!) > PANEL_SPEED * STEP_SECONDS + 0.001
          : previousPlaces.panelZ[slot] !== panelZ[slot];
        if (isOther) throw new Error(`Step ${step}: panel ${slot} is blended with another one`);
      }
    }
    expect(comparedZombies).toBeGreaterThan(1000);
    expect(bornTracers).toBeGreaterThan(view.tracers.capacity);
    expect(bornPanels).toBeGreaterThan(0);
  });

  it('does not bring back an effect that has ended, and never draws one before its beginning', () => {
    const simulation = new BridgeSimulation(5, 4);
    const player = createGoodPlayer(4);
    const drawnWorld = createDrawnWorld(simulation.view, simulation.previousPlaces);
    const { explosions } = simulation.view;
    const endedBefore = new Set<number>();
    // Counted and compared once: an expectation for each effect of each frame takes longer than the game itself.
    let wrongAges = 0;
    simulation.start();
    for (const frameSeconds of evenFrames(90, 40)) {
      player(simulation);
      const agesBefore = explosions.ageSeconds.slice();
      simulation.step(frameSeconds);
      const drawn = drawnWorld.readAt(simulation.blendShare, simulation.drawnSoldierX);
      for (let slot = 0; slot < explosions.capacity; slot++) {
        const age = drawn.explosions.ageSeconds[slot]!;
        if (explosions.ageSeconds[slot]! < agesBefore[slot]!) endedBefore.delete(slot);
        if (age < 0 || (endedBefore.has(slot) && age < EXPLOSION_SECONDS)) wrongAges += 1;
        if (age >= EXPLOSION_SECONDS) endedBefore.add(slot);
      }
    }
    expect(wrongAges).toBe(0);
  });

  it('blends the ages of the marks, and leaves the view of the simulation as it was', () => {
    const plan: BridgeStagePlan = {
      ...createBridgeStagePlan(5, 4),
      bosses: [
        { kind: 'charger', x: -1, startZ: -38, health: 1_000_000 },
        { kind: 'thrower', x: 2.5, startZ: -41, health: 1_000_000 },
      ],
    };
    const simulation = new BridgeSimulation(5, 4, plan);
    const { view } = simulation;
    const drawnWorld = createDrawnWorld(view, simulation.previousPlaces);
    const framesWithShape = { [STRIPE_MARK]: 0, [CIRCLE_MARK]: 0 };
    simulation.start();
    for (const [frame, frameSeconds] of evenFrames(90, 20).entries()) {
      view.soldier.power = HIGHEST_SOLDIER_POWER;
      simulation.step(frameSeconds);
      const isMarkLive = view.attackMarks.shape.some((shape) => shape !== NO_MARK);
      // Writing out the whole view in every frame takes so long that the test runs out of its time on a busy machine.
      const isViewCompared = isMarkLive && frame % 5 === 0;
      const before = isViewCompared ? JSON.stringify(view) : '';
      const drawn = drawnWorld.readAt(simulation.blendShare, simulation.drawnSoldierX);
      if (!isMarkLive) continue;
      if (isViewCompared && JSON.stringify(view) !== before) throw new Error('The picture wrote into the simulation');
      const secondsBehind = (1 - simulation.blendShare) * STEP_SECONDS;
      for (const shape of [STRIPE_MARK, CIRCLE_MARK] as const) {
        const slot = view.attackMarks.shape.indexOf(shape);
        if (slot < 0) continue;
        framesWithShape[shape] += 1;
        const age = view.attackMarks.secondsSinceMarked[slot]!;
        expect(drawn.attackMarks.shape[slot]).toBe(shape);
        expect(drawn.attackMarks.x[slot]).toBe(view.attackMarks.x[slot]);
        expect(drawn.attackMarks.secondsSinceMarked[slot]).toBeCloseTo(Math.max(0, age - secondsBehind), 10);
      }
    }
    expect(framesWithShape[STRIPE_MARK]).toBeGreaterThan(100);
    expect(framesWithShape[CIRCLE_MARK]).toBeGreaterThan(100);
  });

  it('stands still until the first touch, at any length of a frame', () => {
    const simulation = new BridgeSimulation(4, 1);
    const drawnWorld = createDrawnWorld(simulation.view, simulation.previousPlaces);
    const first = JSON.stringify(drawnWorld.readAt(simulation.blendShare, simulation.drawnSoldierX));
    for (const frameSeconds of unevenFrames(1)) {
      simulation.step(frameSeconds);
      expect(JSON.stringify(drawnWorld.readAt(simulation.blendShare, simulation.drawnSoldierX))).toBe(first);
    }
  });

  it('leaves the soldier where he fell', () => {
    const simulation = new BridgeSimulation(3, 1);
    const drawnWorld = createDrawnWorld(simulation.view, simulation.previousPlaces);
    simulation.start();
    while (simulation.phase !== 'lost') simulation.step(STEP_SECONDS);
    const { x } = simulation.view.soldier;
    simulation.moveSoldier(x + 3);
    expect(drawnWorld.readAt(simulation.blendShare, simulation.drawnSoldierX).soldier.x).toBe(x);
  });
});

describe.each([90, 120])('the drawn power-ups at %i Hz', (framesPerSecond) => {
  const FRAME_SECONDS = 1 / framesPerSecond;

  /** Lets the container break, which takes less than a second, and draws for that second and for `seconds` after it. */
  function drawFromBreak(
    { simulation, container }: ReturnType<typeof startPowerUpStage>,
    seconds: number,
    read: (drawn: BridgeWorldView, view: BridgeWorldView) => void,
  ): void {
    const drawnWorld = createDrawnWorld(simulation.view, simulation.previousPlaces);
    container.remainingHits = 1;
    for (let frame = 0; frame < (seconds + 1) * framesPerSecond; frame++) {
      simulation.step(FRAME_SECONDS);
      read(drawnWorld.readAt(simulation.blendShare, simulation.drawnSoldierX), simulation.view);
    }
  }

  it.each([
    ['a charger in its charge', { kind: 'charger', x: 1, startZ: -34, health: ENDLESS_HITS }],
    ['a rock in the air', { kind: 'thrower', x: 1, startZ: -37, health: ENDLESS_HITS }],
  ] satisfies [string, PlannedBoss][])('let %s stand still in a freeze, and never go back before or after it', (_, boss) => {
    const stage = startPowerUpStage('freeze', -24, { bosses: [boss] });
    const { view } = stage.simulation;
    stepUntil(stage.simulation, () =>
      boss.kind === 'charger'
        ? view.bosses[0]!.act === 'charging' && view.bosses[0]!.z > -26
        : view.attackMarks.secondsSinceMarked[0]! > 0.5,
    );
    const pictureOf = (drawn: BridgeWorldView): number[] => {
      const { actSeconds, walkSeconds, z } = drawn.bosses[0]!;
      return [actSeconds, walkSeconds, z, drawn.attackMarks.secondsSinceMarked[0]!];
    };
    const { act } = view.bosses[0]!;
    let before: number[] | null = null;
    let secondsLeftBefore = 0;
    let standingFrames = 0;
    drawFromBreak(stage, FREEZE_SECONDS, (drawn) => {
      // After the freeze the charge and the throw come to their end, and the next act begins at 0.
      if (drawn.bosses[0]!.act !== act) return;
      const now = pictureOf(drawn);
      const { secondsLeft } = drawn.freeze;
      // From the second frame of the freeze to the last one: the first is still on its way to the place where it stands.
      const isFrozen = secondsLeftBefore > 0 && secondsLeftBefore < FREEZE_SECONDS && secondsLeft > 0;
      if (isFrozen) {
        standingFrames += 1;
        expect(now).toEqual(before);
        expect(secondsLeftBefore - secondsLeft).toBeCloseTo(FRAME_SECONDS, 6);
      } else if (before !== null) {
        for (const [index, value] of now.entries()) expect(value).toBeGreaterThanOrEqual(before[index]!);
      }
      before = now;
      secondsLeftBefore = secondsLeft;
    });
    expect(standingFrames).toBeGreaterThan(FREEZE_SECONDS * framesPerSecond - 5);
  });

  it('move the wave of a bomb by the length of each frame', () => {
    let frontBefore: number | null = null;
    let movedFrames = 0;
    drawFromBreak(startPowerUpStage('bomb', -15), BOMB_WAVE_SECONDS - 0.05, ({ bombWave, soldier }) => {
      if (!bombWave.isActive) return;
      expect(bombWave.x).toBe(soldier.x);
      if (frontBefore !== null && frontBefore < 0) {
        movedFrames += 1;
        expect((frontBefore - bombWave.frontZ) / FRAME_SECONDS).toBeCloseTo(-HIDDEN_FAR_Z / BOMB_WAVE_SECONDS, 4);
        expect((bombWave.secondsSinceBlast / BOMB_WAVE_SECONDS) * HIDDEN_FAR_Z).toBeCloseTo(bombWave.frontZ, 4);
      }
      frontBefore = bombWave.frontZ;
    });
    expect(movedFrames).toBeGreaterThan(50);
  });

  it('show the strength of a barrier and the age of its last hit', () => {
    const stage = startPowerUpStage('barrier', -12, {
      zombies: Array.from({ length: 3 }, (_, index) => ({ kind: ORDINARY_ZOMBIE, column: 14, startZ: -14 - index * 3 })),
    });
    const strengths = new Set<number>();
    let ageBefore = Infinity;
    drawFromBreak(stage, 7, ({ barrier }, view) => {
      // From there his bullets do nothing, so the zombies reach him.
      if (view.barrier.strength > 0) stage.simulation.moveSoldier(PANEL_X);
      expect(barrier.strength).toBe(view.barrier.strength);
      strengths.add(barrier.strength);
      const age = barrier.secondsSinceHit;
      if (age > 0 && age > ageBefore && ageBefore > 0) expect(age - ageBefore).toBeCloseTo(FRAME_SECONDS, 6);
      ageBefore = age;
    });
    expect([...strengths]).toEqual([0, 5, 4, 3, 2]);
  });
});

describe.each([90, 120])('the drawn enemies and panels at %i Hz', (framesPerSecond) => {
  it('move a runner by the length of each frame, and never draw its rearing back', () => {
    const zombies = [{ kind: RUNNER_ZOMBIE, column: 10, startZ: RUNNER_REAR_Z - 1 }];
    // In line with it from the gate lane side, so that its way down the road is straight.
    const simulation = startPlannedStage({ zombies }, LEFT_LANE.maxX + 0.1, HIGHEST_SOLDIER_POWER);
    const drawnWorld = createDrawnWorld(simulation.view, simulation.previousPlaces);
    let before: { x: number; z: number; seconds: number } | null = null;
    let runningFrames = 0;
    while (simulation.view.zombies.count > 0) {
      simulation.step(1 / framesPerSecond);
      const drawn = drawnWorld.readAt(simulation.blendShare, simulation.drawnSoldierX).zombies;
      if (drawn.count === 0) break;
      const now = { x: drawn.x[0]!, z: drawn.z[0]!, seconds: drawn.secondsSinceReared[0]! };
      if (before !== null && before.seconds > 0) expect(now.seconds - before.seconds).toBeCloseTo(1 / framesPerSecond, 5);
      if (before !== null && before.seconds > RUNNER_REAR_SECONDS + STEP_SECONDS && now.z < DIVIDER_NEAR_Z) {
        runningFrames += 1;
        expect(Math.hypot(now.x - before.x, now.z - before.z) * framesPerSecond).toBeCloseTo(RUNNER_SPEED, 1);
      }
      before = now;
    }
    expect(runningFrames).toBeGreaterThan(100);
  });

  it('keep the halves of a row together, and show the number of a shootable panel as it is', () => {
    const panelRows = [{ content: 'redLeft', startZ: -20 }, { content: 'shootable', startZ: -30 }] as const;
    const simulation = startPlannedStage({ panelRows: [...panelRows] }, LEFT_LANE.maxX + 0.1, 3);
    const drawnWorld = createDrawnWorld(simulation.view, simulation.previousPlaces);
    let previousZ: number | null = null;
    for (let frame = 0; frame < 3 * framesPerSecond; frame++) {
      simulation.step(1 / framesPerSecond);
      const { panels } = drawnWorld.readAt(simulation.blendShare, simulation.drawnSoldierX);
      expect(panels.z[0]).toBe(panels.z[1]);
      // The first step has nothing before it to draw between.
      if (previousZ !== null && frame > 3) expect((panels.z[0]! - previousZ) * framesPerSecond).toBeCloseTo(PANEL_SPEED, 1);
      previousZ = panels.z[0]!;
      expect(panels.number).toBe(simulation.view.panels.number);
    }
  });

  it('move the growth of a panel that is shown again by the length of each frame', () => {
    const simulation = startPlannedStage({ panelRows: [{ content: 'plus', startZ: -40 }] }, 0, HIGHEST_SOLDIER_POWER);
    const drawnWorld = createDrawnWorld(simulation.view, simulation.previousPlaces);
    simulation.step(1);
    simulation.view.soldier.power = HIGHEST_SOLDIER_POWER - 1;
    let before: { age: number; z: number } | null = null;
    for (let frame = 0; frame < framesPerSecond; frame++) {
      simulation.step(1 / framesPerSecond);
      const { panels } = drawnWorld.readAt(simulation.blendShare, simulation.drawnSoldierX);
      const now = { age: panels.secondsSinceShownAgain[0]!, z: panels.z[0]! };
      // Until it is shown again its age is that of long ago.
      if (before !== null && before.age > 0 && before.age < 100) {
        expect(now.age - before.age).toBeCloseTo(1 / framesPerSecond, 5);
        expect((now.z - before.z) * framesPerSecond).toBeCloseTo(PANEL_SPEED, 1);
      }
      before = now;
    }
    expect(before!.age).toBeCloseTo(1, 1);
  });

  it('move the jump of a number that rose by the length of each frame', () => {
    const simulation = startPlannedStage({ panelRows: [{ content: 'shootable', startZ: -35 }] }, PANEL_X, 6);
    const drawnWorld = createDrawnWorld(simulation.view, simulation.previousPlaces);
    let ageBefore = Infinity;
    let jumps = 0;
    for (let frame = 0; frame < 4 * framesPerSecond; frame++) {
      simulation.step(1 / framesPerSecond);
      const age = drawnWorld.readAt(simulation.blendShare, simulation.drawnSoldierX).panels.secondsSinceNumberRose[0]!;
      if (age < ageBefore) jumps += 1;
      else if (ageBefore > 0 && ageBefore < 1) expect(age - ageBefore).toBeCloseTo(1 / framesPerSecond, 5);
      ageBefore = age;
    }
    // Its first age, and each number up to the highest.
    expect(jumps).toBe(HIGHEST_SHOOTABLE_NUMBER);
  });
});
