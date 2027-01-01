import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CustomBlending,
  CylinderGeometry,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Object3D,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CONTAINER_SIZE, WATER_Y } from './bridge-layout';
import type { BridgeWorldView, ContainerCargo, ContainerView } from './bridge-world-view';
import { createHelicopterFigure } from './helicopter-figure';
import { createPowerUpCargoFigures } from './power-up-figures';
import { mergeModel, paintGeometry } from './scene-models';

/** The model is a container seen from its long, ribbed side. Several of them in a row make one long container. */
const SECTIONS = 4;
const SECTION_LENGTH = CONTAINER_SIZE.length / SECTIONS;
const RING_RADIUS = 1.75;
const RING_WALL_HEIGHT = 1.2;
/** The cargo and its ring stand on the front part of the container's roof. */
const CARGO_FROM_FRONT = 3.1;
const CARGO_ABOVE_ROOF = 0.75;
const MINIGUN_SCALE = 1.05;
const BURST_SECONDS = 0.6;
const MINIGUN_THROW_SECONDS = 0.8;

export type ContainerStacks = {
  root: Group;
  /** `muzzle` is the end of the soldier's gun: a minigun that was won leaps there. */
  update(view: BridgeWorldView, seconds: number, muzzle: Vector3): void;
};

export function createContainerStacks(
  containerModel: Object3D,
  helicopterModel: Object3D,
  capacity: number,
): ContainerStacks {
  const root = new Group();
  const sections = new InstancedMesh(
    createSectionGeometry(containerModel),
    new MeshLambertMaterial({ vertexColors: true }),
    capacity * SECTIONS,
  );
  sections.instanceMatrix.setUsage(DynamicDrawUsage);
  sections.castShadow = true;
  sections.receiveShadow = true;
  sections.frustumCulled = false;
  const rings = createRings(capacity);
  const minigun = createMinigun();
  const helicopter = createHelicopterFigure(helicopterModel);
  const powerUps = createPowerUpCargoFigures();
  root.add(sections, rings.mesh, minigun, helicopter.root, ...Object.values(powerUps));

  const place = new Vector3();
  const turn = new Euler();
  const rotation = new Quaternion();
  const size = new Vector3();
  const matrix = new Matrix4();
  const tint = new Color();

  function addSection(brightness: number, scale: number): void {
    matrix.compose(place, rotation.setFromEuler(turn), size.setScalar(scale));
    sections.setMatrixAt(sections.count, matrix);
    sections.setColorAt(sections.count, tint.setScalar(brightness));
    sections.count += 1;
  }

  function standCargo(cargo: ContainerCargo, x: number, y: number, z: number, seconds: number): void {
    switch (cargo) {
      case 'helicopter':
        helicopter.park(x, y, z, seconds);
        return;
      case 'minigun':
        minigun.visible = true;
        minigun.position.set(x, y, z);
        minigun.scale.setScalar(MINIGUN_SCALE);
        return;
      case 'freeze':
      case 'bomb':
      case 'barrier':
        powerUps[cargo].visible = true;
        powerUps[cargo].position.set(x, y, z);
        return;
      default:
        cargo satisfies never;
    }
  }

  function addWhole({ x, frontZ, secondsSinceHit, cargo }: ContainerView, seconds: number): void {
    const kick = Math.max(0, 1 - secondsSinceHit / 0.09);
    turn.set(0, 0, 0);
    for (let section = 0; section < SECTIONS; section++) {
      place.set(x, 0, frontZ - (section + 0.5) * SECTION_LENGTH - kick * 0.05);
      addSection(1 + kick * 0.14, 1);
    }
    const cargoZ = frontZ - CARGO_FROM_FRONT;
    matrix.makeTranslation(x, CONTAINER_SIZE.height + 0.05, cargoZ);
    rings.mesh.setMatrixAt(rings.mesh.count++, matrix);
    standCargo(cargo, x, CONTAINER_SIZE.height + CARGO_ABOVE_ROOF + Math.sin(seconds * 2.1) * 0.12, cargoZ, seconds);
  }

  /** The sections are thrown apart, turn over and shrink to nothing. */
  function addBurst({ x, frontZ }: ContainerView, brokenSeconds: number): void {
    const age = brokenSeconds / BURST_SECONDS;
    if (age >= 1) return;
    for (let section = 0; section < SECTIONS; section++) {
      const side = section % 2 === 0 ? -1 : 1;
      const back = section + 0.5;
      place.set(
        x + side * brokenSeconds * 4,
        brokenSeconds * (9 + section) - 11 * brokenSeconds * brokenSeconds,
        frontZ - back * SECTION_LENGTH - (back - SECTIONS / 2) * brokenSeconds * 3,
      );
      turn.set(brokenSeconds * (2 + section), 0, -side * brokenSeconds * 5);
      addSection(1.25, 1 - age * age);
    }
  }

  /** The gun that was won leaps from the container to the soldier. */
  function throwMinigun({ x, frontZ }: ContainerView, brokenSeconds: number, muzzle: Vector3): void {
    const way = brokenSeconds / MINIGUN_THROW_SECONDS;
    if (way >= 1) return;
    const fromZ = frontZ - CARGO_FROM_FRONT;
    minigun.visible = true;
    minigun.position.set(
      x + (muzzle.x - x) * way,
      (CONTAINER_SIZE.height + CARGO_ABOVE_ROOF) * (1 - way) + muzzle.y * way + Math.sin(way * Math.PI) * 3,
      fromZ + (muzzle.z - fromZ) * way,
    );
    minigun.scale.setScalar(MINIGUN_SCALE * (1 + Math.sin(way * Math.PI) * 0.35) * (1 - way ** 6));
  }

  /** It is pushed over the outer rail, tips to the left and falls to the water together with its cargo. */
  function addSinking({ x, frontZ, cargo }: ContainerView, sinkSeconds: number, seconds: number): void {
    const fallSeconds = Math.max(0, sinkSeconds - 0.45);
    const tip = MathUtils.smoothstep(sinkSeconds, 0.25, 1) * 1.3;
    const leftX = x - MathUtils.smoothstep(sinkSeconds, 0, 0.7) * 3.6 - fallSeconds * 1.5;
    const y = MathUtils.smoothstep(sinkSeconds, 0, 0.35) * 0.9 - 11 * fallSeconds * fallSeconds;
    if (y < WATER_Y - CONTAINER_SIZE.width) return;
    turn.set(0, 0, tip);
    for (let section = 0; section < SECTIONS; section++) {
      place.set(leftX, y, frontZ - (section + 0.5) * SECTION_LENGTH);
      addSection(1, 1);
    }
    const roof = CONTAINER_SIZE.height + CARGO_ABOVE_ROOF;
    standCargo(cargo, leftX - Math.sin(tip) * roof, y + Math.cos(tip) * roof, frontZ - CARGO_FROM_FRONT, seconds);
  }

  return {
    root,
    update({ containers, helicopter: flight, soldier }, seconds, muzzle) {
      minigun.visible = false;
      helicopter.root.visible = false;
      for (const figure of Object.values(powerUps)) figure.visible = false;
      sections.count = 0;
      rings.mesh.count = 0;
      let helicopterClimb = 1;
      for (const container of containers) {
        if (!container.isPresent) continue;
        if (container.brokenSeconds !== null) {
          addBurst(container, container.brokenSeconds);
          switch (container.cargo) {
            case 'helicopter':
              helicopterClimb = container.brokenSeconds;
              break;
            case 'minigun':
              if (soldier.power > 0) throwMinigun(container, container.brokenSeconds, muzzle);
              break;
            case 'freeze':
            case 'bomb':
            case 'barrier':
              // Gone with the container: what it does is seen on the road at once, in power-up-figures.ts.
              break;
            default:
              container.cargo satisfies never;
          }
        } else if (container.sinkSeconds !== null) {
          addSinking(container, container.sinkSeconds, seconds);
        } else {
          addWhole(container, seconds);
        }
      }
      if (flight.isActive) helicopter.fly(flight, helicopterClimb, seconds);
      sections.instanceMatrix.needsUpdate = true;
      if (sections.instanceColor !== null) sections.instanceColor.needsUpdate = true;
      rings.mesh.instanceMatrix.needsUpdate = true;
      rings.setSeconds(seconds);
    },
  };
}

function createSectionGeometry(model: Object3D): BufferGeometry {
  const geometry = mergeModel(model, (material) => (material === 'Red' ? '#f0a51c' : '#ffc64d'));
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  geometry.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2);
  geometry.scale(
    CONTAINER_SIZE.width / (max.x - min.x),
    CONTAINER_SIZE.height / (max.y - min.y),
    CONTAINER_SIZE.length / SECTIONS / (max.z - min.z),
  );
  // Scaling by different amounts tilts the normals.
  geometry.computeVertexNormals();
  return geometry;
}

/** A six-barrelled gun lying on its side, as in the prize picture of the game this scene imitates. */
function createMinigun(): Mesh {
  const cyan = '#2fc4f0';
  const pale = '#a8f0ff';
  const dark = '#1f3350';
  const parts: BufferGeometry[] = [];
  const cylinder = (color: string, radius: number, length: number, x: number, y = 0, z = 0): void => {
    parts.push(
      paintGeometry(
        new CylinderGeometry(radius, radius, length, 14).rotateZ(Math.PI / 2).translate(x, y, z).toNonIndexed(),
        color,
      ),
    );
  };
  for (let barrel = 0; barrel < 6; barrel++) {
    const angle = (barrel / 6) * Math.PI * 2;
    cylinder(barrel % 2 === 0 ? dark : '#34557c', 0.1, 2.3, -0.95, Math.sin(angle) * 0.25, Math.cos(angle) * 0.25);
  }
  cylinder(cyan, 0.42, 0.22, -1.95);
  cylinder(pale, 0.4, 0.12, -1.2);
  cylinder(cyan, 0.42, 0.22, -0.45);
  cylinder(dark, 0.36, 0.5, 0.05);
  cylinder(cyan, 0.5, 0.75, 0.6);
  cylinder(dark, 0.3, 0.4, 1.15);
  const block = (color: string, size: [number, number, number], x: number, y: number, z: number): void => {
    parts.push(paintGeometry(new BoxGeometry(...size).translate(x, y, z).toNonIndexed(), color));
  };
  block(dark, [0.75, 0.75, 0.62], 0.55, -0.55, 0.1);
  block(cyan, [0.55, 0.3, 0.7], 0.55, -0.35, 0.1);
  block(cyan, [0.16, 0.5, 0.16], 0.35, 0.65, 0);
  block(cyan, [0.16, 0.5, 0.16], 0.95, 0.65, 0);
  block(pale, [0.85, 0.16, 0.2], 0.65, 0.9, 0);
  const mesh = new Mesh(mergeGeometries(parts), new MeshLambertMaterial({ vertexColors: true, emissive: '#06222e' }));
  mesh.rotation.set(0, 0.22, 0.05);
  mesh.castShadow = true;
  return mesh;
}

/** The glowing circle under each cargo: a disc on the roof and a wall of light that fades upward. */
function createRings(capacity: number): { mesh: InstancedMesh; setSeconds(seconds: number): void } {
  const disc = new PlaneGeometry(RING_RADIUS * 2.3, RING_RADIUS * 2.3).rotateX(-Math.PI / 2);
  const wall = new CylinderGeometry(RING_RADIUS, RING_RADIUS, RING_WALL_HEIGHT, 48, 1, true);
  wall.translate(0, RING_WALL_HEIGHT / 2, 0);
  const edge = new TorusGeometry(RING_RADIUS, 0.045, 6, 48).rotateX(Math.PI / 2);
  const parts = [disc, wall, edge].map((part, kind) => {
    const { count } = part.getAttribute('position');
    part.setAttribute('kind', new BufferAttribute(new Float32Array(count).fill(kind), 1));
    return part;
  });
  const uniforms = { seconds: { value: 0 } };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: RING_VERTEX_SHADER,
    fragmentShader: RING_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: 2,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
  });
  const mesh = new InstancedMesh(mergeGeometries(parts), material, capacity);
  mesh.frustumCulled = false;
  return {
    mesh,
    setSeconds(seconds) {
      uniforms.seconds.value = seconds;
    },
  };
}

const RING_VERTEX_SHADER = /* glsl */ `
  attribute float kind;
  varying float vKind;
  varying vec2 vRingUv;
  void main() {
    vKind = kind;
    vRingUv = uv;
    gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAGMENT_SHADER = /* glsl */ `
  uniform float seconds;
  varying float vKind;
  varying vec2 vRingUv;
  void main() {
    vec3 light = vec3(0.10, 0.72, 1.00);
    float glow;
    float cover;
    if (vKind < 0.5) {
      vec2 place = (vRingUv - 0.5) * 2.3;
      float distance = length(place);
      float angle = atan(place.y, place.x);
      float inside = 1.0 - smoothstep(0.96, 1.0, distance);
      float halo = 1.0 - smoothstep(0.98, 1.15, distance);
      float beam = pow(0.5 + 0.5 * sin(angle * 2.0 - seconds * 2.2), 6.0) * smoothstep(0.3, 0.9, distance);
      float inner = smoothstep(0.045, 0.0, abs(distance - 0.72)) * 0.55;
      glow = inside * (0.22 + 0.4 * distance * distance + beam * 0.5 + inner) + halo * 0.18;
      cover = inside * 0.42;
    } else if (vKind < 1.5) {
      float height = 1.0 - vRingUv.y;
      glow = height * height * (0.34 + 0.16 * sin(vRingUv.x * 75.0 + seconds * 3.0));
      cover = glow * 0.25;
    } else {
      light = vec3(0.55, 0.95, 1.00);
      glow = 1.0;
      cover = 1.0;
    }
    gl_FragColor = vec4(light * glow, cover);
  }
`;
