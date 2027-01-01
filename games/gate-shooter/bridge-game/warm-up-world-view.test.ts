import { expect, it } from 'vitest';
import {
  CIRCLE_MARK,
  CIRCLE_MARK_SECONDS,
  EXPLOSION_SECONDS,
  FALLEN_ZOMBIE_SECONDS,
  STRIPE_MARK,
  type BossKind,
  type ContainerCargo,
} from '../bridge-scene/bridge-world-view';
import { createWarmUpWorldView } from './warm-up-world-view';

it('holds everything that can appear in a stage', () => {
  const view = createWarmUpWorldView();
  expect(view.soldier.power).toBeGreaterThan(0);
  expect(view.zombies.count).toBeGreaterThan(0);
  expect(view.bosses.filter(({ isPresent }) => isPresent).map(({ kind }) => kind).sort()).toEqual([
    'brute',
    'charger',
    'thrower',
  ] satisfies BossKind[]);
  const { attackMarks } = view;
  expect(attackMarks.shape).toContain(STRIPE_MARK);
  const circle = attackMarks.shape.indexOf(CIRCLE_MARK);
  expect(circle).toBeGreaterThanOrEqual(0);
  // Its rock is in the air.
  expect(attackMarks.secondsSinceMarked[circle]).toBeGreaterThan(0);
  expect(attackMarks.secondsSinceMarked[circle]).toBeLessThan(CIRCLE_MARK_SECONDS);
  expect(view.containers.filter(({ isPresent }) => isPresent).map(({ cargo }) => cargo).sort()).toEqual([
    'helicopter',
    'minigun',
  ] satisfies ContainerCargo[]);
  expect(view.panels.visible).toContain(1);
  expect(view.tracers.active).toContain(1);
  expect(Math.min(...view.explosions.ageSeconds)).toBeLessThan(EXPLOSION_SECONDS);
  expect(Math.min(...view.fallenZombies.ageSeconds)).toBeLessThan(FALLEN_ZOMBIE_SECONDS);
});
