import {
  CylinderGeometry,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintGeometry } from './scene-models';

/** What the kinds of bosses wear and carry: built in code, in units of the bridge, and coloured by vertex. */
export const bossPartMaterial = new MeshLambertMaterial({ vertexColors: true, flatShading: true });

/** All the slots share the geometry, so that what one of them showed is ready for the others. */
export function createBossPart(geometry: BufferGeometry): Mesh {
  const mesh = new Mesh(geometry, bossPartMaterial);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** Joins geometries into one of a single draw. Each is given with its colour. */
export function mergeBossPart(pieces: readonly (readonly [BufferGeometry, string])[]): BufferGeometry {
  return mergeGeometries(
    pieces.map(([geometry, color]) => paintGeometry(geometry.index === null ? geometry : geometry.toNonIndexed(), color)),
  );
}

const upward = new Vector3(0, 1, 0);

/** A round bar from one point to another, as thick at each end as asked: horns and spikes are made of these. */
export function taperedBar(from: Vector3, to: Vector3, fromRadius: number, toRadius: number): BufferGeometry {
  const along = new Vector3().subVectors(to, from);
  const turn = new Quaternion().setFromUnitVectors(upward, along.clone().normalize());
  const middle = new Vector3().addVectors(from, to).multiplyScalar(0.5);
  return new CylinderGeometry(toRadius, fromRadius, along.length(), 8).applyQuaternion(turn).translate(middle.x, middle.y, middle.z);
}
