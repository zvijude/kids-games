import { describe, expect, it } from 'vitest';
import { bridgeHudStateOf } from './bridge-hud-state';

describe('bridgeHudStateOf', () => {
  it('shows the drag hint only until the first touch', () => {
    const simulation = { phase: 'waiting', lossCause: null, soldierPower: 3 } as const;
    expect(bridgeHudStateOf({ stageNumber: 2, secondsSinceEnd: null, simulation })).toEqual({
      stageNumber: 2,
      soldierPower: 3,
      isDragHintShown: true,
      isWinCardShown: false,
      lossLine: null,
    });
    const running = { ...simulation, phase: 'running' } as const;
    expect(bridgeHudStateOf({ stageNumber: 2, secondsSinceEnd: null, simulation: running }).isDragHintShown).toBe(false);
  });

  it('shows the fall of the last boss before the win card', () => {
    const simulation = { phase: 'won', lossCause: null, soldierPower: 7 } as const;
    expect(bridgeHudStateOf({ stageNumber: 2, secondsSinceEnd: 0.2, simulation }).isWinCardShown).toBe(false);
    expect(bridgeHudStateOf({ stageNumber: 2, secondsSinceEnd: 1, simulation }).isWinCardShown).toBe(true);
  });

  it('names the cause of a loss at once', () => {
    const simulation = { phase: 'lost', lossCause: 'boss', soldierPower: 7 } as const;
    expect(bridgeHudStateOf({ stageNumber: 2, secondsSinceEnd: 0, simulation }).lossLine).toBe('הבוס הגיע אל החייל');
  });
});
