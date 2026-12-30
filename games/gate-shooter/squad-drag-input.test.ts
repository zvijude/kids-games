import { describe, expect, it } from 'vitest';
import {
  doesHeldFingerSteer,
  doesPointerDownStartDrag,
  draggedTargetX,
  pushedRoadEdge,
} from './squad-drag-input';
import { ROAD_WIDTH } from './stage-plan';

describe('draggedTargetX', () => {
  it('moves the target a quarter more than the finger', () => {
    expect(draggedTargetX(4.5, 80, 40)).toBe(7);
    expect(draggedTargetX(4.5, -80, 40)).toBe(2);
  });

  it('comes back from the rail at once, however far past it the finger went', () => {
    const clampToRoad = (x: number): number => Math.min(ROAD_WIDTH, Math.max(0, x));
    let targetX = 8;
    for (let moveIndex = 0; moveIndex < 20; moveIndex += 1) targetX = clampToRoad(draggedTargetX(targetX, 40, 40));
    expect(targetX).toBe(ROAD_WIDTH);
    expect(clampToRoad(draggedTargetX(targetX, -40, 40))).toBe(ROAD_WIDTH - 1.25);
  });
});

describe('pushedRoadEdge', () => {
  it('names the edge at which the target was stopped', () => {
    expect(pushedRoadEdge(-0.4, 0)).toBe('left');
    expect(pushedRoadEdge(9.2, 9)).toBe('right');
  });

  it('is empty while the target follows the finger', () => {
    expect(pushedRoadEdge(4.2, 4.2)).toBeNull();
  });
});

describe('doesPointerDownStartDrag', () => {
  it('starts on the road and not on the top bar', () => {
    expect(doesPointerDownStartDrag(false, 400, 72)).toBe(true);
    expect(doesPointerDownStartDrag(false, 40, 72)).toBe(false);
  });

  it('ignores a second finger', () => {
    expect(doesPointerDownStartDrag(true, 400, 72)).toBe(false);
  });
});

describe('doesHeldFingerSteer', () => {
  it('goes on into a stage that started by itself', () => {
    expect(doesHeldFingerSteer(false, 'running')).toBe(true);
  });

  it('does not start a stage that waits after the restart button', () => {
    expect(doesHeldFingerSteer(false, 'waiting')).toBe(false);
  });

  it('steers the stage it was put down on', () => {
    expect(doesHeldFingerSteer(true, 'waiting')).toBe(true);
    expect(doesHeldFingerSteer(true, 'running')).toBe(true);
  });
});
