import { describe, expect, test } from 'vitest';
import { PANEL_X } from '../bridge-scene/bridge-layout';
import { ARMOURED_ZOMBIE, ORDINARY_ZOMBIE, SPARK_BURST, type BridgeWorldView } from '../bridge-scene/bridge-world-view';
import { BULLET_DAMAGE_BY_POWER, type BridgeSimulation } from './bridge-simulation';
import { zombieColumnX } from './bridge-stage-plan';
import { STEP_SECONDS } from './game-step';
import { breakContainer, ENDLESS_HITS, startPlannedStage, startPowerUpStage, stepUntil } from './power-up-test-stage';
import { ARMOUR_BULLETS, ZOMBIE_HEALTH } from './zombie-rules';

const COLUMN = 10;
const ARMOURED = { kind: ARMOURED_ZOMBIE, column: COLUMN, startZ: -20 } as const;

function countOfYoung(ages: Float32Array): number {
  return ages.filter((age) => age < 100).length;
}

function activeTracers({ tracers }: BridgeWorldView): number {
  return tracers.active.filter((active) => active === 1).length;
}

/** What the armour and the crowd were after each step in which a bullet ended on something, until nobody is left. */
function bulletsOnColumn(simulation: BridgeSimulation): { armourLeft: number; zombies: number }[] {
  const { view } = simulation;
  const hits: { armourLeft: number; zombies: number }[] = [];
  let activeBefore = activeTracers(view);
  stepUntil(simulation, () => {
    const fired = view.soldier.secondsSinceShot === 0 ? 1 : 0;
    const active = activeTracers(view);
    if (active < activeBefore + fired) hits.push({ armourLeft: view.zombies.armourLeft[0]!, zombies: view.zombies.count });
    activeBefore = active;
    return view.zombies.count === 0;
  });
  return hits;
}

describe('the armour of a zombie', () => {
  test.each([1, 10])('takes the same number of bullets at power %i, each of them spent, and then he has full health', (power) => {
    const simulation = startPlannedStage({ zombies: [ARMOURED] }, zombieColumnX(COLUMN), power);
    const { view } = simulation;
    expect(view.zombies.kind[0]).toBe(ARMOURED_ZOMBIE);
    expect(view.zombies.armourLeft[0]).toBe(ARMOUR_BULLETS);
    const hits = bulletsOnColumn(simulation);
    const bare = { armourLeft: 0, zombies: 1 };
    const bulletsAfterArmour = Math.ceil(ZOMBIE_HEALTH / BULLET_DAMAGE_BY_POWER[power]!);
    const armoured = Array.from({ length: ARMOUR_BULLETS }, (_, index) => ({ armourLeft: ARMOUR_BULLETS - 1 - index, zombies: 1 }));
    // The bullet that kills him flies on with what is left of it, so it is not among those that ended.
    const spentOnBody = Array.from({ length: bulletsAfterArmour - 1 }, () => bare);
    expect(hits.slice(0, armoured.length + spentOnBody.length)).toEqual([...armoured, ...spentOnBody]);
    expect(countOfYoung(view.fallenArmour.ageSeconds)).toBe(1);
    expect(view.fallenZombies.kind[0]).toBe(ARMOURED_ZOMBIE);
  });

  test('throws sparks at each bullet that it takes', () => {
    const simulation = startPlannedStage({ zombies: [ARMOURED] }, zombieColumnX(COLUMN), 1);
    const { zombies, explosions } = simulation.view;
    for (let armourLeft = ARMOUR_BULLETS - 1; armourLeft >= 0; armourLeft--) {
      stepUntil(simulation, () => zombies.armourLeft[0] === armourLeft);
      const newest = explosions.ageSeconds.indexOf(Math.min(...explosions.ageSeconds));
      expect(explosions.look[newest]).toBe(SPARK_BURST);
      expect(explosions.z[newest]).toBeGreaterThan(zombies.z[0]!);
    }
  });

  test('covers whoever walks behind him, also from the strongest bullet', () => {
    const behind = { kind: ORDINARY_ZOMBIE, column: COLUMN, startZ: -22 } as const;
    const simulation = startPlannedStage({ zombies: [ARMOURED, behind] }, zombieColumnX(COLUMN), 10);
    const { zombies, fallenArmour } = simulation.view;
    stepUntil(simulation, () => zombies.armourLeft[0] === 0);
    expect(zombies.count).toBe(2);
    expect(countOfYoung(fallenArmour.ageSeconds)).toBe(1);
  });

  test('does not save him from the helicopter', () => {
    expectFallenWithArmour('helicopter');
  });

  test('does not save him from a bomb', () => {
    expectFallenWithArmour('bomb');
  });

  function expectFallenWithArmour(cargo: 'helicopter' | 'bomb'): void {
    const { simulation, container } = startPowerUpStage(cargo, -15, { zombies: [ARMOURED] });
    const { zombies, fallenZombies, fallenArmour } = simulation.view;
    breakContainer(simulation, container);
    simulation.moveSoldier(PANEL_X);
    expect(zombies.armourLeft[0]).toBe(ARMOUR_BULLETS);
    stepUntil(simulation, () => zombies.count === 0);
    expect(countOfYoung(fallenZombies.ageSeconds)).toBe(1);
    expect(countOfYoung(fallenArmour.ageSeconds)).toBe(1);
  }

  test('does not save him from a boss that charges', () => {
    const simulation = startPlannedStage(
      {
        bosses: [{ kind: 'charger', x: 0, startZ: -34, health: ENDLESS_HITS }],
        zombies: [8, 9, 10, 11, 12, 13].map((column) => ({ ...ARMOURED, column, startZ: -25 })),
      },
      PANEL_X,
      10,
    );
    const { bosses, zombies, fallenZombies, fallenArmour } = simulation.view;
    stepUntil(simulation, () => bosses[0]!.act === 'charging');
    expect(zombies.count).toBe(6);
    stepUntil(simulation, () => bosses[0]!.act !== 'charging');
    expect(countOfYoung(fallenZombies.ageSeconds)).toBeGreaterThan(0);
    expect(countOfYoung(fallenArmour.ageSeconds)).toBe(countOfYoung(fallenZombies.ageSeconds));
  });

  test('takes one level of power from the soldier like an ordinary one', () => {
    const simulation = startPlannedStage({ zombies: [ARMOURED] }, PANEL_X, 5);
    stepUntil(simulation, () => simulation.view.zombies.count === 0);
    expect(simulation.soldierPower).toBe(4);
    simulation.step(STEP_SECONDS);
    expect(simulation.phase).toBe('running');
  });
});
