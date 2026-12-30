import { describe, expect, it } from 'vitest';
import { LEFT_LANE, RIGHT_LANE } from './bridge-layout';
import { createDemoDriver } from './demo-driver';

describe('the demo of the bridge scene', () => {
  it('reaches the same moment whether time comes in long or in short pieces', () => {
    const inOnePiece = createDemoDriver(300, 0.35);
    const inFrames = createDemoDriver(300, 0.35);
    inOnePiece.advance(6);
    for (let frame = 0; frame < 6 * 144; frame++) inFrames.advance(1 / 144);
    expect(inFrames.view).toEqual(inOnePiece.view);
  });

  it('keeps the horde dense beside the containers after two minutes of shooting', () => {
    const driver = createDemoDriver(500, 0.35);
    const countInAlley = (): number => driver.view.zombies.z.filter((z) => z > -30).length;
    const atStart = countInAlley();
    driver.advance(120);
    expect(countInAlley()).toBeGreaterThan(atStart * 0.6);
  });

  it('brings a brute that fell back with full health', () => {
    const driver = createDemoDriver(200, 0.55);
    const falls = new Set<number>();
    for (let second = 0; second < 120; second++) {
      driver.advance(1);
      for (const [index, boss] of driver.view.bosses.entries()) if (boss.fallSeconds !== null) falls.add(index);
    }
    expect(falls.size).toBeGreaterThan(0);
    for (const boss of driver.view.bosses) expect(boss.health > 0 || boss.fallSeconds !== null).toBe(true);
  });

  it('counts the container down over the left side and starts it again', () => {
    const driver = createDemoDriver(200, -4);
    const seen: number[] = [];
    for (let step = 0; step < 200; step++) {
      driver.advance(0.1);
      seen.push(driver.view.containers[0]!.remainingHits);
    }
    expect(Math.min(...seen)).toBeLessThan(10);
    expect(Math.min(...seen)).toBeGreaterThan(0);
    expect(seen.some((hits, index) => index > 0 && hits > seen[index - 1]!)).toBe(true);
  });

  it('grows the squad over the right lane up to its cap, starts again, and keeps it on the bridge', () => {
    const driver = createDemoDriver(200, 99);
    const { squad } = driver.view;
    const counts: number[] = [];
    for (let step = 0; step < 300; step++) {
      driver.advance(0.1);
      counts.push(squad.count);
      for (let soldier = 0; soldier < squad.count; soldier++) {
        expect(squad.x[soldier]).toBeGreaterThan(LEFT_LANE.minX);
        expect(squad.x[soldier]).toBeLessThan(RIGHT_LANE.maxX);
      }
    }
    expect(Math.max(...counts)).toBe(squad.x.length);
    expect(counts.some((count, index) => index > 0 && count < counts[index - 1]!)).toBe(true);
  });

  it('runs with fewer zombies than columns', () => {
    const driver = createDemoDriver(1, 0.35);
    driver.advance(5);
    expect(driver.view.zombies.count).toBe(1);
  });
});
