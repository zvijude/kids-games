import {
  Color,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  Matrix4,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { createArmourFigures } from './armour-figures';
import { createAttackMarkFigures } from './attack-mark-figures';
import { createBarrierFigure } from './barrier-figure';
import { createBombWaveLight } from './bomb-wave-light';
import { createBossFigures } from './boss-figures';
import { bridgeCameraAim, CAMERA_HEIGHT, CAMERA_Z, visibleHalfWidth } from './bridge-camera';
import { BRIDGE_NEAR_Z, HIDDEN_FAR_Z, LEFT_LANE, RIGHT_LANE, SOLDIER_Z, SUN_DIRECTION } from './bridge-layout';
import { createBridgeStructure } from './bridge-structure';
import {
  BOSS_CAPACITY,
  CONTAINER_CAPACITY,
  FALLEN_ARMOUR_CAPACITY,
  FALLEN_ZOMBIE_CAPACITY,
  PANEL_CAPACITY,
  ZOMBIE_CAPACITY,
  type BridgeWorldView,
} from './bridge-world-view';
import { createContainerStacks } from './container-stacks';
import { createFireEffects } from './fire-effects';
import { createNoiseTexture } from './noise-texture';
import { createNumberLabels } from './number-labels';
import { createPanelQueue } from './panel-queue';
import { createRoadIce } from './road-ice';
import { createRunnerFigures } from './runner-figures';
import type { SceneModels } from './scene-models';
import { createSoldierFigure } from './soldier-figure';
import { createWaterSurface } from './water-surface';
import { createZombieHorde } from './zombie-horde';

const SHADOW_MAP = { width: 1024, height: 4096 };
const TALLEST_THING = 8;

export type BridgeRenderer = {
  /**
   * Draws one frame. `seconds` moves what lives by itself: the water, the rings and the rotor. The view of another
   * simulation may be passed at any moment, and nothing of the one before it stays on the screen.
   */
  draw(view: BridgeWorldView, seconds: number): void;
  resize(cssWidth: number, cssHeight: number): void;
  /** Empties the canvas: in a frame that shows the scene it comes before `draw`. */
  setPixelRatio(pixelRatio: number): void;
  /** How far the road under the soldier moves for one CSS pixel of the screen. */
  roadUnitsPerCssPixel(): number;
  drawCalls(): number;
};

export function createBridgeRenderer(canvas: HTMLCanvasElement, models: SceneModels): BridgeRenderer {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // The shadows are drawn inside the same frame, and the count has to hold them too.
  renderer.info.autoReset = false;

  const camera = new PerspectiveCamera(50, 1, 4, 220);
  const cameraUp = new Vector3();
  const towardCamera = new Vector3();
  let cssWidth = 1;
  aimCamera(1);

  const scene = new Scene();
  scene.background = new Color('#0b4a4d');
  const sun = createSun(Math.min(SHADOW_MAP.height, renderer.capabilities.maxTextureSize));
  scene.add(new HemisphereLight('#e6f1ff', '#8d7f86', 1.75), sun, sun.target);

  const noise = createNoiseTexture();
  const water = createWaterSurface(noise);
  const horde = createZombieHorde(renderer, models.zombie, ZOMBIE_CAPACITY, FALLEN_ZOMBIE_CAPACITY);
  const runners = createRunnerFigures(renderer, models.zombie, ZOMBIE_CAPACITY, FALLEN_ZOMBIE_CAPACITY);
  const armour = createArmourFigures(ZOMBIE_CAPACITY, FALLEN_ARMOUR_CAPACITY);
  const soldier = createSoldierFigure(models.soldier);
  const bosses = createBossFigures(models.zombie, BOSS_CAPACITY);
  const attackMarks = createAttackMarkFigures();
  const containers = createContainerStacks(models.container, models.helicopter, CONTAINER_CAPACITY);
  const ice = createRoadIce(noise);
  const bombWave = createBombWaveLight(noise);
  const barrier = createBarrierFigure();
  const panels = createPanelQueue(PANEL_CAPACITY);
  const fire = createFireEffects(noise, cameraUp, towardCamera);
  const labels = createNumberLabels(cameraUp, camera.position);
  scene.add(
    water.mesh,
    createBridgeStructure(),
    horde.crowd.mesh,
    runners.crowd.mesh,
    armour.mesh,
    soldier.root,
    bosses.root,
    attackMarks.root,
    containers.root,
    ice.mesh,
    bombWave.mesh,
    barrier.mesh,
    panels.root,
    fire.mesh,
    labels.mesh,
  );

  function aimCamera(aspect: number): void {
    const { verticalViewRadians, downwardRadians } = bridgeCameraAim(aspect);
    camera.fov = MathUtils.radToDeg(verticalViewRadians);
    camera.aspect = aspect;
    camera.position.set(0, CAMERA_HEIGHT, CAMERA_Z);
    camera.rotation.x = -downwardRadians;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    cameraUp.setFromMatrixColumn(camera.matrixWorld, 1);
    towardCamera.setFromMatrixColumn(camera.matrixWorld, 2);
  }

  return {
    draw(currentView, seconds) {
      water.update(seconds);
      horde.update(currentView);
      runners.update(currentView);
      armour.update(currentView);
      soldier.update(currentView, seconds);
      bosses.update(currentView);
      attackMarks.update(currentView);
      containers.update(currentView, seconds, soldier.muzzle);
      ice.update(currentView);
      bombWave.update(currentView);
      barrier.update(currentView, soldier.size());
      panels.update(currentView);
      fire.update(currentView, soldier.muzzle, soldier.size());
      labels.update(currentView);
      renderer.info.reset();
      renderer.render(scene, camera);
    },
    resize(width, height) {
      cssWidth = width;
      renderer.setSize(width, height, false);
      aimCamera(width / height);
    },
    setPixelRatio: (pixelRatio) => renderer.setPixelRatio(pixelRatio),
    roadUnitsPerCssPixel() {
      return (visibleHalfWidth(camera.aspect, 0, SOLDIER_Z) * 2) / cssWidth;
    },
    drawCalls: () => renderer.info.render.calls,
  };
}

/** Its shadows are fitted to the visible road: a long strip, with the long side of the shadow map along the bridge. */
function createSun(shadowMapHeight: number): DirectionalLight {
  const sun = new DirectionalLight('#fff3df', 3);
  const middle = new Vector3(0, 0, (BRIDGE_NEAR_Z + HIDDEN_FAR_Z) / 2);
  const direction = new Vector3(SUN_DIRECTION.x, SUN_DIRECTION.y, SUN_DIRECTION.z).normalize();
  sun.position.copy(direction).multiplyScalar(80).add(middle);
  sun.target.position.copy(middle);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP.width, shadowMapHeight);
  sun.shadow.normalBias = 0.06;
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 2.2;

  const { camera } = sun.shadow;
  camera.up.set(0, 0, -1);
  const towardSun = new Matrix4().lookAt(sun.position, middle, camera.up).setPosition(sun.position).invert();
  const corner = new Vector3();
  const lowest = new Vector3(Infinity, Infinity, Infinity);
  const highest = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const x of [LEFT_LANE.minX - 2.6, RIGHT_LANE.maxX + 2.6]) {
    for (const y of [0, TALLEST_THING]) {
      for (const z of [BRIDGE_NEAR_Z - 3, HIDDEN_FAR_Z]) {
        corner.set(x, y, z).applyMatrix4(towardSun);
        lowest.min(corner);
        highest.max(corner);
      }
    }
  }
  camera.left = lowest.x;
  camera.right = highest.x;
  camera.bottom = lowest.y;
  camera.top = highest.y;
  camera.near = -highest.z - 5;
  camera.far = -lowest.z + 20;
  camera.updateProjectionMatrix();
  return sun;
}
