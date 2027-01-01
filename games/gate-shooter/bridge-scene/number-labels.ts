import {
  CanvasTexture,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { BOSS_LOOK_BY_KIND } from './boss-look-by-kind';
import { CONTAINER_SIZE } from './bridge-layout';
import type { BridgeWorldView } from './bridge-world-view';

/** The heavy cut that a phone has; elsewhere the nearest heavy face. Only digits and signs are written with it. */
export const SCENE_NUMBER_FONT = 'Roboto, "Segoe UI", Arial, sans-serif';

const GLYPH_COLUMNS = 6;
const GLYPH_ROWS = 2;
const GLYPH_PIXELS = { width: 128, height: 160 };
const SOLID_GLYPH = 10;
const DIGIT_ADVANCE = 0.6;
const CAPACITY = 64;

const CONTAINER_NUMBER_HEIGHT = 2.1;
const BOSS_NUMBER_HEIGHT = 1.35;
const BOSS_BAR = { width: 3.1, height: 0.42, frame: 0.09, aboveBoss: 0.5 };

export type NumberLabels = { mesh: Mesh; update(view: BridgeWorldView): void };

/** All the numbers and health bars of the scene in one draw: each digit is a quad that shows a part of one texture. */
export function createNumberLabels(cameraUp: Vector3, cameraPosition: Vector3): NumberLabels {
  const towardCamera = new Vector3();
  const quad = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(quad.getIndex());
  geometry.setAttribute('position', quad.getAttribute('position'));
  const centers = new InstancedBufferAttribute(new Float32Array(CAPACITY * 3), 3).setUsage(DynamicDrawUsage);
  const rights = new InstancedBufferAttribute(new Float32Array(CAPACITY), 1).setUsage(DynamicDrawUsage);
  const ups = new InstancedBufferAttribute(new Float32Array(CAPACITY * 3), 3).setUsage(DynamicDrawUsage);
  const colors = new InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4).setUsage(DynamicDrawUsage);
  const attributes = [centers, rights, ups, colors];
  geometry.setAttribute('center', centers);
  geometry.setAttribute('widthAcross', rights);
  geometry.setAttribute('upward', ups);
  geometry.setAttribute('tintAndGlyph', colors);
  const mesh = new Mesh(
    geometry,
    new ShaderMaterial({
      uniforms: { glyphs: { value: createGlyphTexture() } },
      defines: { GLYPH_COLUMNS: GLYPH_COLUMNS.toFixed(1), GLYPH_ROWS: GLYPH_ROWS.toFixed(1) },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;

  let count = 0;
  function add(
    glyph: number, x: number, y: number, z: number, width: number,
    upX: number, upY: number, upZ: number, red: number, green: number, blue: number,
  ): void {
    if (count === CAPACITY) return;
    centers.setXYZ(count, x, y, z);
    rights.setX(count, width);
    ups.setXYZ(count, upX, upY, upZ);
    colors.setXYZW(count, red, green, blue, glyph);
    count += 1;
  }

  /** `upY` and `upZ` are the direction of the digits' height: straight up on a wall, or up the screen. */
  function writeNumber(value: number, x: number, y: number, z: number, height: number, upY: number, upZ: number): void {
    let digits = 1;
    for (let rest = value; rest >= 10; rest = Math.floor(rest / 10)) digits += 1;
    const glyphWidth = (height * GLYPH_PIXELS.width) / GLYPH_PIXELS.height;
    const advance = height * DIGIT_ADVANCE * 0.8;
    let rest = value;
    for (let place = digits - 1; place >= 0; place--) {
      add(rest % 10, x + (place - (digits - 1) / 2) * advance, y, z, glyphWidth, 0, upY * height, upZ * height, 1, 1, 1);
      rest = Math.floor(rest / 10);
    }
  }

  return {
    mesh,
    update({ containers, bosses }) {
      count = 0;
      for (const container of containers) {
        if (!container.isPresent || container.brokenSeconds !== null || container.sinkSeconds !== null) continue;
        const pop = 1 + Math.max(0, 1 - container.secondsSinceHit / 0.12) * 0.1;
        const y = CONTAINER_SIZE.height * 0.52;
        writeNumber(container.remainingHits, container.x, y, container.frontZ + 0.12, CONTAINER_NUMBER_HEIGHT * pop, 1, 0);
      }
      for (const boss of bosses) {
        if (!boss.isPresent || boss.fallSeconds !== null) continue;
        // Moved toward the camera along its own line of sight, so that it stays over the head and nothing hides it.
        const barY = BOSS_LOOK_BY_KIND[boss.kind].height + BOSS_BAR.aboveBoss;
        towardCamera.set(boss.x, barY, boss.z).sub(cameraPosition).setLength(-3);
        const x = boss.x + towardCamera.x;
        const y = barY + towardCamera.y;
        const z = boss.z + towardCamera.z;
        const { width, height, frame } = BOSS_BAR;
        add(SOLID_GLYPH, x, y, z, width + frame * 2, 0,
          cameraUp.y * (height + frame * 2), cameraUp.z * (height + frame * 2), 0.03, 0.02, 0.03);
        const filled = width * (boss.health / boss.maxHealth);
        add(SOLID_GLYPH, x - (width - filled) / 2, y, z, filled, 0, cameraUp.y * height, cameraUp.z * height, 0.9, 0.055, 0.01);
        const numberY = y + cameraUp.y * 0.62;
        const numberZ = z + cameraUp.z * 0.62;
        writeNumber(boss.health, x, numberY, numberZ, BOSS_NUMBER_HEIGHT, cameraUp.y, cameraUp.z);
      }
      geometry.instanceCount = count;
      for (const attribute of attributes) attribute.needsUpdate = true;
    },
  };
}

function createGlyphTexture(): CanvasTexture {
  const { width, height } = GLYPH_PIXELS;
  const canvas = document.createElement('canvas');
  canvas.width = GLYPH_COLUMNS * width;
  canvas.height = GLYPH_ROWS * height;
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('The browser gave no 2d canvas');
  context.font = `900 134px ${SCENE_NUMBER_FONT}`;
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.lineJoin = 'round';
  context.lineWidth = 20;
  context.strokeStyle = '#0b0b10';
  context.fillStyle = '#ffffff';
  for (let digit = 0; digit < 10; digit++) {
    const x = ((digit % GLYPH_COLUMNS) + 0.5) * width;
    const y = Math.floor(digit / GLYPH_COLUMNS) * height + 128;
    context.strokeText(String(digit), x, y);
    context.fillText(String(digit), x, y);
  }
  context.fillRect((SOLID_GLYPH % GLYPH_COLUMNS) * width, height, width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 center;
  attribute float widthAcross;
  attribute vec3 upward;
  attribute vec4 tintAndGlyph;
  varying vec2 vGlyphUv;
  varying vec3 vTint;
  void main() {
    vTint = tintAndGlyph.rgb;
    float glyph = tintAndGlyph.a;
    vec2 cell = vec2(mod(glyph, GLYPH_COLUMNS), GLYPH_ROWS - 1.0 - floor(glyph / GLYPH_COLUMNS + 0.01));
    // The solid cell is read well inside its edges, where nothing of its neighbours mixes in.
    vec2 inside = glyph > 9.5 ? vec2(0.5) : position.xy + 0.5;
    vGlyphUv = (cell + inside) / vec2(GLYPH_COLUMNS, GLYPH_ROWS);
    vec3 corner = center + vec3(widthAcross * position.x, 0.0, 0.0) + upward * position.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(corner, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D glyphs;
  varying vec2 vGlyphUv;
  varying vec3 vTint;
  void main() {
    vec4 glyph = texture2D(glyphs, vGlyphUv, -0.7);
    if (glyph.a < 0.01) discard;
    gl_FragColor = vec4(glyph.rgb * vTint, glyph.a);
    #include <colorspace_fragment>
  }
`;
