import { describe, expect, it } from 'vitest';
import { createGoodPlayer } from './bridge-game/scripted-players';
import { StageSession } from './stage-session';

const FRAME_SECONDS = 1 / 60;
const alwaysFirstSeed = (): number => 0;

describe('StageSession', () => {
  it('stands until the first touch', () => {
    const session = new StageSession(1, alwaysFirstSeed);
    session.advance(1);
    expect(session.simulation.phase).toBe('waiting');
    session.touch();
    expect(session.simulation.phase).toBe('running');
  });

  it('moves the soldier by the length of the drag', () => {
    const session = new StageSession(1, alwaysFirstSeed);
    const startX = session.simulation.soldierTargetX;
    session.dragSoldier(1.5);
    session.dragSoldier(-0.5);
    expect(session.simulation.soldierTargetX).toBeCloseTo(startX + 1);
  });

  it('draws the soldier under the finger in a frame that brings no step, and the new world of a new stage', () => {
    const session = new StageSession(1, alwaysFirstSeed);
    session.touch();
    session.advance(FRAME_SECONDS);
    session.dragSoldier(1.5);
    session.advance(0);
    const drawnBefore = session.readDrawnView();
    expect(drawnBefore.soldier.x).toBe(session.simulation.soldierTargetX);
    expect(drawnBefore.soldier.x).not.toBe(session.simulation.view.soldier.x);
    session.restart();
    expect(session.readDrawnView().soldier).not.toBe(drawnBefore.soldier);
    expect(session.readDrawnView().soldier.x).toBe(session.simulation.soldierTargetX);
  });

  it('opens the same stage from its beginning after the restart button', () => {
    const session = new StageSession(3, alwaysFirstSeed);
    session.touch();
    session.advance(5);
    const { simulation } = session;
    session.restart();
    expect(session.simulation).not.toBe(simulation);
    expect(session.stageNumber).toBe(3);
    expect(session.simulation.phase).toBe('waiting');
  });

  it('reports a loss once, and then plays the same stage again by itself', () => {
    const session = new StageSession(3, alwaysFirstSeed);
    session.touch();
    const { simulation } = session;
    const results: string[] = [];
    for (let frame = 0; frame < 200 * 60 && session.simulation === simulation; frame++) {
      const result = session.advance(FRAME_SECONDS);
      if (result !== null) results.push(result);
    }
    expect(results).toEqual(['lost']);
    expect(session.stageNumber).toBe(3);
    expect(session.secondsSinceEnd).toBeNull();
    expect(session.simulation.phase).toBe('running');
  });

  it('reports a win once, and then plays the next stage by itself', () => {
    const session = new StageSession(1, alwaysFirstSeed);
    session.touch();
    const { simulation } = session;
    const player = createGoodPlayer(1);
    const results: string[] = [];
    for (let frame = 0; frame < 200 * 60 && session.simulation === simulation; frame++) {
      player(simulation);
      const result = session.advance(FRAME_SECONDS);
      if (result !== null) results.push(result);
    }
    expect(results).toEqual(['won']);
    expect(session.stageNumber).toBe(2);
    expect(session.simulation.phase).toBe('running');
  });
});
