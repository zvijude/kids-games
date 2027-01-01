import {
  Color,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import { createRockGeometry, HELD_ROCK_SCALE, ROCK_COLOR, ROCK_HELD_Y, ROCK_RADIUS } from './boss-rock';
import {
  ATTACK_MARK_CAPACITY,
  CHARGE_SPEED,
  CIRCLE_MARK,
  CIRCLE_MARK_SECONDS,
  NO_MARK,
  STRIPE_MARK,
  STRIPE_MARK_SECONDS,
  type AttackMarksView,
  type BridgeWorldView,
} from './bridge-world-view';
import { FROST_COLORS, frostAt } from './frost';

/** Over the road and its painted lines; whoever stands on the mark still stands over it. */
const MARK_Y = 0.04;
/** At the middle of its way the rock is this much higher than on a straight line from the hands to the road. */
const ROCK_ARC_HEIGHT = 3.5;
/** In this share of its way the one large rock that left the hands has become the smaller ones that fly apart. */
const ROCK_PARTING = 0.2;
const ROCK_TURNS = 1.5;
const MARK_RENDER_ORDER = 1;
const ROCK_RENDER_ORDER = 1.5;
/**
 * A dense wave hides the road, and so do the helicopter and a gate that goes by. The mark is drawn once
 * more, thinly, over whatever is no farther from the road than `reach` on the way to the camera. That is the height of a
 * zombie up to this distance from the soldier, and the height of the helicopter beyond it. His own body stays clean: a
 * stripe is left as it is at its near end, and a circle this far to each side of him.
 */
const OVERLAY_OPACITY = 0.5;
const OVERLAY_TURNS_HIGH = { from: 7, to: 8 };
const CLEAN_AROUND_SOLDIER = { from: 1.3, to: 1.6 };
const LOW_OVERLAY_REACH = 3.6;
const HIGH_OVERLAY_REACH = 15;

export type AttackMarkFigures = { root: Group; update(view: BridgeWorldView): void };

/** The marks of the bosses on the road, and the rocks that fly to them. */
export function createAttackMarkFigures(): AttackMarkFigures {
  const marks = createMarkMeshes();
  const rocks = new InstancedMesh(
    createRockGeometry(),
    // Transparent only to be drawn after the marks, or the thin copy of a mark would cover the rock that lands on it.
    new MeshLambertMaterial({ color: ROCK_COLOR, flatShading: true, transparent: true }),
    ATTACK_MARK_CAPACITY,
  );
  rocks.instanceMatrix.setUsage(DynamicDrawUsage);
  rocks.renderOrder = ROCK_RENDER_ORDER;
  rocks.castShadow = true;
  rocks.frustumCulled = false;
  const root = new Group();
  root.add(...marks.meshes, rocks);
  const matrix = new Matrix4();
  const stone = new Color(ROCK_COLOR);
  const frozenStone = new Color(FROST_COLORS.light);
  return {
    root,
    update({ attackMarks, soldier, freeze }) {
      marks.update(attackMarks, soldier.x);
      rocks.material.color.lerpColors(stone, frozenStone, frostAt(freeze, soldier.z) * 0.7);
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

const scaling = new Matrix4();

/** Where the rock of this circle is now: it lands in the middle of its mark at the very moment of the hit. */
function placeRock(matrix: Matrix4, marks: AttackMarksView, slot: number): Matrix4 {
  const way = Math.min(1, marks.secondsSinceMarked[slot]! / CIRCLE_MARK_SECONDS);
  const between = (from: number, to: number): number => from + (to - from) * way;
  const scale = 1 + (HELD_ROCK_SCALE - 1) * Math.max(0, 1 - way / ROCK_PARTING);
  return matrix
    .makeRotationX(way * ROCK_TURNS * Math.PI * 2)
    .multiply(scaling.makeScale(scale, scale, scale))
    .setPosition(
      between(marks.rockFromX[slot]!, marks.x[slot]!),
      between(ROCK_HELD_Y, ROCK_RADIUS) + ROCK_ARC_HEIGHT * 4 * way * (1 - way),
      between(marks.rockFromZ[slot]!, marks.z[slot]!),
    );
}

function createMarkMeshes(): { meshes: InstancedMesh[]; update(marks: AttackMarksView, soldierX: number): void } {
  const geometry = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  /** Half the width, half the length, the shape, and how much of the time to the hit has passed: past 1 in a charge. */
  const styles = new InstancedBufferAttribute(new Float32Array(ATTACK_MARK_CAPACITY * 4), 4).setUsage(DynamicDrawUsage);
  geometry.setAttribute('markStyle', styles);
  const soldierPlace = { value: 0 };
  const createMesh = (layer: 'ROAD' | 'LOW_OVERLAY' | 'HIGH_OVERLAY', reach: number): InstancedMesh => {
    const material = new ShaderMaterial({
      uniforms: { reach: { value: reach }, soldierX: soldierPlace },
      defines: {
        [layer]: '',
        OVERLAY_OPACITY: OVERLAY_OPACITY.toFixed(3),
        CLEAN_FROM: CLEAN_AROUND_SOLDIER.from.toFixed(3),
        CLEAN_TO: CLEAN_AROUND_SOLDIER.to.toFixed(3),
        TURNS_HIGH_FROM: OVERLAY_TURNS_HIGH.from.toFixed(3),
        TURNS_HIGH_TO: OVERLAY_TURNS_HIGH.to.toFixed(3),
        STRIPE_MARK: STRIPE_MARK.toFixed(1),
        STRIPE_MARK_SECONDS: STRIPE_MARK_SECONDS.toFixed(3),
        CHARGE_SPEED: CHARGE_SPEED.toFixed(3),
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const mesh = new InstancedMesh(geometry, material, ATTACK_MARK_CAPACITY);
    mesh.frustumCulled = false;
    // Under the water with its rings and the fire, which are 2, and the numbers, which are 3.
    mesh.renderOrder = MARK_RENDER_ORDER;
    return mesh;
  };
  const onRoad = createMesh('ROAD', 0);
  onRoad.instanceMatrix.setUsage(DynamicDrawUsage);
  const meshes = [onRoad, createMesh('LOW_OVERLAY', LOW_OVERLAY_REACH), createMesh('HIGH_OVERLAY', HIGH_OVERLAY_REACH)];
  for (const mesh of meshes) mesh.instanceMatrix = onRoad.instanceMatrix;
  const matrix = new Matrix4();
  return {
    meshes,
    update(marks, soldierX) {
      soldierPlace.value = soldierX;
      let count = 0;
      for (let slot = 0; slot < marks.capacity; slot++) {
        const shape = marks.shape[slot]!;
        if (shape === NO_MARK) continue;
        const halfWidth = marks.halfWidth[slot]!;
        const halfLength = marks.halfLength[slot]!;
        onRoad.setMatrixAt(
          count,
          matrix.makeScale(halfWidth, 1, halfLength).setPosition(marks.x[slot]!, MARK_Y, marks.z[slot]!),
        );
        const secondsToHit = shape === STRIPE_MARK ? STRIPE_MARK_SECONDS : CIRCLE_MARK_SECONDS;
        styles.setXYZW(count, halfWidth, halfLength, shape, marks.secondsSinceMarked[slot]! / secondsToHit);
        count += 1;
      }
      for (const mesh of meshes) mesh.count = count;
      onRoad.instanceMatrix.needsUpdate = true;
      styles.needsUpdate = true;
    },
  };
}

const VERTEX_SHADER = /* glsl */ `
  uniform float reach;
  uniform float soldierX;
  attribute vec4 markStyle;
  varying vec2 vFromMiddle;
  varying float vFromSoldier;
  flat varying vec4 vStyle;
  void main() {
    vStyle = markStyle;
    vFromMiddle = position.xz * markStyle.xy;
    vec4 place = instanceMatrix * vec4(position, 1.0);
    vFromSoldier = place.x - soldierX;
    vec4 seen = modelViewMatrix * place;
    gl_Position = projectionMatrix * seen;
    // The same place on the screen, but as deep as a point that is nearer to the camera by the reach.
    seen.xyz *= 1.0 - reach / length(seen.xyz);
    vec4 nearer = projectionMatrix * seen;
    gl_Position.z = nearer.z / nearer.w * gl_Position.w;
  }
`;

/**
 * One language for both attacks: a dark line, a yellow edge, and red that fills the mark until the hit. In a stripe the
 * red runs with arrows from the charger toward the soldier; in a circle it grows from the middle under the falling rock.
 */
const FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vFromMiddle;
  varying float vFromSoldier;
  flat varying vec4 vStyle;
  void main() {
    // In units of the road, so that the edge is as wide on a long stripe as on a small circle.
    bool isStripe = vStyle.z == STRIPE_MARK;
    float passed = vStyle.w;
    vec2 fromSides = vStyle.xy - abs(vFromMiddle);
    float fromMiddle = length(vFromMiddle);
    float fromEdge = isStripe ? min(fromSides.x, fromSides.y) : vStyle.x - fromMiddle;
    if (fromEdge < 0.0) discard;

    // How far this point is behind the front of the red, which reaches the end of the mark at the hit.
    float behindFront = isStripe
      ? passed * vStyle.y * 2.0 - (vFromMiddle.y + vStyle.y)
      : passed * vStyle.x - fromMiddle;
    float filled = smoothstep(-0.04, 0.04, behindFront);
    // Faster and faster toward the hit.
    float beat = 0.5 - 0.5 * cos(6.2832 * (1.2 * passed + 2.6 * passed * passed));
    vec3 color = mix(vec3(1.0, 0.44, 0.22), mix(vec3(0.80, 0.03, 0.05), vec3(1.0, 0.16, 0.06), beat), filled);
    float cover = mix(0.55, 0.88, filled);
    if (isStripe) {
      float arrow = fract((vFromMiddle.y + abs(vFromMiddle.x) * 0.8) / 3.0 - passed * (1.0 + passed));
      float arrowCover = smoothstep(0.0, 0.03, arrow) * (1.0 - smoothstep(0.30, 0.33, arrow));
      color = mix(color, vec3(1.0, 0.88, 0.25), arrowCover * 0.85);
      cover = max(cover, arrowCover * 0.85);
    }
    float edge = 1.0 - smoothstep(0.26, 0.31, fromEdge);
    color = mix(color, mix(vec3(1.0, 0.86, 0.16), vec3(1.0, 1.0, 0.85), beat), edge);
    color = mix(color, vec3(0.16, 0.02, 0.03), 1.0 - smoothstep(0.07, 0.11, fromEdge));
    cover = max(cover, edge);
    #ifndef ROAD
      // Not over the charger, which runs along the stripe from its far end once the time to the hit has passed, and not
      // over the legs of the soldier, who stands at the near end of every mark.
      float run = max(0.0, passed - 1.0) * STRIPE_MARK_SECONDS * CHARGE_SPEED;
      float fromCharger = vFromMiddle.y + vStyle.y - run - min(run, 2.0);
      float fromNearEnd = vStyle.y - vFromMiddle.y;
      float high = smoothstep(TURNS_HIGH_FROM, TURNS_HIGH_TO, fromNearEnd);
      #ifdef LOW_OVERLAY
        float stripeShare = smoothstep(1.5, 2.5, fromNearEnd) * (1.0 - high);
        float circleShare = smoothstep(CLEAN_FROM, CLEAN_TO, abs(vFromSoldier));
      #else
        float stripeShare = high;
        float circleShare = 0.0;
      #endif
      cover *= OVERLAY_OPACITY * (isStripe ? stripeShare * smoothstep(0.8, 1.6, fromCharger) : circleShare);
    #endif
    gl_FragColor = vec4(color, cover);
  }
`;
