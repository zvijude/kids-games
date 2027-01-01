import { expect, it } from 'vitest';
import { SEEN_FAR_Z } from '../bridge-scene/bridge-camera';
import { CONTAINER_SIZE } from '../bridge-scene/bridge-layout';
import {
  ARMOURED_ZOMBIE,
  CIRCLE_MARK,
  CIRCLE_MARK_SECONDS,
  EXPLOSION_SECONDS,
  FALLEN_ARMOUR_SECONDS,
  FALLEN_ZOMBIE_SECONDS,
  LEFT_PANEL,
  ORDINARY_ZOMBIE,
  PLUS_PANEL,
  RED_PANEL,
  RIGHT_PANEL,
  RUNNER_ZOMBIE,
  SHOOTABLE_PANEL,
  STRIPE_MARK,
  WHOLE_PANEL,
  type BossKind,
  type ContainerCargo,
} from '../bridge-scene/bridge-world-view';
import { createWarmUpWorldView } from './warm-up-world-view';

it('holds everything that can appear in a stage', () => {
  const view = createWarmUpWorldView();
  expect(view.soldier.power).toBeGreaterThan(0);
  const { zombies, panels } = view;
  expect([...zombies.kind.subarray(0, zombies.count)]).toEqual([ORDINARY_ZOMBIE, ARMOURED_ZOMBIE, RUNNER_ZOMBIE]);
  expect(zombies.armourLeft[1]).toBeGreaterThan(0);
  expect(Math.min(...view.fallenArmour.ageSeconds)).toBeLessThan(FALLEN_ARMOUR_SECONDS);
  expect(view.bosses.filter(({ isPresent }) => isPresent).map(({ kind }) => kind).sort()).toEqual([
    'brute',
    'charger',
    'thrower',
  ] satisfies BossKind[]);
  // Stars go around the charger only while it is stunned, and the thrower holds its rock only between its throws.
  expect(view.bosses.find(({ kind }) => kind === 'charger')!.act).toBe('stunned');
  expect(view.bosses.find(({ kind }) => kind === 'thrower')!.act).toBe('standing');
  const { attackMarks } = view;
  expect(attackMarks.shape).toContain(STRIPE_MARK);
  const circle = attackMarks.shape.indexOf(CIRCLE_MARK);
  expect(circle).toBeGreaterThanOrEqual(0);
  // Its rock is in the air.
  expect(attackMarks.secondsSinceMarked[circle]).toBeGreaterThan(0);
  expect(attackMarks.secondsSinceMarked[circle]).toBeLessThan(CIRCLE_MARK_SECONDS);
  expect(view.containers.filter(({ isPresent }) => isPresent).map(({ cargo }) => cargo).sort()).toEqual([
    'barrier',
    'bomb',
    'freeze',
    'helicopter',
    'minigun',
  ] satisfies ContainerCargo[]);
  // All of each container is in the picture, or its cargo would not be built.
  for (const { frontZ } of view.containers) expect(frontZ - CONTAINER_SIZE.length).toBeGreaterThan(SEEN_FAR_Z);
  expect(view.freeze.secondsLeft).toBeGreaterThan(0);
  expect(view.bombWave.isActive).toBe(true);
  expect(view.bombWave.frontZ).toBeLessThan(0);
  expect(view.barrier.strength).toBeGreaterThan(0);
  const visiblePanels = [...panels.visible.keys()].filter((slot) => panels.visible[slot] === 1);
  // The halves of each kind look the same on both sides.
  expect(visiblePanels.map((slot) => [panels.kind[slot], panels.side[slot], panels.number[slot]])).toEqual([
    [PLUS_PANEL, WHOLE_PANEL, 1],
    [PLUS_PANEL, LEFT_PANEL, 1],
    [RED_PANEL, RIGHT_PANEL, -1],
    [SHOOTABLE_PANEL, WHOLE_PANEL, 1],
    [SHOOTABLE_PANEL, WHOLE_PANEL, 2],
    [SHOOTABLE_PANEL, WHOLE_PANEL, 3],
    [SHOOTABLE_PANEL, WHOLE_PANEL, 4],
  ]);
  expect(Math.max(...panels.fillShare)).toBeGreaterThan(0);
  expect(view.tracers.active).toContain(1);
  const burstsSeenNow = [...view.explosions.ageSeconds.keys()].filter(
    (slot) => view.explosions.ageSeconds[slot]! < EXPLOSION_SECONDS,
  );
  expect(burstsSeenNow.map((slot) => view.explosions.isDust[slot]).sort()).toEqual([0, 1]);
  expect(Math.min(...view.fallenZombies.ageSeconds)).toBeLessThan(FALLEN_ZOMBIE_SECONDS);
});
