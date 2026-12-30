import {
  AnimationMixer,
  Bone,
  Group,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  type AnimationAction,
  type Object3D,
} from 'three';
import { clone as cloneWithSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { BRUTE_HEIGHT } from './bridge-layout';
import type { BossView, BridgeWorldView } from './bridge-world-view';
import { findClip, forEachMesh, standardMaterialOf, type AnimatedModel } from './scene-models';
import { paintZombieSkin } from './zombie-skin';

/**
 * The giant brute is the zombie itself with another body: its bones are stretched into a huge chest and belly with a
 * small bald head, and its skin is painted pink and its trousers red.
 */
const BONE_SCALES: Record<string, readonly [number, number, number]> = {
  Abdomen: [1.42, 1.12, 1.55],
  Torso: [1.12, 1.12, 0.95],
  Head: [0.44, 0.46, 0.46],
  UpperArmL: [1, 0.86, 1],
  UpperArmR: [1, 0.86, 1],
  LowerArmL: [0.82, 0.8, 0.82],
  LowerArmR: [0.82, 0.8, 0.82],
  UpperLegL: [1.25, 1, 1.25],
  UpperLegR: [1.25, 1, 1.25],
};
/** The zombie walks bent forward and hides its chest from the camera; the brute walks upright. */
const LEAN_BACK = -0.5;
const ARM_TURN_DOWN = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.75);
const STRETCHED_HEIGHT = 1.28;
const WALK_CYCLES_PER_SECOND = 0.6;

type Brute = {
  root: Group;
  mixer: AnimationMixer;
  walk: AnimationAction;
  fall: AnimationAction;
  bones: { bone: Object3D; scale: readonly [number, number, number] }[];
  abdomen: Object3D;
  arms: Object3D[];
  material: MeshLambertMaterial;
};

export type BruteBosses = { root: Group; update(view: BridgeWorldView): void };

export function createBruteBosses(model: AnimatedModel, count: number): BruteBosses {
  const root = new Group();
  const brutes = Array.from({ length: count }, () => createBrute(model));
  for (const brute of brutes) root.add(brute.root);
  return {
    root,
    update({ bosses }) {
      for (let index = 0; index < brutes.length; index++) {
        const brute = brutes[index]!;
        const boss = bosses[index];
        brute.root.visible = boss !== undefined;
        if (boss !== undefined) poseBrute(brute, boss);
      }
    },
  };
}

function createBrute(model: AnimatedModel): Brute {
  const figure = cloneWithSkeleton(model.figure);
  const material = new MeshLambertMaterial();
  forEachMesh(figure, (mesh) => {
    material.map ??= paintZombieSkin(standardMaterialOf(mesh).map, { skin: [242, 158, 150], trousers: [214, 34, 28] });
    mesh.material = material;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
  });
  const bones = Object.entries(BONE_SCALES).map(([name, scale]) => ({ bone: findBone(figure, name), scale }));
  const mixer = new AnimationMixer(figure);
  const root = new Group();
  root.add(figure);
  root.scale.setScalar(BRUTE_HEIGHT / STRETCHED_HEIGHT);
  return {
    root,
    mixer,
    walk: mixer.clipAction(findClip(model, 'Walk')).play(),
    fall: mixer.clipAction(findClip(model, 'Death')).play(),
    bones,
    abdomen: findBone(figure, 'Abdomen'),
    arms: [findBone(figure, 'UpperArmL'), findBone(figure, 'UpperArmR')],
    material,
  };
}

function findBone(figure: Object3D, name: string): Object3D {
  const bone = figure.getObjectByName(name);
  if (!(bone instanceof Bone)) throw new Error(`The zombie model has no bone named ${name}`);
  return bone;
}

const parentTurn = new Quaternion();
const localTurn = new Quaternion();

function poseBrute({ root, mixer, walk, fall, bones, abdomen, arms, material }: Brute, boss: BossView): void {
  root.position.set(boss.x, 0, boss.z);
  const isFalling = boss.fallSeconds !== null;
  walk.setEffectiveWeight(isFalling ? 0 : 1);
  fall.setEffectiveWeight(isFalling ? 1 : 0);
  walk.time = ((boss.walkSeconds * WALK_CYCLES_PER_SECOND) % 1) * walk.getClip().duration;
  fall.time = Math.min(0.95, (boss.fallSeconds ?? 0) / 1.1) * fall.getClip().duration;
  mixer.update(0);
  // The animation writes the pose of every bone, so the stretched body is put back on after it.
  for (const { bone, scale } of bones) bone.scale.set(scale[0], scale[1], scale[2]);
  if (!isFalling) {
    abdomen.rotateX(LEAN_BACK);
    root.updateMatrixWorld(true);
    // The arms of the zombie reach forward; those of the brute hang heavily at its sides.
    for (const arm of arms) {
      arm.parent!.getWorldQuaternion(parentTurn);
      localTurn.copy(parentTurn).invert().multiply(ARM_TURN_DOWN).multiply(parentTurn);
      arm.quaternion.premultiply(localTurn);
    }
  }
  const flash = Math.max(0, 1 - boss.secondsSinceHit / 0.12) * 0.16;
  material.emissive.setRGB(flash, flash * 0.55, flash * 0.4);
}
