import {
  AnimationClip,
  AnimationMixer,
  Color,
  Group,
  MathUtils,
  MeshLambertMaterial,
  Object3D,
  Quaternion,
  Vector3,
  type AnimationAction,
  type Mesh,
} from 'three';
import { LEFT_LANE, RIGHT_LANE } from './bridge-layout';
import type { BridgeWorldView, SoldierView } from './bridge-world-view';
import {
  findBone,
  findClip,
  forEachMesh,
  standardMaterialOf,
  turnBoneInWorld,
  type AnimatedModel,
} from './scene-models';
import { readSoldierLook } from './soldier-look-by-power';

const GUN = 'AK';
const GUN_SCALE = 0.62;
/** The end of the barrel, in the units of the gun's own node. */
const BARREL_END = new Vector3(0.0246, 0.0009, 0.0058);
/** The soldier fires all the time, so his chest and arms aim while his legs run. */
const UPPER_BODY_TRACK = /^(Abdomen|Torso|Neck|Head|Shoulder|UpperArm|LowerArm|Pinky|Middle|Index|Thumb)/;

const POWER_CHANGE_PER_SECOND = 9;
const POWER_UP_SWELL = { seconds: 0.45, share: 0.14 };
const HIT_SECONDS = 0.42;
const FALL_SECONDS = 0.8;
/** The gun jumps at each shot and settles before the next one. */
const RECOIL_SECONDS = 0.065;
const RECOIL_WEIGHT = 0.4;
/** So long after a shot he lowers the gun and breathes. */
const REST_AFTER_SECONDS = 0.35;
const REST_CHANGE_PER_SECOND = 9;
const SPEED_CHANGE_PER_SECOND = 14;
const RUN_FROM_SPEED = { start: 0.6, full: 5 };
/** At this sideways speed his legs are turned the most toward where he runs. */
const FULL_TURN_SPEED = 10;
const MOST_LEG_TURN = 1;
const MOST_LEAN = 0.11;
/** He holds the gun at his right side. Turned this much to the left, he has the end of it straight before him. */
const AIM_TURN = 0.107;
/** From the middle of his body to the end of the gun and to his shoulder, for size 1. */
const GUN_REACH = 1.67;
const SHOULDER_REACH = 0.5;

export type SoldierFigure = {
  root: Group;
  /** Where the end of his gun is after `update`, in the units of the bridge. */
  muzzle: Vector3;
  /** How many times larger than the model he is drawn now. */
  size(): number;
  update(view: BridgeWorldView, seconds: number): void;
};

/** What the drawing remembers from frame to frame, since the view of the game jumps where the picture must not. */
type Motion = {
  drawnSoldier: SoldierView;
  seconds: number;
  x: number;
  /** Between two levels while he changes. */
  power: number;
  speed: number;
  /** From 0, aiming, to 1, resting. */
  rest: number;
  /** Position in the cycle of the run, from 0 to 1. */
  stride: number;
};

export function createSoldierFigure(model: AnimatedModel): SoldierFigure {
  const { figure } = model;
  const materials = dressSoldier(figure);
  const gun = figure.getObjectByName(GUN);
  if (gun === undefined) throw new Error(`The soldier model has no ${GUN}`);
  // All the weapons of the model hang on the same hand. They are not found by name: a part of the sniper rifle has the
  // name of the second sniper rifle, which would stay in the hand.
  for (const held of gun.parent!.children) if (held instanceof Group) held.visible = held === gun;
  gun.scale.multiplyScalar(GUN_SCALE);
  const barrelEnd = new Object3D();
  barrelEnd.position.copy(BARREL_END);
  gun.add(barrelEnd);

  const root = new Group();
  root.add(figure);
  const hips = findBone(figure, 'Hips');
  const abdomen = findBone(figure, 'Abdomen');
  /** The bones that are turned by hand after the animation, as the animation itself left them. */
  const animatedTurns = [hips, abdomen].map((bone) => ({ bone, turn: bone.quaternion.clone() }));
  const mixer = new AnimationMixer(figure);
  const actions = createActions(mixer, model);

  const muzzle = new Vector3();
  const halfTwist = new Quaternion();
  const aimTwist = new Quaternion();
  const upward = new Vector3(0, 1, 0);
  const uniform = new Color();
  let size = 1;
  let motion: Motion | null = null;

  return {
    root,
    muzzle,
    size: () => size,
    update({ soldier }, seconds) {
      motion = nextMotion(motion, soldier, seconds);
      const isDown = soldier.power === 0;
      root.visible = !isDown || soldier.secondsSincePowerLoss < 100;
      if (!root.visible) return;

      const swell = soldier.secondsSincePowerUp / POWER_UP_SWELL.seconds;
      size = readSoldierLook(motion.power, uniform);
      if (swell < 1) size *= 1 + Math.sin(swell * Math.PI) * POWER_UP_SWELL.share * (1 - swell);
      paintUniform(materials, uniform, soldier);

      const speedShare = MathUtils.clamp(motion.speed / FULL_TURN_SPEED, -1, 1);
      const run = MathUtils.smoothstep(Math.abs(motion.speed), RUN_FROM_SPEED.start, RUN_FROM_SPEED.full);
      const hitAge = isDown ? 1 : soldier.secondsSincePowerLoss / HIT_SECONDS;
      const hit = Math.min(1, hitAge / 0.1) * (1 - MathUtils.smoothstep(hitAge, 0.5, 1)) * 0.85;
      setPose(actions, { run, hit, rest: motion.rest, stride: motion.stride, isDown, soldier, seconds });

      // The mixer writes a bone only when its animation moved it, and the turns below must not pile up on themselves.
      for (const { bone, turn } of animatedTurns) bone.quaternion.copy(turn);
      mixer.update(0);
      for (const { bone, turn } of animatedTurns) turn.copy(bone.quaternion);

      // The model faces the player, and the soldier turns his back to him.
      const legTurn = isDown ? 0 : speedShare * MOST_LEG_TURN;
      figure.rotation.y = Math.PI - legTurn;
      // A big soldier at the edge of the deck stands a little inside it and aims outward, or he would stand in the rail.
      const shoulder = SHOULDER_REACH * size;
      const bodyX = MathUtils.clamp(soldier.x, LEFT_LANE.minX + shoulder, RIGHT_LANE.maxX - shoulder);
      const outwardTurn = Math.asin(MathUtils.clamp((soldier.x - bodyX) / (GUN_REACH * size), -1, 1));
      root.position.set(bodyX, 0, soldier.z);
      root.rotation.z = isDown ? 0 : -speedShare * MOST_LEAN;
      root.scale.setScalar(size);
      if (!isDown) {
        turnBoneInWorld(hips, halfTwist.setFromAxisAngle(upward, legTurn / 2));
        turnBoneInWorld(abdomen, aimTwist.setFromAxisAngle(upward, legTurn / 2 + AIM_TURN - outwardTurn));
      }
      root.updateMatrixWorld(true);
      barrelEnd.getWorldPosition(muzzle);
      if (isDown) return;
      // The bullets fly from the middle of the soldier. What the turn leaves between them and the gun, his body gives.
      const aside = (soldier.x - muzzle.x) * (1 - motion.rest);
      root.position.x += aside;
      muzzle.x += aside;
    },
  };
}

/** The soldier of another stage starts as he is, and nothing of the one before him is carried over. */
function nextMotion(before: Motion | null, soldier: SoldierView, seconds: number): Motion {
  const wantedRest = soldier.secondsSinceShot > REST_AFTER_SECONDS ? 1 : 0;
  if (before === null || before.drawnSoldier !== soldier) {
    return {
      drawnSoldier: soldier,
      seconds,
      x: soldier.x,
      power: soldier.power,
      speed: soldier.speedX,
      rest: wantedRest,
      stride: seconds % 1,
    };
  }
  const elapsed = Math.max(0, seconds - before.seconds);
  if (elapsed === 0) return before;
  // Measured from place to place: `speedX` tells of one step of the game, and a frame may see only steps without a touch.
  const speed = MathUtils.damp(before.speed, (soldier.x - before.x) / elapsed, SPEED_CHANGE_PER_SECOND, elapsed);
  const cyclesPerSecond = 1.3 + 1.2 * Math.min(1, Math.abs(speed) / FULL_TURN_SPEED);
  return {
    drawnSoldier: soldier,
    seconds,
    x: soldier.x,
    // Once he is down he keeps the size and the colour he had.
    power: soldier.power === 0 ? before.power : MathUtils.damp(before.power, soldier.power, POWER_CHANGE_PER_SECOND, elapsed),
    speed,
    rest: MathUtils.damp(before.rest, wantedRest, REST_CHANGE_PER_SECOND, elapsed),
    stride: (before.stride + elapsed * cyclesPerSecond) % 1,
  };
}

type SoldierActions = {
  standingLegs: AnimationAction;
  runningLegs: AnimationAction;
  aimingArms: AnimationAction;
  kickedArms: AnimationAction;
  restingArms: AnimationAction;
  hit: AnimationAction;
  fall: AnimationAction;
};

/** All of them play all the time, and `setPose` gives each its weight and its moment. */
function createActions(mixer: AnimationMixer, model: AnimatedModel): SoldierActions {
  const play = (clipName: string, actionName: string, part: 'whole' | 'legs' | 'arms'): AnimationAction => {
    const clip = findClip(model, clipName);
    const tracks = clip.tracks.filter(
      (track) => part === 'whole' || UPPER_BODY_TRACK.test(track.name) === (part === 'arms'),
    );
    return mixer.clipAction(new AnimationClip(actionName, clip.duration, tracks)).play();
  };
  return {
    standingLegs: play('Idle', 'standingLegs', 'legs'),
    runningLegs: play('Run_Gun', 'runningLegs', 'legs'),
    aimingArms: play('Idle_Shoot', 'aimingArms', 'arms'),
    kickedArms: play('Idle_Shoot', 'kickedArms', 'arms'),
    restingArms: play('Idle', 'restingArms', 'arms'),
    hit: play('HitReact', 'hit', 'whole'),
    fall: play('Death', 'fall', 'whole'),
  };
}

function setPose(
  actions: SoldierActions,
  pose: {
    run: number;
    hit: number;
    rest: number;
    stride: number;
    isDown: boolean;
    soldier: SoldierView;
    seconds: number;
  },
): void {
  const { run, hit, rest, stride, isDown, soldier, seconds } = pose;
  const upright = isDown ? 0 : 1 - hit;
  const kick = RECOIL_WEIGHT * Math.max(0, 1 - soldier.secondsSinceShot / RECOIL_SECONDS) ** 2;
  setAction(actions.standingLegs, upright * (1 - run), (seconds / actions.standingLegs.getClip().duration) % 1);
  setAction(actions.runningLegs, upright * run, stride);
  setAction(actions.aimingArms, upright * (1 - rest) * (1 - kick), 0);
  setAction(actions.kickedArms, upright * (1 - rest) * kick, 0.5);
  setAction(actions.restingArms, upright * rest, (seconds / actions.restingArms.getClip().duration) % 1);
  setAction(actions.hit, isDown ? 0 : hit, Math.min(0.99, soldier.secondsSincePowerLoss / HIT_SECONDS));
  setAction(actions.fall, isDown ? 1 : 0, Math.min(0.99, soldier.secondsSincePowerLoss / FALL_SECONDS));
}

/** `moment` is from 0 to 1 of the clip. */
function setAction(action: AnimationAction, weight: number, moment: number): void {
  action.setEffectiveWeight(weight);
  action.time = moment * action.getClip().duration;
}

type SoldierMaterials = Record<'uniform' | 'pads' | 'trousers' | 'skin' | 'straps' | 'metal' | 'wood', MeshLambertMaterial>;

function dressSoldier(figure: Object3D): SoldierMaterials {
  const materials: SoldierMaterials = {
    uniform: new MeshLambertMaterial(),
    pads: new MeshLambertMaterial(),
    trousers: new MeshLambertMaterial(),
    skin: new MeshLambertMaterial({ color: '#f3c08e' }),
    straps: new MeshLambertMaterial({ color: '#2f3542' }),
    metal: new MeshLambertMaterial({ color: '#3a4048' }),
    wood: new MeshLambertMaterial({ color: '#7a4a22' }),
  };
  forEachMesh(figure, (mesh) => {
    mesh.material = materials[materialNameOf(mesh)];
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
  });
  return materials;
}

function materialNameOf(mesh: Mesh): keyof SoldierMaterials {
  const nameInFile = standardMaterialOf(mesh).name;
  let isGun = false;
  mesh.traverseAncestors((ancestor) => {
    if (ancestor.name === GUN) isGun = true;
  });
  if (isGun) return nameInFile === 'Wood' ? 'wood' : 'metal';
  switch (nameInFile) {
    case 'Character_Main':
      return 'uniform';
    case 'Grey':
      return 'pads';
    case 'Pants':
      return 'trousers';
    case 'Skin':
      return 'skin';
    default:
      return 'straps';
  }
}

/** A gain lights him up in gold and a loss in white, for a moment. */
function paintUniform({ uniform, pads, trousers }: SoldierMaterials, color: Color, soldier: SoldierView): void {
  uniform.color.copy(color);
  pads.color.copy(color).multiplyScalar(0.55);
  trousers.color.copy(color).multiplyScalar(0.38);
  const gain = Math.max(0, 1 - soldier.secondsSincePowerUp / POWER_UP_SWELL.seconds) * 0.35;
  const loss = Math.max(0, 1 - soldier.secondsSincePowerLoss / 0.2) * 0.6;
  for (const material of [uniform, pads, trousers]) {
    material.emissive.setRGB(gain + loss, gain * 0.7 + loss, gain * 0.15 + loss);
  }
}
