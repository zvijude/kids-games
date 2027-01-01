import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  SphereGeometry,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BARRIER_Z, BRIDGE_NEAR_Z, HIDDEN_FAR_Z, LEFT_LANE, RIGHT_LANE, SOLDIER_Z } from './bridge-layout';
import type { BridgeWorldView } from './bridge-world-view';
import { paintGeometry } from './scene-models';

/** The cargos that are no weapon: each works by itself at the moment its container breaks. */
export type PowerUpCargo = 'freeze' | 'bomb' | 'barrier';

const DECK_WIDTH = RIGHT_LANE.maxX - LEFT_LANE.minX;
const DECK_MIDDLE_X = (RIGHT_LANE.maxX + LEFT_LANE.minX) / 2;
const ICE_COLOR = '#9fe6ff';
const ICE_OPACITY = 0.28;
const ICE_Y = 0.06;
const WAVE = { color: '#ffd257', opacity: 0.75, height: 1.6, depth: 1.4 };
const BARRIER_SIZE = { width: 2.6, height: 1.1, depth: 0.35 };
const BARRIER_COLOR = '#5f8cff';
const BARRIER_HIT_COLOR = '#ffffff';
const BARRIER_HIT_SECONDS = 0.12;

/** What stands on the roof of the container. All three share the look of the minigun's material, so no program is added. */
export function createPowerUpCargoFigures(): Record<PowerUpCargo, Mesh> {
  return {
    freeze: createCargoFigure([paintGeometry(new OctahedronGeometry(1.05), ICE_COLOR)]),
    bomb: createCargoFigure([
      paintGeometry(new SphereGeometry(0.9, 20, 14).toNonIndexed(), '#23252e'),
      paintGeometry(new CylinderGeometry(0.16, 0.16, 0.5, 10).translate(0, 1.05, 0).toNonIndexed(), '#ffb02e'),
    ]),
    barrier: createCargoFigure([
      paintGeometry(new BoxGeometry(2.2, 1.1, 0.35).toNonIndexed(), BARRIER_COLOR),
      paintGeometry(new BoxGeometry(2.4, 0.2, 0.45).translate(0, 0.6, 0).toNonIndexed(), '#dfe8ff'),
    ]),
  };
}

function createCargoFigure(parts: BufferGeometry[]): Mesh {
  const mesh = new Mesh(mergeGeometries(parts), new MeshLambertMaterial({ vertexColors: true }));
  mesh.castShadow = true;
  return mesh;
}

export type PowerUpEffects = { root: Group; update(view: BridgeWorldView): void };

/** What the soldier's power-ups do on the road: ice over the deck, the wave of the bomb and the barrier before him. */
export function createPowerUpEffects(): PowerUpEffects {
  const ice = new Mesh(
    new PlaneGeometry(DECK_WIDTH, BRIDGE_NEAR_Z - HIDDEN_FAR_Z).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: ICE_COLOR, transparent: true, opacity: ICE_OPACITY, depthWrite: false }),
  );
  ice.position.set(DECK_MIDDLE_X, ICE_Y, (BRIDGE_NEAR_Z + HIDDEN_FAR_Z) / 2);
  const wave = new Mesh(
    new BoxGeometry(DECK_WIDTH, WAVE.height, WAVE.depth),
    new MeshBasicMaterial({ color: WAVE.color, transparent: true, opacity: WAVE.opacity, depthWrite: false }),
  );
  const barrierMaterial = new MeshLambertMaterial({ color: BARRIER_COLOR });
  const barrier = new Mesh(new BoxGeometry(BARRIER_SIZE.width, 1, BARRIER_SIZE.depth).translate(0, 0.5, 0), barrierMaterial);
  barrier.castShadow = true;
  const root = new Group();
  root.add(ice, wave, barrier);

  return {
    root,
    update({ freeze, bombWave, barrier: { strength, secondsSinceHit }, soldier }) {
      ice.visible = freeze.secondsLeft > 0;
      wave.visible = bombWave.isActive;
      wave.position.set(DECK_MIDDLE_X, WAVE.height / 2, Math.min(SOLDIER_Z, bombWave.frontZ));
      barrier.visible = strength > 0 && soldier.power > 0;
      // Lower with every level it took, so that it is seen wearing off.
      barrier.scale.y = BARRIER_SIZE.height * (0.4 + strength * 0.12);
      barrier.position.set(soldier.x, 0, BARRIER_Z);
      barrierMaterial.color.set(secondsSinceHit < BARRIER_HIT_SECONDS ? BARRIER_HIT_COLOR : BARRIER_COLOR);
    },
  };
}
