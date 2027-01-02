import { describe, expect, test } from 'vitest';
import { HIDDEN_FAR_Z, PANEL_X } from '../bridge-scene/bridge-layout';
import { ORDINARY_ZOMBIE, FALLEN_ZOMBIE_SECONDS, type BossView } from '../bridge-scene/bridge-world-view';
import { BOMB_BOSS_HEALTH_SHARE, BOMB_WAVE_SECONDS } from './bomb-rules';
import { ZOMBIE_COLUMN_COUNT, type PlannedBoss } from './bridge-stage-plan';
import { STEP_SECONDS } from './game-step';
import { breakContainer, startPowerUpStage, stepUntil } from './power-up-test-stage';

describe('a bomb', () => {
  test('drops the largest horde from the soldier to the far end, and every one of them is seen falling', () => {
    // More than were ever on the road at once in the ten stages, whoever played them.
    const zombies = Array.from({ length: ZOMBIE_COLUMN_COUNT * 20 }, (_, index) => ({
      kind: ORDINARY_ZOMBIE,
      column: index % ZOMBIE_COLUMN_COUNT,
      startZ: -25 - Math.floor(index / ZOMBIE_COLUMN_COUNT) * 1.3,
    }));
    const { simulation, container } = startPowerUpStage('bomb', -15, { zombies });
    const { view } = simulation;
    breakContainer(simulation, container);
    simulation.moveSoldier(PANEL_X);
    const horde = new Set(view.zombies.variety.slice(0, view.zombies.count));
    expect(horde.size).toBe(zombies.length);

    const stepsSeenFalling = new Map<number, number>();
    const fallsInStep: number[] = [];
    for (let step = 0; step < (BOMB_WAVE_SECONDS + FALLEN_ZOMBIE_SECONDS) / STEP_SECONDS + 5; step++) {
      simulation.step(STEP_SECONDS);
      const { ageSeconds, variety } = view.fallenZombies;
      let falls = 0;
      for (let slot = 0; slot < ageSeconds.length; slot++) {
        if (ageSeconds[slot] === 0) falls += 1;
        if (ageSeconds[slot]! < FALLEN_ZOMBIE_SECONDS) {
          stepsSeenFalling.set(variety[slot]!, (stepsSeenFalling.get(variety[slot]!) ?? 0) + 1);
        }
      }
      fallsInStep.push(falls);
      if (step + 1 === Math.round(BOMB_WAVE_SECONDS / STEP_SECONDS)) expect(view.zombies.count).toBe(0);
    }
    for (const variety of horde) {
      expect(stepsSeenFalling.get(variety)! * STEP_SECONDS).toBeGreaterThanOrEqual(FALLEN_ZOMBIE_SECONDS - STEP_SECONDS);
    }
    // A wave, and no cut: no moment drops a great part of them.
    expect(Math.max(...fallsInStep)).toBeLessThanOrEqual(ZOMBIE_COLUMN_COUNT * 2);
    expect(view.bombWave.isActive).toBe(false);
  });

  test('drops those that run at him too, and lets in those that come after it', () => {
    const { simulation, container } = startPowerUpStage('bomb', -20, {
      zombies: [
        ...[9, 11, 13].map((column) => ({ kind: ORDINARY_ZOMBIE, column, startZ: -9 })),
        { kind: ORDINARY_ZOMBIE, column: 12, startZ: HIDDEN_FAR_Z - 7 },
      ],
    });
    const { zombies } = simulation.view;
    stepUntil(simulation, () => zombies.z[0]! > -5);
    breakContainer(simulation, container);
    expect(zombies.count).toBe(3);
    simulation.step(BOMB_WAVE_SECONDS);
    expect(zombies.count).toBe(0);
    simulation.step(2);
    expect(zombies.count).toBe(1);
  });

  const MAX_HEALTH = 2001;
  const BOSS_MOMENTS: [string, PlannedBoss, (boss: BossView) => boolean][] = [
    ['a brute', { kind: 'brute', x: 1, startZ: -30, health: MAX_HEALTH }, ({ z }) => z > -29],
    ['a thrower', { kind: 'thrower', x: 1, startZ: -37, health: MAX_HEALTH }, ({ act }) => act === 'throwing'],
    // It crosses the wave within one step.
    ['a charging charger', { kind: 'charger', x: 1, startZ: -34, health: MAX_HEALTH }, ({ act }) => act === 'charging'],
  ];

  test.each(BOSS_MOMENTS)('takes its part of the health of %s once, and does not kill it', (_, planned, isMoment) => {
    const { simulation, container } = startPowerUpStage('bomb', -24, { bosses: [planned] });
    const boss = simulation.view.bosses[0]!;
    stepUntil(simulation, () => isMoment(boss));
    breakContainer(simulation, container);
    simulation.moveSoldier(PANEL_X);
    expect(boss.health).toBe(MAX_HEALTH);
    simulation.step(BOMB_WAVE_SECONDS + 0.5);
    expect(boss.health).toBe(MAX_HEALTH - Math.round(MAX_HEALTH * BOMB_BOSS_HEALTH_SHARE));
    expect(simulation.phase).toBe('running');
  });

  test('kills a last boss that has little health left and the horde around it, and that wins the stage', () => {
    const { simulation, container } = startPowerUpStage('bomb', -15, {
      bosses: [{ kind: 'brute', x: 1, startZ: -25, health: MAX_HEALTH }],
      zombies: [-20, -40].map((startZ) => ({ kind: ORDINARY_ZOMBIE, column: 12, startZ })),
    });
    const { bosses, bombWave, zombies } = simulation.view;
    breakContainer(simulation, container);
    simulation.moveSoldier(PANEL_X);
    bosses[0]!.health = Math.round(MAX_HEALTH * BOMB_BOSS_HEALTH_SHARE);
    stepUntil(simulation, () => bosses[0]!.fallSeconds !== null);
    // The wave has not come yet to the one who is far behind the boss.
    expect(zombies.count).toBe(1);
    expect(simulation.phase).toBe('running');
    stepUntil(simulation, () => zombies.count === 0);
    expect(simulation.phase).toBe('won');
    expect(bosses[0]!.fallSeconds).toBeLessThan(BOMB_WAVE_SECONDS);
    // It ends with the stage.
    expect(bombWave.isActive).toBe(false);
  });
});
