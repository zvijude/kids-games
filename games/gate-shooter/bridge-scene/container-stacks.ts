import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  TorusGeometry,
  type Object3D,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CONTAINER_SIZE } from './bridge-layout';
import type { BridgeWorldView, ContainerCargo } from './bridge-world-view';
import { mergeModel, paintGeometry } from './scene-models';

/** The model is a container seen from its long, ribbed side. Several of them in a row make one long container. */
const SECTIONS = 4;
const RING_RADIUS = 1.75;
const RING_WALL_HEIGHT = 1.2;
/** The cargo and its ring stand on the front part of the container's roof. */
const CARGO_FROM_FRONT = 3.1;

export type ContainerStacks = { root: Group; update(view: BridgeWorldView, seconds: number): void };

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
  const helicopter = createHelicopter(helicopterModel);
  const cargoes: Record<ContainerCargo, Object3D> = { minigun: createMinigun(), helicopter: helicopter.root };
  root.add(sections, rings.mesh, cargoes.minigun, cargoes.helicopter);

  const matrix = new Matrix4();
  const tint = new Color();
  return {
    root,
    update({ containers }, seconds) {
      cargoes.minigun.visible = false;
      cargoes.helicopter.visible = false;
      sections.count = containers.length * SECTIONS;
      rings.mesh.count = containers.length;
      const sectionLength = CONTAINER_SIZE.length / SECTIONS;
      for (let index = 0; index < containers.length; index++) {
        const container = containers[index]!;
        const kick = Math.max(0, 1 - container.secondsSinceHit / 0.09);
        tint.setScalar(1 + kick * 0.14);
        for (let section = 0; section < SECTIONS; section++) {
          const z = container.frontZ - (section + 0.5) * sectionLength - kick * 0.05;
          sections.setMatrixAt(index * SECTIONS + section, matrix.makeTranslation(container.x, 0, z));
          sections.setColorAt(index * SECTIONS + section, tint);
        }
        const cargoZ = container.frontZ - CARGO_FROM_FRONT;
        rings.mesh.setMatrixAt(index, matrix.makeTranslation(container.x, CONTAINER_SIZE.height + 0.05, cargoZ));
        const cargo = cargoes[container.cargo];
        cargo.visible = true;
        const hover = Math.sin(seconds * 2.1 + index * 1.7) * 0.12;
        cargo.position.set(container.x, CONTAINER_SIZE.height + 0.75 + hover, cargoZ);
      }
      sections.instanceMatrix.needsUpdate = true;
      if (sections.instanceColor !== null) sections.instanceColor.needsUpdate = true;
      rings.mesh.instanceMatrix.needsUpdate = true;
      rings.setSeconds(seconds);
      helicopter.rotor.rotation.y = seconds * 17;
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
  mesh.scale.setScalar(1.05);
  mesh.rotation.set(0, 0.22, 0.05);
  mesh.castShadow = true;
  return mesh;
}

function createHelicopter(model: Object3D): { root: Group; rotor: Object3D } {
  const blade = '#26405e';
  const whole = mergeModel(model, (material) => {
    if (material === 'Material.001') return '#38b4ff';
    if (material === 'Material.003') return '#d5f3ff';
    if (material === 'Material.004') return '#1b4f86';
    return blade;
  });
  whole.computeBoundingBox();
  const { min, max } = whole.boundingBox!;
  const { body, rotor } = splitOffRotor(whole, max.y - (max.y - min.y) * 0.2);
  rotor.computeBoundingBox();
  const mast = rotor.boundingBox!;
  // The three blades are not symmetric, so the middle of their box is not where the mast is; along x it is.
  const mastZ = mast.max.z - (mast.max.x - mast.min.x) / Math.sqrt(3);
  const material = new MeshLambertMaterial({ vertexColors: true, emissive: '#041c30' });
  const bodyMesh = new Mesh(body.translate(0, -min.y, -mastZ), material);
  const rotorMesh = new Mesh(rotor.translate(0, -min.y, -mastZ), material);
  // Thicker than the model: from high above, a slim body all but disappears under its blades.
  bodyMesh.scale.set(1.75, 1.5, 1.05);
  rotorMesh.scale.set(0.95, 1.5, 0.95);
  bodyMesh.castShadow = true;
  rotorMesh.castShadow = true;
  const root = new Group();
  root.add(bodyMesh, rotorMesh);
  root.rotation.y = -0.95;
  root.scale.setScalar(1.05);
  return { root, rotor: rotorMesh };
}

function splitOffRotor(whole: BufferGeometry, aboveY: number): { body: BufferGeometry; rotor: BufferGeometry } {
  const position = whole.getAttribute('position');
  const rotorVertices: number[] = [];
  const bodyVertices: number[] = [];
  for (let first = 0; first < position.count; first += 3) {
    const isRotor = [0, 1, 2].every((corner) => position.getY(first + corner) > aboveY);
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
