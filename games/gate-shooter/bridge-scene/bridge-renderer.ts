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
import { BRIDGE_NEAR_Z, HIDDEN_FAR_Z, LEFT_LANE, RIGHT_LANE, SQUAD_Z, SUN_DIRECTION } from './bridge-layout';
import { createBridgeStructure } from './bridge-structure';
import {
  BOSS_CAPACITY,
  CONTAINER_CAPACITY,
  FALLEN_ZOMBIE_CAPACITY,
  PANEL_CAPACITY,
  SQUAD_CAPACITY,
  ZOMBIE_CAPACITY,
  type BridgeWorldView,
} from './bridge-world-view';
import { createBruteBosses } from './brute-bosses';
import { createContainerStacks } from './container-stacks';
import { createFireEffects } from './fire-effects';
import { createNoiseTexture } from './noise-texture';
import { createNumberLabels } from './number-labels';
import { createPanelQueue } from './panel-queue';
import type { SceneModels } from './scene-models';
import { createSoldierSquad } from './soldier-squad';
import { createWaterSurface } from './water-surface';
import { createZombieHorde } from './zombie-horde';

const MAX_PIXEL_RATIO = 2;
const CAMERA_HEIGHT = 28;
const CAMERA_Z = 14.6;
/** Half the width of the picture at a distance of one unit. It is fixed, so the bridge fills every phone's width. */
const HALF_WIDTH_TANGENT = 0.2404;
/** On a screen wider than a phone's, the height is what is kept instead. */
const MIN_VERTICAL_VIEW_DEGREES = 50;
/** The top edge of the screen looks this far below the horizon on every screen, so the end of the road never shows. */
const TOP_EDGE_BELOW_HORIZON_DEGREES = 17.5;
const SHADOW_MAP = { width: 1024, height: 4096 };
const TALLEST_THING = 7;

export type BridgeRenderer = {
  /**
   * Draws one frame. `seconds` moves what lives by itself: the water, the rings and the rotor. The view of another
   * simulation may be passed at any moment, and nothing of the one before it stays on the screen.
   */
  draw(view: BridgeWorldView, seconds: number): void;
  resize(cssWidth: number, cssHeight: number): void;
  /** How far the road under the squad moves for one CSS pixel of the screen. */
  roadUnitsPerCssPixel(): number;
  drawCalls(): number;
};

export function createBridgeRenderer(canvas: HTMLCanvasElement, models: SceneModels): BridgeRenderer {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio));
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

  const elevationOfSquad = Math.atan2(CAMERA_HEIGHT - 1.1, CAMERA_Z - SQUAD_Z);
  const noise = createNoiseTexture();
  const water = createWaterSurface(noise);
  const horde = createZombieHorde(renderer, models.zombie, ZOMBIE_CAPACITY, FALLEN_ZOMBIE_CAPACITY);
  const squad = createSoldierSquad(renderer, models.soldier, SQUAD_CAPACITY, { z: CAMERA_Z, elevationOfSquad });
  const brutes = createBruteBosses(models.zombie, BOSS_CAPACITY);
  const containers = createContainerStacks(models.container, models.helicopter, CONTAINER_CAPACITY);
  const panels = createPanelQueue(PANEL_CAPACITY);
  const fire = createFireEffects(noise, cameraUp, towardCamera);
  const labels = createNumberLabels(cameraUp, camera.position);
  scene.add(
    water.mesh,
    createBridgeStructure(),
    horde.crowd.mesh,
    squad.crowd.mesh,
    brutes.root,
    containers.root,
    panels.mesh,
    fire.mesh,
    labels.mesh,
  );

  function aimCamera(aspect: number): void {
    const viewDegrees = Math.max(
      MIN_VERTICAL_VIEW_DEGREES,
      MathUtils.radToDeg(2 * Math.atan(HALF_WIDTH_TANGENT / aspect)),
    );
    camera.fov = viewDegrees;
    camera.aspect = aspect;
    camera.position.set(0, CAMERA_HEIGHT, CAMERA_Z);
    camera.rotation.x = -MathUtils.degToRad(TOP_EDGE_BELOW_HORIZON_DEGREES + viewDegrees / 2);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    cameraUp.setFromMatrixColumn(camera.matrixWorld, 1);
    towardCamera.setFromMatrixColumn(camera.matrixWorld, 2);
  }

  return {
    draw(currentView, seconds) {
      water.update(seconds);
      horde.update(currentView);
      squad.update(currentView, seconds);
      brutes.update(currentView);
      containers.update(currentView, seconds);
      panels.update(currentView);
      fire.update(currentView);
      labels.update(currentView);
      renderer.info.reset();
      renderer.render(scene, camera);
    },
    resize(width, height) {
      cssWidth = width;
      renderer.setSize(width, height, false);
      aimCamera(width / height);
    },
    roadUnitsPerCssPixel() {
      // How deep in the picture the squad stands: from the camera along the direction it looks in.
      const distance = CAMERA_HEIGHT * towardCamera.y + (CAMERA_Z - SQUAD_Z) * towardCamera.z;
      const halfWidth = distance * Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
      return (halfWidth * 2) / cssWidth;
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
      for (const z of [BRIDGE_NEAR_Z - 4, HIDDEN_FAR_Z]) {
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
