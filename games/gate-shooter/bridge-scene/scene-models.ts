import {
  Bone,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  type AnimationClip,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import containerUrl from '../models/container.glb?url';
import helicopterUrl from '../models/helicopter.glb?url';
import soldierUrl from '../models/soldier.glb?url';
import zombieUrl from '../models/zombie.glb?url';

export type AnimatedModel = { figure: Object3D; clips: AnimationClip[] };
export type SceneModels = {
  soldier: AnimatedModel;
  zombie: AnimatedModel;
  container: Object3D;
  helicopter: Object3D;
};

export async function loadSceneModels(): Promise<SceneModels> {
  const loader = new GLTFLoader();
  const [soldier, zombie, container, helicopter] = await Promise.all(
    [soldierUrl, zombieUrl, containerUrl, helicopterUrl].map((url) => loader.loadAsync(url)),
  );
  return {
    soldier: { figure: soldier!.scene, clips: soldier!.animations },
    zombie: { figure: zombie!.scene, clips: zombie!.animations },
    container: container!.scene,
    helicopter: helicopter!.scene,
  };
}

/** Clip names in the files carry the name of the skeleton before a bar: "CharacterArmature|Run_Gun". */
export function findClip(model: AnimatedModel, name: string): AnimationClip {
  const clip = model.clips.find((candidate) => candidate.name === name || candidate.name.endsWith(`|${name}`));
  if (clip === undefined) throw new Error(`The model has no animation named ${name}`);
  return clip;
}

export function findBone(figure: Object3D, name: string): Bone {
  const bone = figure.getObjectByName(name);
  if (!(bone instanceof Bone)) throw new Error(`The model has no bone named ${name}`);
  return bone;
}

const parentTurn = new Quaternion();
const turnInParent = new Quaternion();

/** Turns a bone, with all that hangs on it, around the axes of the world and not around its own. */
export function turnBoneInWorld(bone: Bone, worldTurn: Quaternion): void {
  bone.parent!.getWorldQuaternion(parentTurn);
  turnInParent.copy(parentTurn).invert().multiply(worldTurn).multiply(parentTurn);
  bone.quaternion.premultiply(turnInParent);
}

export function standardMaterialOf(mesh: Mesh): MeshStandardMaterial {
  if (!(mesh.material instanceof MeshStandardMaterial)) throw new Error(`${mesh.name} has an unexpected material`);
  return mesh.material;
}

export function forEachMesh(root: Object3D, visit: (mesh: Mesh) => void): void {
  root.traverse((node) => {
    if (node instanceof Mesh) visit(node);
  });
}

/** Turns a model of many plainly coloured parts into one geometry with a colour per vertex: one draw instead of many. */
export function mergeModel(root: Object3D, colorOfMaterial: (materialName: string) => string): BufferGeometry {
  root.updateMatrixWorld(true);
  const parts: BufferGeometry[] = [];
  forEachMesh(root, (mesh) => {
    const part = new BufferGeometry();
    part.setAttribute('position', mesh.geometry.getAttribute('position').clone());
    part.setAttribute('normal', mesh.geometry.getAttribute('normal').clone());
    part.setIndex(mesh.geometry.getIndex());
    part.applyMatrix4(mesh.matrixWorld);
    parts.push(paintGeometry(part.toNonIndexed(), colorOfMaterial(standardMaterialOf(mesh).name)));
  });
  return mergeGeometries(parts);
}

/** Gives every vertex the same colour, and drops what would keep the geometry from merging with others. */
export function paintGeometry(geometry: BufferGeometry, colorText: string): BufferGeometry {
  const color = new Color(colorText);
  const count = geometry.getAttribute('position').count;
  const values = new Float32Array(count * 3);
  for (let vertex = 0; vertex < count; vertex++) color.toArray(values, vertex * 3);
  geometry.setAttribute('color', new Float32BufferAttribute(values, 3));
  geometry.deleteAttribute('uv');
  return geometry;
}
