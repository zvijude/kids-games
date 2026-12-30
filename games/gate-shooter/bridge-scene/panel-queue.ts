import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PANEL_SIZE, RIGHT_LANE } from './bridge-layout';
import type { BridgeWorldView } from './bridge-world-view';
import { SCENE_NUMBER_FONT } from './number-labels';

/** The texture is the face of the panel, and above it a strip with one flat colour after another for its other parts. */
const TEXTURE_SIZE = { width: 512, height: 288 };
const FACE_SHARE = 226 / 288;
const FLAT_COLORS = ['#7cc4ff', '#2f8ff5', '#1763c9'] as const;

export type PanelQueue = { mesh: InstancedMesh; update(view: BridgeWorldView): void };

export function createPanelQueue(capacity: number): PanelQueue {
  const map = createPanelTexture();
  const material = new MeshLambertMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.38 });
  const mesh = new InstancedMesh(createPanelGeometry(), material, capacity);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const matrix = new Matrix4();
  const middleX = (RIGHT_LANE.minX + RIGHT_LANE.maxX) / 2;
  return {
    mesh,
    update({ panels }) {
      let count = 0;
      for (let slot = 0; slot < panels.capacity; slot++) {
        if (panels.visible[slot] === 0) continue;
        mesh.setMatrixAt(count++, matrix.makeTranslation(middleX, 0, panels.z[slot]!));
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function createPanelGeometry(): BufferGeometry {
  const { width, height } = PANEL_SIZE;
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
  const u = (colorIndex + 0.5) / FLAT_COLORS.length;
  for (let vertex = 0; vertex < uv.count; vertex++) uv.setXY(vertex, u, (1 + FACE_SHARE) / 2);
  return geometry;
}

function createPanelTexture(): CanvasTexture {
  const { width, height } = TEXTURE_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('The browser gave no 2d canvas');
  const faceHeight = height * FACE_SHARE;
  const faceTop = height - faceHeight;
  for (const [index, color] of FLAT_COLORS.entries()) {
    context.fillStyle = color;
    context.fillRect((index * width) / FLAT_COLORS.length, 0, width / FLAT_COLORS.length, faceTop);
  }
  const shine = context.createLinearGradient(0, faceTop, 0, height);
  shine.addColorStop(0, '#6fbcff');
  shine.addColorStop(0.22, '#3b9bff');
  shine.addColorStop(1, '#1b74ea');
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
  context.strokeStyle = 'rgb(160 215 255 / 0.75)';
  context.lineWidth = 7;
  context.strokeRect(9, faceTop + 9, width - 18, faceHeight - 18);

  context.font = `900 196px ${SCENE_NUMBER_FONT}`;
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.lineJoin = 'round';
  context.lineWidth = 26;
  context.strokeStyle = '#0a0f1c';
  context.fillStyle = '#ffffff';
  // High on the panel: the next panel hides the lower part of those that are far away.
  const baseline = height - 52;
  for (const [character, x] of [['+', width * 0.33], ['1', width * 0.62]] as const) {
    context.strokeText(character, x, baseline);
    context.fillText(character, x, baseline);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
