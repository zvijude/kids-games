import { Color, type Mesh, type WebGLRenderer } from 'three';
import { SOLDIER_Z } from './bridge-layout';
import type { BridgeWorldView } from './bridge-world-view';
import { CharacterCrowd, photographCharacter } from './character-sprites';
import { findClip, forEachMesh, standardMaterialOf, type AnimatedModel } from './scene-models';

const STAND_POSES = 5;
const RUN_POSES = 8;
/** The camera stands over the middle of the bridge, so it sees a soldier at the side turned a little. */
const HEADINGS = [-0.24, 0, 0.24];
const SOLDIER_SCALE = 0.93;
const RUN_CYCLES_PER_SECOND = 1.7;
const RUN_FROM_SPEED = 1.2;
const GUN = 'AK';
const HIDDEN_GEAR = [
  'Revolver',
  'Sniper',
  'Revolver_Small',
  'Pistol',
  'SMG',
  'GrenadeLauncher',
  'ShortCannon',
  'Shotgun',
  'Sniper_2',
  'RocketLauncher',
  'Shovel',
  'Knife_2',
  'Knife_1',
];

export type SoldierFigure = { crowd: CharacterCrowd; update(view: BridgeWorldView, seconds: number): void };

export function createSoldierFigure(
  renderer: WebGLRenderer,
  model: AnimatedModel,
  camera: { z: number; elevationOfSoldier: number },
): SoldierFigure {
  const { figure } = model;
  for (const name of HIDDEN_GEAR) {
    const gear = figure.getObjectByName(name);
    if (gear !== undefined) gear.visible = false;
  }
  figure.getObjectByName(GUN)?.scale.multiplyScalar(0.62);
  forEachMesh(figure, (mesh) => {
    const material = standardMaterialOf(mesh).clone();
    material.metalness = 0;
    material.roughness = 0.45;
    const color = uniformColor(mesh, material.name);
    if (color !== null) material.color = new Color(color);
    mesh.material = material;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
  });
  // The model faces the player, and the soldier turns his back to him.
  figure.rotation.y = Math.PI;

  const stand = findClip(model, 'Idle_Shoot');
  const run = findClip(model, 'Run_Gun');
  const sheet = photographCharacter(renderer, {
    figure,
    poses: [
      ...Array.from({ length: STAND_POSES }, (_, index) => ({ clip: stand, position: index / STAND_POSES })),
      ...Array.from({ length: RUN_POSES }, (_, index) => ({ clip: run, position: index / RUN_POSES })),
    ],
    elevations: [camera.elevationOfSoldier],
    headings: HEADINGS,
    pictureSize: 3.5,
    middle: { y: 1.1, z: -0.6 },
    picturePixels: 192,
  });
  const crowd = new CharacterCrowd(sheet, 1, 0.25);

  return {
    crowd,
    update({ soldier }, seconds) {
      const { x, z, power, speedX, secondsSinceShot } = soldier;
      const isRunning = Math.abs(speedX) > RUN_FROM_SPEED;
      crowd.begin();
      if (power > 0) {
        const angle = Math.atan2(x, camera.z - SOLDIER_Z);
        const heading = angle < -0.12 ? 0 : angle > 0.12 ? 2 : 1;
        // The kick of the gun: the shooting animation runs once from each shot and rests at its last pose.
        const kick = Math.min(STAND_POSES - 1, Math.floor((secondsSinceShot / 0.2) * STAND_POSES));
        const step = Math.floor(seconds * RUN_CYCLES_PER_SECOND * RUN_POSES) % RUN_POSES;
        crowd.add(x, 0, z, SOLDIER_SCALE, isRunning ? STAND_POSES + step : kick, heading, 1);
      }
      crowd.end();
    },
  };
}

function uniformColor(mesh: Mesh, materialName: string): string | null {
  let isHead = false;
  let isGun = false;
  mesh.traverseAncestors((ancestor) => {
    // The helmet hangs on the bone of the head; everything else is the skin of the whole body.
    if (ancestor.name === 'Head') isHead = true;
    if (ancestor.name === GUN) isGun = true;
  });
  if (isGun) return materialName === 'Wood' || materialName === 'DarkWood' ? '#7a4a22' : '#3a4048';
  switch (materialName) {
    case 'Character_Main':
      return isHead ? '#2a8cf8' : '#f3d9a4';
    case 'Pants':
      return '#2b55b8';
    case 'Skin':
      return '#f3c08e';
    case 'Grey':
      return isHead ? '#1c5fc4' : '#3f97f7';
    case 'Black':
      return isHead ? '#174a9c' : '#26324f';
    default:
      return null;
  }
}
