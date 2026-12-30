import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  MathUtils,
  Mesh,
  MeshLambertMaterial,
  type Object3D,
} from 'three';
import type { HelicopterView } from './bridge-world-view';
import { mergeModel } from './scene-models';

/** The height of its gun while it flies: fire-effects.ts draws its shots from here. */
export const HELICOPTER_GUN_Y = 6.4;

const TAKE_OFF_Y = 3.5;
const FLIGHT_Y = 6;
const ROTOR_RADIANS_PER_SECOND = 17;
/** How it stands on the roof of its container: turned, so that its side is seen. */
const PARKED_YAW = -0.95;
const TURN_PER_SECOND = 5;
/** The nose of the model looks along +z. */
const NOSE_DOWN = 0.2;
const BLADE_COLOR = '#26405e';

export type HelicopterFigure = {
  /** Hidden by whoever draws the scene, and shown again by `park` and `fly`. */
  root: Group;
  park(x: number, y: number, z: number, seconds: number): void;
  /** `climb` goes from 0, on the roof of the container, to 1 at the height it flies at. */
  fly(flight: HelicopterView, climb: number, seconds: number): void;
};

export function createHelicopterFigure(model: Object3D): HelicopterFigure {
  const { root, rotor } = createParts(model);
  // The nose goes down after the turn around the mast, so that it always leans toward where it looks.
  root.rotation.order = 'YXZ';
  let drawnFlight: HelicopterView | null = null;
  let yaw = 0;
  let yawSeconds = 0;

  return {
    root,
    park(x, y, z, seconds) {
      drawnFlight = null;
      root.visible = true;
      root.position.set(x, y, z);
      root.rotation.set(0, PARKED_YAW, 0);
      rotor.rotation.y = seconds * ROTOR_RADIANS_PER_SECOND;
    },
    fly(flight, climb, seconds) {
      // Until its first shot it has no target but itself; then it looks along the road, away from the player.
      const aheadZ = Math.min(-1, flight.targetZ - flight.z);
      const wantedYaw = Math.atan2(flight.targetX - flight.x, aheadZ);
      if (flight === drawnFlight) {
        const turn = MathUtils.euclideanModulo(wantedYaw - yaw + Math.PI, Math.PI * 2) - Math.PI;
        yaw += turn * (1 - Math.exp(-TURN_PER_SECOND * (seconds - yawSeconds)));
      } else {
        // A new flight begins looking at its target, and not turned the way the flight before it ended.
        yaw = wantedYaw;
      }
      drawnFlight = flight;
      yawSeconds = seconds;
      root.visible = true;
      const y = MathUtils.lerp(TAKE_OFF_Y, FLIGHT_Y, MathUtils.smoothstep(climb, 0, 1));
      root.position.set(flight.x, y + Math.sin(seconds * 2.3) * 0.15, flight.z);
      root.rotation.set(NOSE_DOWN, yaw, Math.sin(seconds * 1.7) * 0.05);
      rotor.rotation.y = seconds * ROTOR_RADIANS_PER_SECOND;
    },
  };
}

function createParts(model: Object3D): { root: Group; rotor: Object3D } {
  const whole = mergeModel(model, (material) => {
    if (material === 'Material.001') return '#38b4ff';
    if (material === 'Material.003') return '#d5f3ff';
    if (material === 'Material.004') return '#1b4f86';
    return BLADE_COLOR;
  });
  whole.computeBoundingBox();
  const { min, max } = whole.boundingBox!;
  const { body, rotor } = splitOffRotor(whole, max.y - (max.y - min.y) * 0.2);
  const mast = findMast(rotor);
  const material = new MeshLambertMaterial({ vertexColors: true, emissive: '#041c30' });
  const bodyMesh = new Mesh(body.translate(-mast.x, -min.y, -mast.z), material);
  const rotorMesh = new Mesh(rotor.translate(-mast.x, -min.y, -mast.z), material);
  // Thicker than the model: from high above, a slim body all but disappears under its blades.
  bodyMesh.scale.set(1.75, 1.5, 1.05);
  rotorMesh.scale.set(0.95, 1.5, 0.95);
  bodyMesh.castShadow = true;
  rotorMesh.castShadow = true;
  const root = new Group();
  root.add(bodyMesh, rotorMesh);
  root.scale.setScalar(1.05);
  return { root, rotor: rotorMesh };
}

/** Three equal blades stand around the mast, so the mean of their vertices is on it; the middle of their box is not. */
function findMast(rotor: BufferGeometry): { x: number; z: number } {
  const position = rotor.getAttribute('position');
  let x = 0;
  let z = 0;
  for (let vertex = 0; vertex < position.count; vertex++) {
    x += position.getX(vertex) / position.count;
    z += position.getZ(vertex) / position.count;
  }
  return { x, z };
}

function splitOffRotor(whole: BufferGeometry, aboveY: number): { body: BufferGeometry; rotor: BufferGeometry } {
  const position = whole.getAttribute('position');
  const color = whole.getAttribute('color');
  const bladeRed = new Color(BLADE_COLOR).r;
  const rotorVertices: number[] = [];
  const bodyVertices: number[] = [];
  for (let first = 0; first < position.count; first += 3) {
    // The tip of the tail is as high as the blades, and only its colour tells it from them.
    const isBlade = Math.abs(color.getX(first) - bladeRed) < 0.001;
    const isRotor = isBlade && [0, 1, 2].every((corner) => position.getY(first + corner) > aboveY);
    (isRotor ? rotorVertices : bodyVertices).push(first, first + 1, first + 2);
  }
  return { body: pickVertices(whole, bodyVertices), rotor: pickVertices(whole, rotorVertices) };
}

function pickVertices(source: BufferGeometry, vertices: number[]): BufferGeometry {
  const picked = new BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const from = source.getAttribute(name);
    const values = new Float32Array(vertices.length * 3);
    for (const [index, vertex] of vertices.entries()) {
      values.set([from.getX(vertex), from.getY(vertex), from.getZ(vertex)], index * 3);
    }
    picked.setAttribute(name, new BufferAttribute(values, 3));
  }
  return picked;
}
