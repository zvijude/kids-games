import {
  BoxGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createSeededRandom } from '../seeded-random';
import { BRIDGE_FAR_Z, BRIDGE_NEAR_Z, DIVIDER_NEAR_Z, LEFT_LANE, RAIL_REACH, RIGHT_LANE, WATER_Y } from './bridge-layout';
import { forEachMesh, paintGeometry } from './scene-models';

const DECK_TILE_LENGTH = 16;
const DECK_THICKNESS = 1.1;
const RAIL_HEIGHT = 1.35;
const RAIL_SECTION = 2.6;
const PILLAR_SPACING = 21;
const PILLAR_FIRST_Z = -3.5;
const STONE = '#b9b4ae';
const STONE_DARK = '#9b968f';
const RAIL = '#5b616c';
const RAIL_DARK = '#3f444e';

/**
 * The decks, the rails, the pillars and the painted lines: nothing here ever moves. They fill most of the screen, so
 * they are drawn after whatever stands on them: a pixel that is already covered is not painted again.
 */
export function createBridgeStructure(): Group {
  const group = new Group();
  group.add(createDecks(), createSolids());
  // Only on the meshes: the order of a group goes before that of any mesh outside it, the water too.
  forEachMesh(group, (mesh) => (mesh.renderOrder = 1));
  return group;
}

function box(
  color: string,
  size: readonly [number, number, number],
  center: readonly [number, number, number],
): BufferGeometry {
  return paintGeometry(new BoxGeometry(...size).translate(...center).toNonIndexed(), color);
}

function createSolids(): Mesh {
  const length = BRIDGE_NEAR_Z - BRIDGE_FAR_Z;
  const middleZ = (BRIDGE_NEAR_Z + BRIDGE_FAR_Z) / 2;
  const parts: BufferGeometry[] = [];
  for (const lane of [LEFT_LANE, RIGHT_LANE]) {
    const width = lane.maxX - lane.minX;
    parts.push(
      box(STONE_DARK, [width, DECK_THICKNESS, length], [(lane.minX + lane.maxX) / 2, -DECK_THICKNESS / 2 - 0.02, middleZ]),
    );
  }
  // The plaza in front of the divider joins the two lanes, and the soldier crosses there.
  const gapWidth = RIGHT_LANE.minX - LEFT_LANE.maxX;
  const gapMiddleX = (RIGHT_LANE.minX + LEFT_LANE.maxX) / 2;
  const plazaLength = BRIDGE_NEAR_Z - DIVIDER_NEAR_Z;
  parts.push(
    box(
      STONE_DARK,
      [gapWidth, DECK_THICKNESS, plazaLength],
      [gapMiddleX, -DECK_THICKNESS / 2 - 0.02, DIVIDER_NEAR_Z + plazaLength / 2],
    ),
    // The block where the divider begins.
    box(STONE, [gapWidth + 0.25, 1.35, 0.8], [gapMiddleX, 0.67, DIVIDER_NEAR_Z]),
    box('#cfcac3', [gapWidth + 0.45, 0.16, 1], [gapMiddleX, 1.4, DIVIDER_NEAR_Z]),
  );

  pushRail(parts, LEFT_LANE.minX - RAIL_REACH / 2, BRIDGE_NEAR_Z, 1);
  pushRail(parts, RIGHT_LANE.maxX + RAIL_REACH / 2, BRIDGE_NEAR_Z, -1);
  pushRail(parts, LEFT_LANE.maxX + 0.06, DIVIDER_NEAR_Z, -1);
  pushRail(parts, RIGHT_LANE.minX - 0.06, DIVIDER_NEAR_Z, 1);

  for (let z = PILLAR_FIRST_Z; z > BRIDGE_FAR_Z; z -= PILLAR_SPACING) {
    for (const x of [LEFT_LANE.minX - 1.35, RIGHT_LANE.maxX + 1.35]) pushPillar(parts, x, z);
  }

  const mesh = new Mesh(mergeGeometries(parts), new MeshLambertMaterial({ vertexColors: true }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** `inward` is the side of the rail on which its posts stand: 1 to the right, -1 to the left. */
function pushRail(parts: BufferGeometry[], x: number, nearZ: number, inward: 1 | -1): void {
  const length = nearZ - BRIDGE_FAR_Z;
  const middleZ = (nearZ + BRIDGE_FAR_Z) / 2;
  parts.push(
    box('#7c838f', [RAIL_REACH, 0.12, length], [x, RAIL_HEIGHT, middleZ]),
    box(RAIL_DARK, [0.2, 0.18, length], [x, 0.09, middleZ]),
  );
  for (let z = nearZ - RAIL_SECTION / 2; z > BRIDGE_FAR_Z; z -= RAIL_SECTION) {
    // The slit between two plates lets a stripe of sunlight fall on the road.
    parts.push(
      box(RAIL, [0.1, RAIL_HEIGHT - 0.38, RAIL_SECTION - 0.34], [x, RAIL_HEIGHT / 2 + 0.06, z]),
      box(RAIL_DARK, [0.2, RAIL_HEIGHT, 0.14], [x + inward * 0.1, RAIL_HEIGHT / 2, z - RAIL_SECTION / 2]),
    );
  }
}

function pushPillar(parts: BufferGeometry[], x: number, z: number): void {
  const top = 0.75;
  const height = top - WATER_Y + 1;
  parts.push(
    box(STONE_DARK, [2.1, height, 2.5], [x, top - height / 2, z]),
    box(STONE, [2.35, 0.5, 2.8], [x, top - 0.9, z]),
    box('#c3c0bc', [2.5, 0.75, 3], [x, top + 0.3, z]),
  );
}

function createDecks(): Group {
  const group = new Group();
  const map = createDeckTexture();
  const material = new MeshLambertMaterial({ map });
  const nearLength = BRIDGE_NEAR_Z - BRIDGE_FAR_Z;
  const surfaces: BufferGeometry[] = [
    deckSurface(LEFT_LANE.minX, LEFT_LANE.maxX, BRIDGE_NEAR_Z, nearLength),
    deckSurface(RIGHT_LANE.minX, RIGHT_LANE.maxX, BRIDGE_NEAR_Z, nearLength),
    deckSurface(LEFT_LANE.maxX, RIGHT_LANE.minX, BRIDGE_NEAR_Z, BRIDGE_NEAR_Z - DIVIDER_NEAR_Z),
  ];
  const deck = new Mesh(mergeGeometries(surfaces), material);
  deck.receiveShadow = true;

  const lines: BufferGeometry[] = [
    paintGeometry(flatStrip(LEFT_LANE.maxX - 0.28, 0.16, BRIDGE_NEAR_Z, nearLength), '#f2f0ec'),
    paintGeometry(flatStrip(LEFT_LANE.minX + 0.32, 0.12, BRIDGE_NEAR_Z, nearLength), '#dcd9d3'),
  ];
  const paint = new Mesh(
    mergeGeometries(lines),
    new MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  );
  paint.receiveShadow = true;
  group.add(deck, paint);
  return group;
}

function deckSurface(minX: number, maxX: number, nearZ: number, length: number): BufferGeometry {
  const geometry = new PlaneGeometry(maxX - minX, length).rotateX(-Math.PI / 2);
  geometry.translate((minX + maxX) / 2, 0, nearZ - length / 2);
  // The texture lies on the world and not on each surface, so that the joints run straight across all of them.
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let vertex = 0; vertex < position.count; vertex++) {
    uv.setXY(vertex, position.getX(vertex) / DECK_TILE_LENGTH, -position.getZ(vertex) / DECK_TILE_LENGTH);
  }
  return geometry;
}

function flatStrip(centerX: number, width: number, nearZ: number, length: number): BufferGeometry {
  return new PlaneGeometry(width, length)
    .rotateX(-Math.PI / 2)
    .translate(centerX, 0.004, nearZ - length / 2)
    .toNonIndexed();
}

/** Concrete: soft stains, fine grain and a joint every few units. */
function createDeckTexture(): CanvasTexture {
  const side = 1024;
  const random = createSeededRandom(11);
  const canvas = document.createElement('canvas');
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('The browser gave no 2d canvas');
  context.fillStyle = '#a29e9f';
  context.fillRect(0, 0, side, side);
  for (let stain = 0; stain < 90; stain++) {
    const radius = 40 + random() * 150;
    const x = random() * side;
    const y = random() * side;
    const isLight = random() < 0.5;
    // Drawn again on the other side of each edge, so that the texture repeats without a seam.
    for (const shiftX of [-side, 0, side]) {
      for (const shiftY of [-side, 0, side]) {
        const gradient = context.createRadialGradient(x + shiftX, y + shiftY, 0, x + shiftX, y + shiftY, radius);
        gradient.addColorStop(0, isLight ? 'rgb(214 209 205 / 0.16)' : 'rgb(118 114 118 / 0.12)');
        gradient.addColorStop(1, isLight ? 'rgb(214 209 205 / 0)' : 'rgb(118 114 118 / 0)');
        context.fillStyle = gradient;
        context.fillRect(x + shiftX - radius, y + shiftY - radius, radius * 2, radius * 2);
      }
    }
  }
  for (let grain = 0; grain < 9000; grain++) {
    context.fillStyle = random() < 0.5 ? 'rgb(255 255 255 / 0.07)' : 'rgb(40 40 50 / 0.07)';
    context.fillRect(random() * side, random() * side, 1 + random() * 2, 1 + random() * 2);
  }
  for (const y of [0, side / 2]) {
    context.fillStyle = 'rgb(70 68 74 / 0.5)';
    context.fillRect(0, y, side, 4);
    context.fillStyle = 'rgb(255 255 255 / 0.25)';
    context.fillRect(0, y + 4, side, 2);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}
