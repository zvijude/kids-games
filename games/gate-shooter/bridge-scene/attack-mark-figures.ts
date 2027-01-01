import {
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import {
  ATTACK_MARK_CAPACITY,
  CIRCLE_MARK,
  CIRCLE_MARK_SECONDS,
  NO_MARK,
  STRIPE_MARK,
  type AttackMarksView,
  type BridgeWorldView,
} from './bridge-world-view';

/** Over the road and its painted lines; whoever stands on the mark still stands over it. */
const MARK_Y = 0.04;
const ROCK_RADIUS = 0.75;
/** The rock leaves the thrower at the height of its raised hand, and at the middle of its way it is this much higher. */
const ROCK_THROW_Y = 4.2;
const ROCK_ARC_HEIGHT = 4.5;

export type AttackMarkFigures = { root: Group; update(view: BridgeWorldView): void };

/** The marks of the bosses on the road, and the rocks that fly to them. */
export function createAttackMarkFigures(): AttackMarkFigures {
  const marks = createMarkMesh();
  const rocks = new InstancedMesh(
    new IcosahedronGeometry(ROCK_RADIUS, 0),
    new MeshLambertMaterial({ color: '#6f675f', flatShading: true }),
    ATTACK_MARK_CAPACITY,
  );
  rocks.instanceMatrix.setUsage(DynamicDrawUsage);
  rocks.castShadow = true;
  rocks.frustumCulled = false;
  const root = new Group();
  root.add(marks.mesh, rocks);
  const matrix = new Matrix4();
  return {
    root,
    update({ attackMarks }) {
      marks.update(attackMarks);
      let count = 0;
      for (let slot = 0; slot < attackMarks.capacity; slot++) {
        if (attackMarks.shape[slot] !== CIRCLE_MARK) continue;
        rocks.setMatrixAt(count++, placeRock(matrix, attackMarks, slot));
      }
      rocks.count = count;
      rocks.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Where the rock of this circle is now: it lands in the middle of its mark at the very moment of the hit. */
function placeRock(matrix: Matrix4, marks: AttackMarksView, slot: number): Matrix4 {
  const way = Math.min(1, marks.secondsSinceMarked[slot]! / CIRCLE_MARK_SECONDS);
  const between = (from: number, to: number): number => from + (to - from) * way;
  return matrix
    .makeRotationX(way * Math.PI * 3)
    .setPosition(
      between(marks.rockFromX[slot]!, marks.x[slot]!),
      between(ROCK_THROW_Y, ROCK_RADIUS) + ROCK_ARC_HEIGHT * 4 * way * (1 - way),
      between(marks.rockFromZ[slot]!, marks.z[slot]!),
    );
}

function createMarkMesh(): { mesh: InstancedMesh; update(marks: AttackMarksView): void } {
  const geometry = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  /** Half the width, half the length, and the shape. */
  const sizes = new InstancedBufferAttribute(new Float32Array(ATTACK_MARK_CAPACITY * 3), 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute('sizeAndShape', sizes);
  const mesh = new InstancedMesh(
    geometry,
    new ShaderMaterial({
      defines: { STRIPE_MARK: STRIPE_MARK.toFixed(1) },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
    ATTACK_MARK_CAPACITY,
  );
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  // Under the water with its rings and the fire, which are 2, and the numbers, which are 3.
  mesh.renderOrder = 1;
  const matrix = new Matrix4();
  return {
    mesh,
    update(marks) {
      let count = 0;
      for (let slot = 0; slot < marks.capacity; slot++) {
        const shape = marks.shape[slot]!;
        if (shape === NO_MARK) continue;
        const halfWidth = marks.halfWidth[slot]!;
        const halfLength = marks.halfLength[slot]!;
        mesh.setMatrixAt(
          count,
          matrix.makeScale(halfWidth, 1, halfLength).setPosition(marks.x[slot]!, MARK_Y, marks.z[slot]!),
        );
        sizes.setXYZ(count, halfWidth, halfLength, shape);
        count += 1;
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      sizes.needsUpdate = true;
    },
  };
}

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 sizeAndShape;
  varying vec2 vFromMiddle;
  flat varying vec3 vSizeAndShape;
  void main() {
    vSizeAndShape = sizeAndShape;
    vFromMiddle = position.xz * sizeAndShape.xy;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vFromMiddle;
  flat varying vec3 vSizeAndShape;
  void main() {
    // In units of the road, so that the edge is as wide on a long stripe as on a small circle.
    vec2 fromSides = vSizeAndShape.xy - abs(vFromMiddle);
    float fromEdge = vSizeAndShape.z == STRIPE_MARK
      ? min(fromSides.x, fromSides.y)
      : vSizeAndShape.x - length(vFromMiddle);
    if (fromEdge < 0.0) discard;
    float edge = 1.0 - smoothstep(0.16, 0.24, fromEdge);
    gl_FragColor = vec4(mix(vec3(0.95, 0.10, 0.06), vec3(1.0, 0.93, 0.85), edge), mix(0.55, 0.95, edge));
  }
`;
