import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type BufferGeometry,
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
import { SCENE_NUMBER_FONT } from './number-labels';

/** The texture is the face of the panel, and above it a strip with one flat colour after another for its other parts. */
const TEXTURE_SIZE = { width: 512, height: 288 };
const FACE_SHARE = 226 / 288;
/** `flat` is for the other parts of the panel, from light to dark; `shine` is the face from its top down. */
type PanelColors = { flat: readonly [string, string, string]; shine: readonly [string, string, string]; frame: string };
const BLUE: PanelColors = {
  flat: ['#7cc4ff', '#2f8ff5', '#1763c9'],
  shine: ['#6fbcff', '#3b9bff', '#1b74ea'],
  frame: 'rgb(160 215 255 / 0.75)',
};
const RED: PanelColors = {
  flat: ['#ff9a8c', '#ef4136', '#a81c18'],
  shine: ['#ff8a7c', '#f54b3f', '#cf241e'],
  frame: 'rgb(255 200 190 / 0.75)',
};
const VIOLET: PanelColors = {
  flat: ['#c9a6ff', '#8b53f0', '#5a28b8'],
  shine: ['#bb93ff', '#9560f5', '#6c35d6'],
  frame: 'rgb(220 200 255 / 0.75)',
};

/** One mesh for each: every face has a texture of its own. */
type PanelLook = { text: string; isWhole: boolean; colors: PanelColors };
const WHOLE_PLUS: PanelLook = { text: '+1', isWhole: true, colors: BLUE };
const HALF_PLUS: PanelLook = { text: '+1', isWhole: false, colors: BLUE };
const HALF_RED: PanelLook = { text: '-1', isWhole: false, colors: RED };
/** By the number of the panel, from 1. */
const SHOOTABLE_LOOKS: readonly PanelLook[] = ['+1', '+2', '+3', '+4'].map((text) => ({ text, isWhole: true, colors: VIOLET }));
const PANEL_LOOKS: readonly PanelLook[] = [WHOLE_PLUS, HALF_PLUS, HALF_RED, ...SHOOTABLE_LOOKS];

/** The bar that fills along the foot of a shootable panel. */
const FILL_BAR = { width: PANEL_SIZE.width - 0.3, height: 0.2, y: 0.28, z: 0.1, color: '#ffe066' };

export type PanelQueue = { root: Group; update(view: BridgeWorldView): void };

export function createPanelQueue(capacity: number): PanelQueue {
  const root = new Group();
  const meshes = new Map(PANEL_LOOKS.map((look) => [look, createPanelMesh(look, capacity)]));
  const fillBars = new InstancedMesh(
    new BoxGeometry(FILL_BAR.width, FILL_BAR.height, 0.08).translate(FILL_BAR.width / 2, FILL_BAR.y, FILL_BAR.z),
    new MeshLambertMaterial({ color: FILL_BAR.color, emissive: FILL_BAR.color, emissiveIntensity: 0.4 }),
    capacity,
  );
  fillBars.instanceMatrix.setUsage(DynamicDrawUsage);
  fillBars.frustumCulled = false;
  root.add(...meshes.values(), fillBars);
  const matrix = new Matrix4();
  return {
    root,
    update({ panels }) {
      for (const mesh of meshes.values()) mesh.count = 0;
      fillBars.count = 0;
      for (let slot = 0; slot < panels.capacity; slot++) {
        if (panels.visible[slot] === 0) continue;
        const z = panels.z[slot]!;
        const mesh = meshes.get(lookOf(panels, slot))!;
        mesh.setMatrixAt(mesh.count++, matrix.makeTranslation(middleXOf(panels, slot), 0, z));
        if (panels.fillShare[slot] === 0) continue;
        matrix.makeScale(panels.fillShare[slot]!, 1, 1).setPosition(PANEL_X - FILL_BAR.width / 2, 0, z);
        fillBars.setMatrixAt(fillBars.count++, matrix);
      }
      for (const mesh of [...meshes.values(), fillBars]) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function lookOf({ kind, side, number }: PanelQueueView, slot: number): PanelLook {
  if (kind[slot] === SHOOTABLE_PANEL) return SHOOTABLE_LOOKS[number[slot]! - 1]!;
  if (kind[slot] === RED_PANEL) return HALF_RED;
  return side[slot] === WHOLE_PANEL ? WHOLE_PLUS : HALF_PLUS;
}

function middleXOf({ side }: PanelQueueView, slot: number): number {
  if (side[slot] === WHOLE_PANEL) return PANEL_X;
  return side[slot] === LEFT_PANEL ? PANEL_X - HALF_PANEL.asideX : PANEL_X + HALF_PANEL.asideX;
}

function createPanelMesh(look: PanelLook, capacity: number): InstancedMesh {
  const map = createPanelTexture(look);
  const material = new MeshLambertMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.38 });
  const mesh = new InstancedMesh(createPanelGeometry(look), material, capacity);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

function createPanelGeometry({ isWhole }: PanelLook): BufferGeometry {
  const { height } = PANEL_SIZE;
  const width = isWhole ? PANEL_SIZE.width : HALF_PANEL.width;
  const [light, middle, dark] = [0, 1, 2];
  const face = new PlaneGeometry(width, height).translate(0, height / 2 + 0.06, 0.071);
  const faceUv = face.getAttribute('uv');
  for (let vertex = 0; vertex < faceUv.count; vertex++) faceUv.setY(vertex, faceUv.getY(vertex) * FACE_SHARE);
  const parts: BufferGeometry[] = [
    face,
    flat(new BoxGeometry(width, height, 0.14).translate(0, height / 2 + 0.06, 0), middle!),
    // The rounded rail along the top and the one along the foot stick out at both sides.
    flat(new CylinderGeometry(0.1, 0.1, width + 0.3, 10).rotateZ(Math.PI / 2).translate(0, height + 0.08, 0), light!),
    flat(new CylinderGeometry(0.09, 0.09, width + 0.3, 8).rotateZ(Math.PI / 2).translate(0, 0.1, 0.02), dark!),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      flat(new CylinderGeometry(0.075, 0.075, height + 0.3, 8).translate(side * (width / 2), height / 2 + 0.1, 0.03), light!),
    );
  }
  return mergeGeometries(parts);
}

/** Points the whole part at one of the flat colours. */
function flat(geometry: BufferGeometry, colorIndex: number): BufferGeometry {
  const uv = geometry.getAttribute('uv');
  const u = (colorIndex + 0.5) / 3;
  for (let vertex = 0; vertex < uv.count; vertex++) uv.setXY(vertex, u, (1 + FACE_SHARE) / 2);
  return geometry;
}

function createPanelTexture({ text, isWhole, colors }: PanelLook): CanvasTexture {
  const { height } = TEXTURE_SIZE;
  const width = isWhole ? TEXTURE_SIZE.width : Math.round((TEXTURE_SIZE.width * HALF_PANEL.width) / PANEL_SIZE.width);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('The browser gave no 2d canvas');
  const faceHeight = height * FACE_SHARE;
  const faceTop = height - faceHeight;
  for (const [index, color] of colors.flat.entries()) {
    context.fillStyle = color;
    context.fillRect((index * width) / 3, 0, width / 3, faceTop);
  }
  const shine = context.createLinearGradient(0, faceTop, 0, height);
  shine.addColorStop(0, colors.shine[0]);
  shine.addColorStop(0.22, colors.shine[1]);
  shine.addColorStop(1, colors.shine[2]);
  context.fillStyle = shine;
  context.fillRect(0, faceTop, width, faceHeight);
  // A slanted reflection, as on painted metal.
  context.fillStyle = 'rgb(255 255 255 / 0.1)';
  context.beginPath();
  context.moveTo(width * 0.02, height);
  context.lineTo(width * 0.2, faceTop);
  context.lineTo(width * 0.34, faceTop);
  context.lineTo(width * 0.16, height);
  context.fill();
  context.strokeStyle = colors.frame;
  context.lineWidth = 7;
  context.strokeRect(9, faceTop + 9, width - 18, faceHeight - 18);

  context.font = `900 ${isWhole ? 196 : 140}px ${SCENE_NUMBER_FONT}`;
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.lineJoin = 'round';
  context.lineWidth = isWhole ? 26 : 18;
  context.strokeStyle = '#0a0f1c';
  context.fillStyle = '#ffffff';
  // High on the panel: the next panel hides the lower part of those that are far away.
  const baseline = height - (isWhole ? 52 : 74);
  for (const [character, x] of [[text[0]!, width * 0.33], [text[1]!, width * (isWhole ? 0.62 : 0.68)]] as const) {
    context.strokeText(character, x, baseline);
    context.fillText(character, x, baseline);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
