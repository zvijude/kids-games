import { BoxGeometry, ConeGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshLambertMaterial } from 'three';
import { FALLEN_ARMOUR_SECONDS, RUNNER_REAR_SECONDS, RUNNER_ZOMBIE, type BridgeWorldView } from './bridge-world-view';

const ARMOUR = { width: 1.1, height: 1.1, depth: 0.16, y: 0.95, aheadZ: 0.55, color: '#8f9bab' };
const RUNNER_SPIKE = { radius: 0.34, height: 0.9, y: 2.3, rearingY: 3, color: '#ff9d1e' };

export type ZombieKindFigures = { root: Group; update(view: BridgeWorldView): void };

/**
 * What tells an armoured zombie and a runner from the others, over the picture that zombie-horde.ts draws of each: a
 * plate before the one, which flies off when it falls, and a spike above the other, which goes up while it rears.
 */
export function createZombieKindFigures(zombieCapacity: number, fallenArmourCapacity: number): ZombieKindFigures {
  const plates = createFigures(
    new BoxGeometry(ARMOUR.width, ARMOUR.height, ARMOUR.depth),
    ARMOUR.color,
    zombieCapacity + fallenArmourCapacity,
  );
  const spikes = createFigures(
    new ConeGeometry(RUNNER_SPIKE.radius, RUNNER_SPIKE.height, 10).rotateX(Math.PI),
    RUNNER_SPIKE.color,
    zombieCapacity,
  );
  const root = new Group();
  root.add(plates, spikes);
  const matrix = new Matrix4();

  return {
    root,
    update({ zombies, fallenArmour }) {
      plates.count = 0;
      spikes.count = 0;
      for (let index = 0; index < zombies.count; index++) {
        const x = zombies.x[index]!;
        const z = zombies.z[index]!;
        if (zombies.armourLeft[index]! > 0) {
          plates.setMatrixAt(plates.count++, matrix.makeTranslation(x, ARMOUR.y, z + ARMOUR.aheadZ));
        }
        if (zombies.kind[index] === RUNNER_ZOMBIE) {
          const seconds = zombies.secondsSinceReared[index]!;
          const isRearing = seconds >= 0 && seconds < RUNNER_REAR_SECONDS;
          spikes.setMatrixAt(
            spikes.count++,
            matrix.makeTranslation(x, isRearing ? RUNNER_SPIKE.rearingY : RUNNER_SPIKE.y, z),
          );
        }
      }
      for (let slot = 0; slot < fallenArmour.capacity; slot++) {
        const age = fallenArmour.ageSeconds[slot]! / FALLEN_ARMOUR_SECONDS;
        if (age >= 1) continue;
        // Up and down again, and lying on the road at the end.
        matrix.makeRotationX((-Math.PI / 2) * Math.min(1, age * 1.3));
        matrix.setPosition(
          fallenArmour.x[slot]! + (fallenArmour.variety[slot]! - 0.5) * age * 1.6,
          Math.max(0.1, ARMOUR.y * (1 - age) + Math.sin(age * Math.PI) * 0.9),
          fallenArmour.z[slot]! + ARMOUR.aheadZ + age * 0.5,
        );
        plates.setMatrixAt(plates.count++, matrix);
      }
      for (const mesh of [plates, spikes]) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function createFigures(geometry: BoxGeometry | ConeGeometry, color: string, capacity: number): InstancedMesh {
  const mesh = new InstancedMesh(geometry, new MeshLambertMaterial({ color }), capacity);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}
