import { IcosahedronGeometry, type BufferGeometry } from 'three';

/** The rock of the thrower, the same over its head and in the air. */
export const ROCK_RADIUS = 0.8;
export const ROCK_COLOR = '#8a7a68';
/** Where the middle of the rock is over the road while it is held, and where it leaves the hands. */
export const ROCK_HELD_Y = 6.5;
/** The one over the head is this much larger than each of those that come out of it. */
export const HELD_ROCK_SCALE = 1.45;

export function createRockGeometry(): BufferGeometry {
  const geometry = new IcosahedronGeometry(ROCK_RADIUS, 1);
  const position = geometry.getAttribute('position');
  // Every corner is moved in or out by its own place, so that corners that meet stay together.
  for (let vertex = 0; vertex < position.count; vertex++) {
    const x = position.getX(vertex);
    const y = position.getY(vertex);
    const z = position.getZ(vertex);
    const dent = 1 + 0.1 * Math.sin(x * 4.1 + 1.3) * Math.cos(y * 3.7 - z * 4.9);
    position.setXYZ(vertex, x * dent * 1.06, y * dent * 0.92, z * dent);
  }
  geometry.computeVertexNormals();
  return geometry;
}
