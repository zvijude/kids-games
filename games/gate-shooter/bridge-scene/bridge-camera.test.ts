import { describe, expect, it } from 'vitest';
import { SEEN_FAR_Z, visibleHalfWidth } from './bridge-camera';
import { HIDDEN_FAR_Z, LEFT_LANE, PANEL_SIZE, RAIL_REACH, RIGHT_LANE, SOLDIER_Z } from './bridge-layout';

const RAIL_TOP_Y = 1.41;

describe('the bridge in the picture', () => {
  it.each([
    [375, 812],
    [412, 915],
  ])('shows the whole deck with its rails beside the soldier on a screen of %i by %i', (width, height) => {
    const deckHalfWidth = Math.max(-LEFT_LANE.minX, RIGHT_LANE.maxX) + RAIL_REACH;
    const shownHalfWidth = visibleHalfWidth(width / height, RAIL_TOP_Y, SOLDIER_Z);
    expect(shownHalfWidth).toBeGreaterThan(deckHalfWidth);
    // And no wider than needed, or everything on the bridge gets small.
    expect(shownHalfWidth).toBeLessThan(deckHalfWidth * 1.12);
  });

  it('ends before the place where things appear', () => {
    expect(HIDDEN_FAR_Z).toBeLessThan(SEEN_FAR_Z - 2);
  });

  it('has room for a panel with its rails between the edges of the gate lane', () => {
    expect(PANEL_SIZE.width + 0.3).toBeLessThan(RIGHT_LANE.maxX - RIGHT_LANE.minX);
  });
});
