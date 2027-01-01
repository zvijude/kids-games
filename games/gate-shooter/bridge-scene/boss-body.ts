import {
  AnimationMixer,
  Group,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  type AnimationAction,
  type Bone,
  type Mesh,
  type Object3D,
  type Texture,
} from 'three';
import { clone as cloneWithSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { BOSS_LOOK_BY_KIND } from './boss-look-by-kind';
import type { BossKind, BossView } from './bridge-world-view';
import { findBone, findClip, forEachMesh, standardMaterialOf, turnBoneInWorld, type AnimatedModel } from './scene-models';
import { paintZombieSkin } from './zombie-skin';

/**
 * The zombie that every boss is made of. Each slot of the view has one body, and it becomes the kind that is in the
 * slot: brute-figure.ts, charger-figure.ts and thrower-figure.ts say how each kind is built and how it moves.
 */
export type BossBody = {
  /** Stands where the boss stands. The parts that a kind adds to the zombie are its children, in units of the bridge. */
  root: Group;
  figure: Object3D;
  mixer: AnimationMixer;
  actions: Record<BossMove, AnimationAction>;
  bones: Record<BossBoneName, Bone>;
  /** The bones that are turned by hand after the animation, as the animation itself left them. */
  animatedTurns: { bone: Bone; turn: Quaternion }[];
  meshes: Mesh[];
  /** One for each slot and kind, since a hit lights up only one boss. The textures are shared by all the slots. */
  materials: Record<BossKind, MeshLambertMaterial>;
};

export type BossMove = 'walk' | 'run' | 'idle' | 'fall';
const CLIP_BY_MOVE: Record<BossMove, string> = { walk: 'Walk', run: 'Run', idle: 'Idle', fall: 'Death' };
const MOVES = Object.keys(CLIP_BY_MOVE) as BossMove[];

const SHAPED_BONES = [
  'Hips', 'Abdomen', 'Torso', 'Neck', 'Head', 'ShoulderL', 'ShoulderR', 'UpperArmL', 'UpperArmR', 'LowerArmL', 'LowerArmR',
  'UpperLegL', 'UpperLegR', 'LowerLegL', 'LowerLegR', 'FootL', 'FootR',
] as const;
export type BossBoneName = (typeof SHAPED_BONES)[number];

/** How a kind stretches the zombie. */
export type BossShape = {
  /** The whole figure, across the bridge, upward and along the bridge. */
  figure: readonly [number, number, number];
  /** Single bones, each along its own axes: the second number is along the bone. */
  bones: Partial<Record<BossBoneName, readonly [number, number, number]>>;
};

/** How much of each move is in the pose, and at which moment of its clip, from 0 to 1. */
export type BossMoves = Partial<Record<BossMove, { weight: number; moment: number }>>;

const UNSTRETCHED = [1, 1, 1] as const;
const FALL_SECONDS = 1.1;
/** In this time one pose goes over into the next one. */
const ACT_CHANGE_SECONDS = 0.22;

export type BossSkins = Record<BossKind, Texture>;

/** Painted once for all the slots: a texture that is first shown in the middle of a stage would freeze a frame. */
export function paintBossSkins(model: AnimatedModel): BossSkins {
  let original: Texture | null = null;
  forEachMesh(model.figure, (mesh) => {
    original ??= standardMaterialOf(mesh).map;
  });
  const paint = (kind: BossKind): Texture => paintZombieSkin(original, BOSS_LOOK_BY_KIND[kind].colors);
  return { brute: paint('brute'), charger: paint('charger'), thrower: paint('thrower') };
}

export function createBossBody(model: AnimatedModel, skins: BossSkins): BossBody {
  const figure = cloneWithSkeleton(model.figure);
  const meshes: Mesh[] = [];
  forEachMesh(figure, (mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    meshes.push(mesh);
  });
  const root = new Group();
  root.add(figure);
  const mixer = new AnimationMixer(figure);
  const play = (move: BossMove): AnimationAction => mixer.clipAction(findClip(model, CLIP_BY_MOVE[move])).play();
  const bones = Object.fromEntries(SHAPED_BONES.map((name) => [name, findBone(figure, name)])) as BossBody['bones'];
  return {
    root,
    figure,
    mixer,
    actions: { walk: play('walk'), run: play('run'), idle: play('idle'), fall: play('fall') },
    bones,
    animatedTurns: Object.values(bones).map((bone) => ({ bone, turn: bone.quaternion.clone() })),
    meshes,
    materials: {
      brute: new MeshLambertMaterial({ map: skins.brute }),
      charger: new MeshLambertMaterial({ map: skins.charger }),
      thrower: new MeshLambertMaterial({ map: skins.thrower, flatShading: true }),
    },
  };
}

/** Puts the animation on the body and stretches it. What a kind turns by hand comes after this. */
export function moveBody(body: BossBody, shape: BossShape, moves: BossMoves): void {
  const { figure, mixer, actions, bones, animatedTurns } = body;
  for (const move of MOVES) {
    const action = actions[move];
    action.setEffectiveWeight(moves[move]?.weight ?? 0);
    action.time = (moves[move]?.moment ?? 0) * action.getClip().duration;
  }
  // The mixer writes a bone only when its animation moved. On a fast screen some frames come without a step of the game,
  // and there the turns that are added by hand would pile up on those of the frame before.
  for (const { bone, turn } of animatedTurns) bone.quaternion.copy(turn);
  mixer.update(0);
  for (const { bone, turn } of animatedTurns) turn.copy(bone.quaternion);
  figure.scale.set(...shape.figure);
  for (const name of SHAPED_BONES) bones[name].scale.set(...(shape.bones[name] ?? UNSTRETCHED));
}

/** The fall is the same in every kind. */
export function fallingMoves(fallSeconds: number): BossMoves {
  return { fall: { weight: 1, moment: Math.min(0.95, fallSeconds / FALL_SECONDS) } };
}

/** From 0 when the act began to 1 once its pose has wholly taken the place of the one before it. */
export function actChange({ actSeconds }: BossView): number {
  return smooth(actSeconds / ACT_CHANGE_SECONDS);
}

/** From 0 to 1, slow at both ends. */
export function smooth(way: number): number {
  const kept = Math.min(1, Math.max(0, way));
  return kept * kept * (3 - 2 * kept);
}

export function cycle(value: number): number {
  return value - Math.floor(value);
}

const ACROSS = new Vector3(1, 0, 0);
const ALONG = new Vector3(0, 0, 1);
const worldTurn = new Quaternion();
const boneTurn = new Quaternion();
const direction = new Vector3();
const aimed = new Vector3();
const unturned = new Quaternion();

/** Bends the bone, with all that hangs on it, toward the player, or away from him when the angle is negative. */
export function bendForward(bone: Bone, radians: number): void {
  turnBoneInWorld(bone, worldTurn.setFromAxisAngle(ACROSS, radians));
}

/** Tilts the bone to a side of the bridge. */
export function bendAside(bone: Bone, radians: number): void {
  turnBoneInWorld(bone, worldTurn.setFromAxisAngle(ALONG, radians));
}

/** Points the bone this way in the world, whatever the animation does with it; with a `share` below 1 only part of it. */
export function pointBone(bone: Bone, x: number, y: number, z: number, share = 1): void {
  bone.getWorldQuaternion(boneTurn);
  direction.set(0, 1, 0).applyQuaternion(boneTurn);
  worldTurn.setFromUnitVectors(direction, aimed.set(x, y, z).normalize());
  turnBoneInWorld(bone, unturned.identity().slerp(worldTurn, share));
}
const boneAcross = new Vector3();
const boneUp = new Vector3();
const boneAhead = new Vector3();
const basis = new Matrix4();

/**
 * Puts a part where the bone is and turns it as the bone is turned, without the stretching of the bone. The matrices of
 * the body have to be up to date. `part` is a child of the root of the body.
 */
export function hangOnBone(part: Object3D, bone: Bone, body: BossBody): void {
  bone.matrixWorld.extractBasis(boneAcross, boneUp, boneAhead);
  boneUp.normalize();
  boneAcross.addScaledVector(boneUp, -boneAcross.dot(boneUp)).normalize();
  boneAhead.crossVectors(boneAcross, boneUp);
  basis.makeBasis(boneAcross, boneUp, boneAhead);
  part.quaternion.setFromRotationMatrix(basis);
  part.position.setFromMatrixPosition(bone.matrixWorld).sub(body.root.position);
}
