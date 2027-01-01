import { BoxGeometry, CylinderGeometry, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintGeometry } from './scene-models';

const STEEL = '#c6d3e2';
const FRAME = '#33404f';
const RIVET = '#f2f7fc';
const CAP = '#ffb31a';
const THICKNESS = 0.16;

/**
 * One plate of the barrier: steel in a dark frame with an amber cap, which tells it from the grey of the road. It stands
 * on y = 0 with its faces along z, and looks the same from both sides. The cargo and the barrier itself are made of it.
 */
export function createSteelPlateGeometry(width: number, height: number): BufferGeometry {
  const box = (color: string, size: [number, number, number], x: number, y: number): BufferGeometry =>
    paintGeometry(new BoxGeometry(...size).translate(x, y, 0).toNonIndexed(), color);
  const capHeight = height * 0.2;
  const parts = [
    box(FRAME, [width, height, THICKNESS], 0, height / 2),
    box(STEEL, [width - 0.16, height - capHeight - 0.14, THICKNESS + 0.06], 0, (height - capHeight) / 2 + 0.02),
    box(CAP, [width + 0.04, capHeight, THICKNESS + 0.12], 0, height - capHeight / 2 + 0.03),
  ];
  for (const x of [-1, 1]) {
    for (const y of [0.2, 0.62]) {
      parts.push(
        paintGeometry(
          new CylinderGeometry(0.06, 0.06, THICKNESS + 0.14, 8)
            .rotateX(Math.PI / 2)
            .translate(x * (width / 2 - 0.2), y * height, 0)
            .toNonIndexed(),
          RIVET,
        ),
      );
    }
  }
  return mergeGeometries(parts);
}
