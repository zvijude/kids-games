import { CanvasTexture, SRGBColorSpace, type BufferGeometry } from 'three';
import { HALF_PANEL, PANEL_SIZE } from './bridge-layout';
import { SCENE_NUMBER_FONT } from './number-labels';
import { PANEL_COLORS, type PanelColors } from './panel-colors';

/** In pixels of the texture, from its top left corner. */
type Region = { x: number; y: number; width: number; height: number };

const TEXTURE_SIDE = 1024;
/** Above each face is a strip with one flat colour after another, for the other parts of the panel. */
const FLAT_STRIP_HEIGHT = 62;
const FACE_HEIGHT = 226;
const WHOLE_FACE_WIDTH = 512;
const HALF_FACE_WIDTH = Math.round((WHOLE_FACE_WIDTH * HALF_PANEL.width) / PANEL_SIZE.width);
/** Keeps a part from showing at the edge of the next one when the texture is seen small. */
const GAP = 24;
const ROW_Y = { plusAndRed: 0, shootable: 312, numbers: 624 };

const facesAt = (x: number, y: number, width: number): { flat: Region; face: Region } => ({
  flat: { x, y, width, height: FLAT_STRIP_HEIGHT },
  face: { x, y: y + FLAT_STRIP_HEIGHT, width, height: FACE_HEIGHT },
});

/** The painted panels: a face, and the strip with its three flat colours. */
export const PANEL_PAINTS = {
  wholePlus: facesAt(0, ROW_Y.plusAndRed, WHOLE_FACE_WIDTH),
  halfPlus: facesAt(WHOLE_FACE_WIDTH + GAP, ROW_Y.plusAndRed, HALF_FACE_WIDTH),
  halfRed: facesAt(WHOLE_FACE_WIDTH + HALF_FACE_WIDTH + GAP * 2, ROW_Y.plusAndRed, HALF_FACE_WIDTH),
  shootable: facesAt(0, ROW_Y.shootable, WHOLE_FACE_WIDTH),
} as const;
export type PanelPaint = (typeof PANEL_PAINTS)[keyof typeof PANEL_PAINTS];

export const TARGET_REGION: Region = { x: WHOLE_FACE_WIDTH + GAP, y: ROW_Y.shootable, width: 288, height: 288 };
/** The numbers of a shootable panel, from "+1": apart from its face, so that they can jump. */
export const NUMBER_REGIONS: readonly Region[] = [0, 1, 2, 3].map((index) => ({
  x: index * 256,
  y: ROW_Y.numbers,
  width: 256,
  height: 232,
}));

/** Spreads the region over a part whose corners lie at 0 and 1 of its own uv. */
export function showRegion<Part extends BufferGeometry>(part: Part, { x, y, width, height }: Region): Part {
  const uv = part.getAttribute('uv');
  for (let vertex = 0; vertex < uv.count; vertex++) {
    uv.setXY(
      vertex,
      (x + uv.getX(vertex) * width) / TEXTURE_SIDE,
      1 - (y + (1 - uv.getY(vertex)) * height) / TEXTURE_SIDE,
    );
  }
  return part;
}

/** Gives the whole part one of the flat colours of the panel: 0 is the light one, 2 the dark one. */
export function showFlatColor<Part extends BufferGeometry>(part: Part, { flat }: PanelPaint, colorIndex: number): Part {
  const uv = part.getAttribute('uv');
  const u = (flat.x + ((colorIndex + 0.5) / 3) * flat.width) / TEXTURE_SIDE;
  const v = 1 - (flat.y + flat.height / 2) / TEXTURE_SIDE;
  for (let vertex = 0; vertex < uv.count; vertex++) uv.setXY(vertex, u, v);
  return part;
}

/** All that is painted on the panels, in one texture that is ready before the first touch. */
export function createPanelTexture(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIDE;
  canvas.height = TEXTURE_SIDE;
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('The browser gave no 2d canvas');
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.lineJoin = 'round';
  paintPanel(context, PANEL_PAINTS.wholePlus, PANEL_COLORS.plus);
  paintPanel(context, PANEL_PAINTS.halfPlus, PANEL_COLORS.plus);
  paintPanel(context, PANEL_PAINTS.halfRed, PANEL_COLORS.red);
  paintPanel(context, PANEL_PAINTS.shootable, PANEL_COLORS.shootable);
  // High on the panel: the next panel hides the lower part of those that are far away.
  const write = ({ x, y, width, height }: Region, text: string, size: number, outline: number, fromFoot: number): void => {
    context.font = `900 ${size}px ${SCENE_NUMBER_FONT}`;
    context.lineWidth = outline;
    context.strokeStyle = '#0a0f1c';
    context.fillStyle = '#ffffff';
    const isHalf = width < height;
    for (const [character, place] of [[text[0]!, isHalf ? 0.3 : 0.33], [text[1]!, isHalf ? 0.7 : 0.65]] as const) {
      context.strokeText(character, x + width * place, y + height - fromFoot);
      context.fillText(character, x + width * place, y + height - fromFoot);
    }
  };
  write(PANEL_PAINTS.wholePlus.face, '+1', 196, 26, 52);
  write(PANEL_PAINTS.halfPlus.face, '+1', 156, 20, 62);
  // The true minus is as wide as the plus, and the hyphen is a dot from afar.
  write(PANEL_PAINTS.halfRed.face, '−1', 156, 20, 62);
  for (const [index, region] of NUMBER_REGIONS.entries()) write(region, `+${index + 1}`, 200, 28, 46);
  paintTarget(context);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function paintPanel(context: CanvasRenderingContext2D, { flat, face }: PanelPaint, colors: PanelColors): void {
  for (const [index, color] of colors.flat.entries()) {
    context.fillStyle = color;
    context.fillRect(flat.x + (index * flat.width) / 3, flat.y, flat.width / 3, flat.height);
  }
  const { x, y, width, height } = face;
  const shine = context.createLinearGradient(0, y, 0, y + height);
  shine.addColorStop(0, colors.shine[0]);
  shine.addColorStop(0.22, colors.shine[1]);
  shine.addColorStop(1, colors.shine[2]);
  context.fillStyle = shine;
  context.fillRect(x, y, width, height);
  // A slanted reflection, as on painted metal.
  context.fillStyle = 'rgb(255 255 255 / 0.1)';
  context.beginPath();
  context.moveTo(x + width * 0.02, y + height);
  context.lineTo(x + width * 0.2, y);
  context.lineTo(x + width * 0.34, y);
  context.lineTo(x + width * 0.16, y + height);
  context.fill();
  context.strokeStyle = colors.frame;
  context.lineWidth = 7;
  context.strokeRect(x + 9, y + 9, width - 18, height - 18);
}

/** Red and white rings: the one thing on the bridge that says "shoot here". */
function paintTarget(context: CanvasRenderingContext2D): void {
  const { x, y, width, height } = TARGET_REGION;
  const rings = [[1, '#3a1470'], [0.9, '#ffffff'], [0.7, '#f02a2a'], [0.46, '#ffffff'], [0.24, '#f02a2a']] as const;
  for (const [share, color] of rings) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x + width / 2, y + height / 2, (width / 2) * share, 0, Math.PI * 2);
    context.fill();
  }
}
