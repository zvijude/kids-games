import {
  BoxGeometry,
  CircleGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  type BufferGeometry,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HALF_PANEL, PANEL_SIZE, PANEL_X } from './bridge-layout';
import {
  LEFT_PANEL,
  RED_PANEL,
  SHOOTABLE_PANEL,
  WHOLE_PANEL,
  type BridgeWorldView,
  type PanelQueueView,
} from './bridge-world-view';
import {
  createPanelTexture,
  NUMBER_REGIONS,
  PANEL_PAINTS,
  showFlatColor,
  showRegion,
  TARGET_REGION,
  type PanelPaint,
} from './panel-texture';

/** What a shootable panel has over the others: a round target beside its number, and a tube on top that fills. */
const TARGET = { radius: 0.74, x: -0.66, y: 0.82, z: 0.16 };
const NUMBER = { width: 1.5, height: 1.36, x: 0.62, y: 0.8, z: 0.2 };
const GAUGE = { width: PANEL_SIZE.width + 0.1, height: 0.44, depth: 0.3, y: 1.86, wall: 0.08 };
const GAUGE_COLORS = { back: '#241046', fill: '#ffd21f' };
/** When the number grows it leaps up and toward the player and settles in its place. */
const NUMBER_JUMP = { seconds: 0.45, swell: 0.9, height: 0.9 };
/**
 * A hidden panel that is shown again grows out of the road. By its size and not by a fade: a see-through material would
 * need a program of its own.
 */
const GROW_SECONDS = 0.25;

export type PanelQueue = { root: Group; update(view: BridgeWorldView): void };

export function createPanelQueue(capacity: number): PanelQueue {
  const map = createPanelTexture();
  const panelMaterial = new MeshLambertMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.38 });
  const createPanels = (geometry: BufferGeometry, material: Material): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, capacity);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    return mesh;
  };
  const createSolidPanels = (geometry: BufferGeometry): InstancedMesh => {
    const mesh = createPanels(geometry, panelMaterial);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  const wholePlus = createSolidPanels(createPanelGeometry(PANEL_PAINTS.wholePlus, PANEL_SIZE.width));
  const halfPlus = createSolidPanels(createPanelGeometry(PANEL_PAINTS.halfPlus, HALF_PANEL.width));
  const halfRed = createSolidPanels(createPanelGeometry(PANEL_PAINTS.halfRed, HALF_PANEL.width));
  const shootable = createSolidPanels(createShootableGeometry());
  const numberMaterial = new MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  const numbers = NUMBER_REGIONS.map((region) => createPanels(showRegion(new PlaneGeometry(NUMBER.width, NUMBER.height), region), numberMaterial));
  const gaugeBacks = createPanels(
    new BoxGeometry(GAUGE.width, GAUGE.height, GAUGE.depth).translate(0, GAUGE.y, 0),
    new MeshLambertMaterial({ color: GAUGE_COLORS.back }),
  );
  gaugeBacks.castShadow = true;
  const fillWidth = GAUGE.width - GAUGE.wall * 2;
  const gaugeFills = createPanels(
    // From its left end, so that a scale across makes it longer to the right.
    new BoxGeometry(fillWidth, GAUGE.height - GAUGE.wall * 2, GAUGE.depth).translate(fillWidth / 2, GAUGE.y + 0.02, 0.06),
    new MeshLambertMaterial({ color: GAUGE_COLORS.fill, emissive: GAUGE_COLORS.fill, emissiveIntensity: 0.45 }),
  );
  const meshes = [wholePlus, halfPlus, halfRed, shootable, gaugeBacks, gaugeFills, ...numbers];
  const root = new Group();
  root.add(...meshes);

  const matrix = new Matrix4();
  const add = (mesh: InstancedMesh): void => {
    mesh.setMatrixAt(mesh.count++, matrix);
  };

  function addShootable(panels: PanelQueueView, slot: number, z: number, size: number): void {
    const { number, fillShare, secondsSinceNumberRose } = panels;
    matrix.makeScale(size, size, size).setPosition(PANEL_X, 0, z);
    add(shootable);
    add(gaugeBacks);
    const jump = Math.sin(Math.min(1, secondsSinceNumberRose[slot]! / NUMBER_JUMP.seconds) * Math.PI);
    const scale = size * (1 + jump * NUMBER_JUMP.swell);
    matrix
      .makeScale(scale, scale, 1)
      .setPosition(
        PANEL_X + size * NUMBER.x * (1 - jump * 0.6),
        size * (NUMBER.y + jump * NUMBER_JUMP.height),
        z + size * (NUMBER.z + jump * 0.6),
      );
    add(numbers[number[slot]! - 1]!);
    if (fillShare[slot] === 0) return;
    matrix.makeScale(size * fillShare[slot]!, size, size).setPosition(PANEL_X - (size * fillWidth) / 2, 0, z);
    add(gaugeFills);
  }

  return {
    root,
    update({ panels }) {
      for (const mesh of meshes) mesh.count = 0;
      for (let slot = 0; slot < panels.capacity; slot++) {
        if (panels.visible[slot] === 0) continue;
        const z = panels.z[slot]!;
        const size = Math.min(1, panels.secondsSinceShownAgain[slot]! / GROW_SECONDS);
        if (panels.kind[slot] === SHOOTABLE_PANEL) {
          addShootable(panels, slot, z, size);
          continue;
        }
        matrix.makeScale(size, size, size).setPosition(middleXOf(panels, slot), 0, z);
        if (panels.kind[slot] === RED_PANEL) add(halfRed);
        else add(panels.side[slot] === WHOLE_PANEL ? wholePlus : halfPlus);
      }
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function middleXOf({ side }: PanelQueueView, slot: number): number {
  if (side[slot] === WHOLE_PANEL) return PANEL_X;
  return side[slot] === LEFT_PANEL ? PANEL_X - HALF_PANEL.asideX : PANEL_X + HALF_PANEL.asideX;
}

function createPanelGeometry(paint: PanelPaint, width: number): BufferGeometry {
  const { height } = PANEL_SIZE;
  const [light, middle, dark] = [0, 1, 2];
  const parts: BufferGeometry[] = [
    showRegion(new PlaneGeometry(width, height).translate(0, height / 2 + 0.06, 0.071), paint.face),
    showFlatColor(new BoxGeometry(width, height, 0.14).translate(0, height / 2 + 0.06, 0), paint, middle!),
    // The rounded rail along the top and the one along the foot stick out at both sides.
    showFlatColor(
      new CylinderGeometry(0.1, 0.1, width + 0.3, 10).rotateZ(Math.PI / 2).translate(0, height + 0.08, 0), paint, light!),
    showFlatColor(
      new CylinderGeometry(0.09, 0.09, width + 0.3, 8).rotateZ(Math.PI / 2).translate(0, 0.1, 0.02), paint, dark!),
  ];
  for (const side of [-1, 1]) {
    const post = new CylinderGeometry(0.075, 0.075, height + 0.3, 8).translate(side * (width / 2), height / 2 + 0.1, 0.03);
    parts.push(showFlatColor(post, paint, light!));
  }
  return mergeGeometries(parts);
}

function createShootableGeometry(): BufferGeometry {
  const target = showRegion(new CircleGeometry(TARGET.radius, 32), TARGET_REGION).translate(TARGET.x, TARGET.y, TARGET.z);
  const rim = new CylinderGeometry(TARGET.radius, TARGET.radius, 0.14, 32, 1, true)
    .rotateX(Math.PI / 2)
    .translate(TARGET.x, TARGET.y, TARGET.z - 0.07);
  return mergeGeometries([
    createPanelGeometry(PANEL_PAINTS.shootable, PANEL_SIZE.width),
    target,
    showFlatColor(rim, PANEL_PAINTS.shootable, 2),
  ]);
}
