import { expect, it } from 'vitest';
import { EXPLOSION_SECONDS, FALLEN_ZOMBIE_SECONDS, type ContainerCargo } from '../bridge-scene/bridge-world-view';
import { createWarmUpWorldView } from './warm-up-world-view';

it('holds everything that can appear in a stage', () => {
  const view = createWarmUpWorldView();
  expect(view.soldier.power).toBeGreaterThan(0);
  expect(view.zombies.count).toBeGreaterThan(0);
  expect(view.bosses.every((boss) => boss.isPresent)).toBe(true);
  expect(view.containers.filter(({ isPresent }) => isPresent).map(({ cargo }) => cargo).sort()).toEqual([
    'helicopter',
    'minigun',
  ] satisfies ContainerCargo[]);
  expect(view.panels.visible).toContain(1);
  expect(view.tracers.active).toContain(1);
  expect(Math.min(...view.explosions.ageSeconds)).toBeLessThan(EXPLOSION_SECONDS);
  expect(Math.min(...view.fallenZombies.ageSeconds)).toBeLessThan(FALLEN_ZOMBIE_SECONDS);
});
