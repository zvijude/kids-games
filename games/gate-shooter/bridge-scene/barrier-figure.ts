import { Color, DynamicDrawUsage, Euler, InstancedMesh, MathUtils, Matrix4, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import { LEFT_LANE, RIGHT_LANE } from './bridge-layout';
import { BARRIER_STRENGTH, type BridgeWorldView } from './bridge-world-view';
import { createSteelPlateGeometry } from './steel-plate';

/** The plates stand on a half circle round the soldier, this much wider than he is drawn. */
const RADIUS = { least: 0.75, bySize: 0.78 };
const PLATE_ANGLE = Math.PI / 5;
const PLATE = { width: 1, height: 0.85 };
/** Their tops lean away from him, so that the camera behind him sees their faces. */
const LEAN = 0.35;
/** So far inside the edge of the deck the middle of a plate stays, where the rail would cut through it. */
const EDGE_ROOM = 0.3;
const PLATE_FLIGHT_SECONDS = 0.55;
const HIT_LIGHT_SECONDS = 0.14;

/**
 * The place of each plate in the half circle, from -2 at his left to 2 at his right, in the order in which they are
 * lost from the last to the first: the sides go first, and the last one stands before him.
 */
const PLACE_BY_PLATE: readonly number[] = [0, 1, -1, 2, -2];

export type BarrierFigure = { mesh: InstancedMesh; update(view: BridgeWorldView, soldierSize: number): void };

/** As many steel plates round the soldier as his barrier has strength. Each hit throws off the ones that it took. */
export function createBarrierFigure(): BarrierFigure {
  const mesh = new InstancedMesh(
    createSteelPlateGeometry(PLATE.width, PLATE.height),
    new MeshLambertMaterial({ vertexColors: true }),
    BARRIER_STRENGTH,
  );
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const light = new Color();
  for (let plate = 0; plate < BARRIER_STRENGTH; plate++) mesh.setColorAt(plate, light.setScalar(1));

  const matrix = new Matrix4();
  const place = new Vector3();
  const rotation = new Quaternion();
  const turn = new Euler(0, 0, 0, 'YXZ');
  const scale = new Vector3();

  return {
    mesh,
    update({ barrier: { strength, secondsSinceHit, levelsInLastHit }, soldier }, soldierSize) {
      mesh.count = 0;
      if (soldier.power === 0) return;
      const radius = RADIUS.least + RADIUS.bySize * soldierSize;
      const hitLight = 1 + 1.6 * Math.max(0, 1 - secondsSinceHit / HIT_LIGHT_SECONDS);
      const flight = secondsSinceHit / PLATE_FLIGHT_SECONDS;
      const seenPlates = flight < 1 ? Math.min(BARRIER_STRENGTH, strength + levelsInLastHit) : strength;
      for (let plate = 0; plate < seenPlates; plate++) {
        const angle = PLACE_BY_PLATE[plate]! * PLATE_ANGLE;
        const isFlying = plate >= strength;
        const distance = radius + (isFlying ? flight * 3.2 : 0);
        const x = soldier.x + Math.sin(angle) * distance;
        place.set(
          isFlying ? x : MathUtils.clamp(x, LEFT_LANE.minX + EDGE_ROOM, RIGHT_LANE.maxX - EDGE_ROOM),
          isFlying ? 5.2 * flight - 5.6 * flight * flight : 0,
          soldier.z - Math.cos(angle) * distance,
        );
        turn.set(-LEAN - (isFlying ? flight * 7 : 0), -angle, isFlying ? flight * 3 : 0);
        // As wide as its share of the half circle, so that the plates of a large soldier still meet.
        const width = (2 * radius * Math.tan(PLATE_ANGLE / 2)) / PLATE.width;
        scale.set(width, 1, 1).multiplyScalar(isFlying ? 1 - flight ** 3 : 1);
        mesh.setMatrixAt(mesh.count, matrix.compose(place, rotation.setFromEuler(turn), scale));
        mesh.setColorAt(mesh.count, light.setScalar(hitLight));
        mesh.count += 1;
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    },
  };
}
