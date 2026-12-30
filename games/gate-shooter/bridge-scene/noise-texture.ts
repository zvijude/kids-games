import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three';
import { createSeededRandom } from '../seeded-random';

const SIDE = 256;
const COARSEST_CELLS = 4;
const OCTAVES = 5;

/**
 * Cloudy noise that repeats without a seam, with a different cloud in each of the four channels. The water and the fire
 * read it instead of computing noise for every pixel, which a phone has no time for.
 */
export function createNoiseTexture(): DataTexture {
  const data = new Uint8Array(SIDE * SIDE * 4);
  for (let channel = 0; channel < 4; channel++) {
    const cloud = createCloud(createSeededRandom(101 + channel));
    for (let pixel = 0; pixel < cloud.length; pixel++) data[pixel * 4 + channel] = cloud[pixel]! * 255;
  }
  const texture = new DataTexture(data, SIDE, SIDE, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function createCloud(random: () => number): Float32Array {
  const cloud = new Float32Array(SIDE * SIDE);
  let strength = 0.5;
  for (let octave = 0; octave < OCTAVES; octave++) {
    const cells = COARSEST_CELLS << octave;
    const corners = Float32Array.from({ length: cells * cells }, random);
    for (let y = 0; y < SIDE; y++) {
      for (let x = 0; x < SIDE; x++) {
        cloud[y * SIDE + x]! += strength * smoothValue(corners, cells, (x / SIDE) * cells, (y / SIDE) * cells);
      }
    }
    strength /= 2;
  }
  // Stretched to the whole range, so that a threshold in a shader means the same in every channel.
  let lowest = Infinity;
  let highest = -Infinity;
  for (const value of cloud) {
    lowest = Math.min(lowest, value);
    highest = Math.max(highest, value);
  }
  return cloud.map((value) => (value - lowest) / (highest - lowest));
}

function smoothValue(corners: Float32Array, cells: number, x: number, y: number): number {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const right = (left + 1) % cells;
  const bottom = (top + 1) % cells;
  const alongX = smoothStep(x - left);
  const alongY = smoothStep(y - top);
  const upper = corners[top * cells + left]! * (1 - alongX) + corners[top * cells + right]! * alongX;
  const lower = corners[bottom * cells + left]! * (1 - alongX) + corners[bottom * cells + right]! * alongX;
  return upper * (1 - alongY) + lower * alongY;
}

function smoothStep(value: number): number {
  return value * value * (3 - 2 * value);
}
