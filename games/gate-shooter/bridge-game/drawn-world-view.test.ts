import { describe, expect, it } from 'vitest';
import { PANEL_X, SOLDIER_Z } from '../bridge-scene/bridge-layout';
import {
  CIRCLE_MARK,
  EXPLOSION_SECONDS,
  HIGHEST_SOLDIER_POWER,
  NO_MARK,
  STRIPE_MARK,
  type BridgeWorldView,
} from '../bridge-scene/bridge-world-view';
import { createSeededRandom } from '../seeded-random';
import { BridgeSimulation } from './bridge-simulation';
import { createBridgeStagePlan, type BridgeStagePlan } from './bridge-stage-plan';
import { blendShareOf, createDrawnWorld } from './drawn-world-view';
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
    for (const speed of speeds) expect(speed).toBeCloseTo(2.4, 2);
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
          expect(previousPlaces.zombieZ[index]).toBeLessThan(-79);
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
        const isNew = visibleBefore[slot] === 0;
        if (isNew) bornPanels += 1;
        const isOther = isNew
          ? Math.abs(panels.z[slot]! - previousPlaces.panelZ[slot]!) > 0.06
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
    for (const frameSeconds of evenFrames(90, 20)) {
      view.soldier.power = HIGHEST_SOLDIER_POWER;
      simulation.step(frameSeconds);
      const isMarkLive = view.attackMarks.shape.some((shape) => shape !== NO_MARK);
      const before = isMarkLive ? JSON.stringify(view) : '';
      const drawn = drawnWorld.readAt(simulation.blendShare, simulation.drawnSoldierX);
      if (!isMarkLive) continue;
      if (JSON.stringify(view) !== before) throw new Error('The picture wrote into the simulation');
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
