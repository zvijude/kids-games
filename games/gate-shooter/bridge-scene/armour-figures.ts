import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Euler,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FALLEN_ARMOUR_SECONDS, type BridgeWorldView } from './bridge-world-view';
import { frostAt, trembleAside } from './frost';
import { paintGeometry } from './scene-models';

/**
 * Before the whole knot of zombies that one of the game is drawn as, and higher than their heads, so that it is seen
 * over the row in front of it. `aheadZ` is more than the pictures of the zombies are drawn nearer to the camera.
 */
const SHIELD = { width: 1.75, height: 2.05, bottomY: 0.3, aheadZ: 1.05 };
/** Its top leans back to the zombie, which turns its face to the camera. */
const LEAN = -0.3;
const FROZEN_TINT = '#9fdcff';

export type ArmourFigures = { mesh: InstancedMesh; update(view: BridgeWorldView): void };

/** The steel shield of every armoured zombie, and those that fell, all in one draw. */
export function createArmourFigures(zombieCapacity: number, fallenArmourCapacity: number): ArmourFigures {
  const capacity = zombieCapacity + fallenArmourCapacity;
  const mesh = new InstancedMesh(createShieldGeometry(), new MeshLambertMaterial({ vertexColors: true, emissive: '#1a2028' }), capacity);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const tint = new Color(1, 1, 1);
  for (let index = 0; index < capacity; index++) mesh.setColorAt(index, tint);

  const white = new Color(1, 1, 1);
  const frozen = new Color(FROZEN_TINT);
  const matrix = new Matrix4();
  const place = new Vector3();
  const turn = new Euler();
  const rotation = new Quaternion();
  const scale = new Vector3();
  function add(size: number, frost: number): void {
    mesh.setMatrixAt(mesh.count, matrix.compose(place, rotation.setFromEuler(turn), scale.setScalar(size)));
    mesh.setColorAt(mesh.count, tint.lerpColors(white, frozen, frost));
    mesh.count += 1;
  }

  return {
    mesh,
    update({ zombies, fallenArmour, freeze }) {
      mesh.count = 0;
      for (let index = 0; index < zombies.count; index++) {
        if (zombies.armourLeft[index] === 0) continue;
        const z = zombies.z[index]!;
        const sway = Math.sin(zombies.stride[index]! * Math.PI * 2);
        place.set(
          zombies.x[index]! + trembleAside(freeze, zombies.variety[index]!),
          SHIELD.bottomY + SHIELD.height / 2 + Math.abs(sway) * 0.08,
          z + SHIELD.aheadZ,
        );
        turn.set(LEAN, 0, sway * 0.06);
        add(1, frostAt(freeze, z));
      }
      for (let slot = 0; slot < fallenArmour.capacity; slot++) {
        const age = fallenArmour.ageSeconds[slot]! / FALLEN_ARMOUR_SECONDS;
        if (age >= 1) continue;
        // High over the horde and aside, whirling with its face to the player, and down to the road before it.
        const side = fallenArmour.variety[slot]! < 0.5 ? -1 : 1;
        const z = fallenArmour.z[slot]!;
        place.set(
          fallenArmour.x[slot]! + side * age * 2.1,
          Math.max(0.15, SHIELD.bottomY + SHIELD.height / 2 + age * 8.4 - age * age * 9.6),
          z + SHIELD.aheadZ + age * 1.6,
        );
        turn.set(LEAN - Math.sin(age * Math.PI) * 0.7 - age * 0.9, 0, -side * age * 6);
        add(1 - 0.5 * age ** 4, frostAt(freeze, z));
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    },
  };
}

/** A riot shield of pale steel in a dark frame, with a round boss. Its middle is at 0 and its face looks along z. */
function createShieldGeometry(): BufferGeometry {
  const steel = '#cfd9e6';
  const frame = '#3b4757';
  const { width, height } = SHIELD;
  const box = (color: string, size: [number, number, number], x: number, y: number, z: number): BufferGeometry =>
    paintGeometry(new BoxGeometry(...size).translate(x, y, z).toNonIndexed(), color);
  const pieces = [
    box(frame, [width, height, 0.14], 0, 0, 0),
    box(steel, [width - 0.26, height - 0.26, 0.14], 0, 0, 0.05),
    box('#9fadbf', [0.2, height - 0.26, 0.16], 0, 0, 0.06),
    paintGeometry(new CylinderGeometry(0.46, 0.46, 0.1, 20).rotateX(Math.PI / 2).translate(0, 0, 0.14).toNonIndexed(), frame),
    paintGeometry(new SphereGeometry(0.36, 16, 10).scale(1, 1, 0.6).translate(0, 0, 0.16).toNonIndexed(), '#f4f8fd'),
  ];
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      pieces.push(
        paintGeometry(
          new SphereGeometry(0.1, 8, 6).translate(x * (width / 2 - 0.28), y * (height / 2 - 0.28), 0.12).toNonIndexed(),
          frame,
        ),
      );
    }
  }
  return mergeGeometries(pieces);
}
