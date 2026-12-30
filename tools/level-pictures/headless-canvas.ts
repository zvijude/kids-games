import sharp from 'sharp';
import { vi } from 'vitest';

type Point = { x: number; y: number };
type TransformMatrix = [number, number, number, number, number, number];
type PathCommand = { letter: 'M' | 'L' | 'Q' | 'Z'; points: Point[] };
type HeadlessGradient = {
  coordinates: number[];
  colorStops: { offset: number; color: string }[];
  addColorStop: (offset: number, color: string) => void;
};
type PaintStyle = string | HeadlessGradient;
type DrawingState = {
  transformMatrix: TransformMatrix;
  clipPathIds: string[];
  fillStyle: PaintStyle;
  strokeStyle: PaintStyle;
  lineWidth: number;
  lineCap: string;
  lineJoin: string;
  lineDash: number[];
  globalAlpha: number;
  font: string;
  textAlign: string;
  textBaseline: string;
};
export type HeadlessCanvas = {
  width: number;
  height: number;
  context: HeadlessCanvasContext;
  getContext: () => HeadlessCanvasContext;
};

const IDENTITY_MATRIX: TransformMatrix = [1, 0, 0, 1, 0, 0];
const ELLIPSE_SEGMENT_COUNT = 36;
const ROW_GAP_PIXELS = 8;

// Unique over all the canvases, because drawImage puts the elements of one canvas inside another.
let latestSvgId = 0;

function createSvgId(): string {
  latestSvgId += 1;
  return `id${latestSvgId}`;
}

function multiplyMatrices(outer: TransformMatrix, inner: TransformMatrix): TransformMatrix {
  return [
    outer[0] * inner[0] + outer[2] * inner[1],
    outer[1] * inner[0] + outer[3] * inner[1],
    outer[0] * inner[2] + outer[2] * inner[3],
    outer[1] * inner[2] + outer[3] * inner[3],
    outer[0] * inner[4] + outer[2] * inner[5] + outer[4],
    outer[1] * inner[4] + outer[3] * inner[5] + outer[5],
  ];
}

function invertMatrix([a, b, c, d, e, f]: TransformMatrix): TransformMatrix {
  const determinant = a * d - b * c;
  return [
    d / determinant,
    -b / determinant,
    -c / determinant,
    a / determinant,
    (c * f - d * e) / determinant,
    (b * e - a * f) / determinant,
  ];
}

function transformPoint(matrix: TransformMatrix, { x, y }: Point): Point {
  return { x: matrix[0] * x + matrix[2] * y + matrix[4], y: matrix[1] * x + matrix[3] * y + matrix[5] };
}

function svgTransform(matrix: TransformMatrix): string {
  return `matrix(${matrix.join(' ')})`;
}

class HeadlessPath {
  commands: PathCommand[] = [];

  // A canvas fixes the points of its own path by the transform of the moment they are added, while a Path2D is
  // transformed only when it is drawn: the context gives its current transform here, and a Path2D gives none.
  constructor(private readonly currentTransform: () => TransformMatrix = () => IDENTITY_MATRIX) {}

  private addCommand(letter: PathCommand['letter'], points: Point[]): void {
    this.commands.push({
      // A canvas lets a path begin with a line or an arc, and SVG does not.
      letter: this.commands.length === 0 && letter !== 'Z' ? 'M' : letter,
      points: points.map((point) => transformPoint(this.currentTransform(), point)),
    });
  }

  moveTo(x: number, y: number): void {
    this.addCommand('M', [{ x, y }]);
  }

  lineTo(x: number, y: number): void {
    this.addCommand('L', [{ x, y }]);
  }

  quadraticCurveTo(controlX: number, controlY: number, x: number, y: number): void {
    this.addCommand('Q', [{ x: controlX, y: controlY }, { x, y }]);
  }

  closePath(): void {
    this.addCommand('Z', []);
  }

  ellipse(
    centerX: number,
    centerY: number,
    radiusX: number,
    radiusY: number,
    rotationRadians: number,
    startRadians: number,
    endRadians: number,
  ): void {
    for (let segmentIndex = 0; segmentIndex <= ELLIPSE_SEGMENT_COUNT; segmentIndex += 1) {
      const angleRadians = startRadians + ((endRadians - startRadians) * segmentIndex) / ELLIPSE_SEGMENT_COUNT;
      const x = Math.cos(angleRadians) * radiusX;
      const y = Math.sin(angleRadians) * radiusY;
      this.lineTo(
        centerX + x * Math.cos(rotationRadians) - y * Math.sin(rotationRadians),
        centerY + x * Math.sin(rotationRadians) + y * Math.cos(rotationRadians),
      );
    }
  }

  arc(centerX: number, centerY: number, radius: number, startRadians: number, endRadians: number): void {
    this.ellipse(centerX, centerY, radius, radius, 0, startRadians, endRadians);
  }

  svgPathData(matrix: TransformMatrix): string {
    return this.commands
      .map(({ letter, points }) => {
        const coordinates = points.map((point) => {
          const { x, y } = transformPoint(matrix, point);
          return `${Number(x.toFixed(5))} ${Number(y.toFixed(5))}`;
        });
        return letter + coordinates.join(' ');
      })
      .join('');
  }
}

// Has only what the renderers of the game call. A call to anything else fails, and then it is added here.
class HeadlessCanvasContext implements DrawingState {
  svgElements: string[] = [];
  savedStates: DrawingState[] = [];
  transformMatrix = IDENTITY_MATRIX;
  clipPathIds: string[] = [];
  fillStyle: PaintStyle = '#000';
  strokeStyle: PaintStyle = '#000';
  lineWidth = 1;
  lineCap = 'butt';
  lineJoin = 'miter';
  lineDash: number[] = [];
  globalAlpha = 1;
  font = '';
  textAlign = '';
  textBaseline = '';
  private currentPath = this.createCurrentPath();

  constructor(readonly canvas: HeadlessCanvas) {}

  save(): void {
    this.savedStates.push({
      transformMatrix: this.transformMatrix,
      clipPathIds: this.clipPathIds,
      fillStyle: this.fillStyle,
      strokeStyle: this.strokeStyle,
      lineWidth: this.lineWidth,
      lineCap: this.lineCap,
      lineJoin: this.lineJoin,
      lineDash: this.lineDash,
      globalAlpha: this.globalAlpha,
      font: this.font,
      textAlign: this.textAlign,
      textBaseline: this.textBaseline,
    });
  }

  restore(): void {
    const savedState = this.savedStates.pop();
    // A real canvas ignores it, and the picture would hide the mistake.
    if (savedState === undefined) throw new Error('restore without save');
    Object.assign(this, savedState);
  }

  translate(x: number, y: number): void {
    this.transformMatrix = multiplyMatrices(this.transformMatrix, [1, 0, 0, 1, x, y]);
  }

  rotate(angleRadians: number): void {
    const cosine = Math.cos(angleRadians);
    const sine = Math.sin(angleRadians);
    this.transformMatrix = multiplyMatrices(this.transformMatrix, [cosine, sine, -sine, cosine, 0, 0]);
  }

  scale(x: number, y: number): void {
    this.transformMatrix = multiplyMatrices(this.transformMatrix, [x, 0, 0, y, 0, 0]);
  }

  setTransform(...matrix: TransformMatrix | [TransformMatrix]): void {
    this.transformMatrix = matrix.length === 1 ? matrix[0] : matrix;
  }

  getTransform(): TransformMatrix {
    return this.transformMatrix;
  }

  setLineDash(lineDash: number[]): void {
    this.lineDash = lineDash;
  }

  beginPath(): void {
    this.currentPath = this.createCurrentPath();
  }

  moveTo(x: number, y: number): void {
    this.currentPath.moveTo(x, y);
  }

  lineTo(x: number, y: number): void {
    this.currentPath.lineTo(x, y);
  }

  quadraticCurveTo(controlX: number, controlY: number, x: number, y: number): void {
    this.currentPath.quadraticCurveTo(controlX, controlY, x, y);
  }

  closePath(): void {
    this.currentPath.closePath();
  }

  ellipse(...ellipseArguments: Parameters<HeadlessPath['ellipse']>): void {
    this.currentPath.ellipse(...ellipseArguments);
  }

  arc(...arcArguments: Parameters<HeadlessPath['arc']>): void {
    this.currentPath.arc(...arcArguments);
  }

  fill(path?: HeadlessPath): void {
    const pathData = this.svgPathData(path);
    if (pathData !== '') this.addElement(`<path d="${pathData}" ${this.paintAttributes('fill', this.fillStyle)}/>`);
  }

  stroke(path?: HeadlessPath): void {
    const pathData = this.svgPathData(path);
    if (pathData !== '') this.addElement(`<path d="${pathData}" ${this.strokeAttributes()}/>`);
  }

  clip(path?: HeadlessPath): void {
    const clipPathId = createSvgId();
    this.svgElements.push(
      `<clipPath id="${clipPathId}"><path d="${this.svgPathData(path)}" ` +
        `transform="${svgTransform(this.transformMatrix)}"/></clipPath>`,
    );
    this.clipPathIds = [...this.clipPathIds, clipPathId];
  }

  fillRect(x: number, y: number, width: number, height: number): void {
    const paintAttributes = this.paintAttributes('fill', this.fillStyle);
    this.addElement(`<rect x="${x}" y="${y}" width="${width}" height="${height}" ${paintAttributes}/>`);
  }

  strokeRect(x: number, y: number, width: number, height: number): void {
    this.addElement(`<rect x="${x}" y="${y}" width="${width}" height="${height}" ${this.strokeAttributes()}/>`);
  }

  createLinearGradient(...coordinates: [number, number, number, number]): HeadlessGradient {
    return this.createGradient(coordinates);
  }

  createRadialGradient(...coordinates: [number, number, number, number, number, number]): HeadlessGradient {
    return this.createGradient(coordinates);
  }

  // The game only copies whole layers of the same size onto the corner of the canvas, so the place is not needed.
  drawImage(image: HeadlessCanvas): void {
    this.svgElements.push(...image.context.svgElements);
  }

  // Estimated from the size of the font: there is no font here to measure.
  measureText(text: string): Pick<
    TextMetrics,
    'width' | 'actualBoundingBoxLeft' | 'actualBoundingBoxRight' | 'actualBoundingBoxAscent' | 'actualBoundingBoxDescent'
  > {
    const fontSizePixels = this.fontSizePixels();
    const width = [...text].length * fontSizePixels * (this.isBoldFont() ? 0.55 : 1.37);
    return {
      width,
      actualBoundingBoxLeft: width / 2,
      actualBoundingBoxRight: width / 2,
      actualBoundingBoxAscent: fontSizePixels * 0.95,
      actualBoundingBoxDescent: fontSizePixels * 0.2,
    };
  }

  fillText(text: string, x: number, y: number): void {
    this.addText(text, x, y, this.paintAttributes('fill', this.fillStyle));
  }

  strokeText(text: string, x: number, y: number): void {
    this.addText(text, x, y, this.strokeAttributes());
  }

  private createCurrentPath(): HeadlessPath {
    return new HeadlessPath(() => this.transformMatrix);
  }

  // The points of the context's own path are already in pixels, so they are brought back to the units of the current
  // transform, which the element is drawn under.
  private svgPathData(path: HeadlessPath | undefined): string {
    if (path !== undefined) return path.svgPathData(IDENTITY_MATRIX);
    return this.currentPath.svgPathData(invertMatrix(this.transformMatrix));
  }

  private addElement(svgElement: string): void {
    const clipGroupsStart = this.clipPathIds.map((clipPathId) => `<g clip-path="url(#${clipPathId})">`).join('');
    const clipGroupsEnd = '</g>'.repeat(this.clipPathIds.length);
    this.svgElements.push(
      `${clipGroupsStart}<g transform="${svgTransform(this.transformMatrix)}" opacity="${this.globalAlpha}">` +
        `${svgElement}</g>${clipGroupsEnd}`,
    );
  }

  private addText(text: string, x: number, y: number, paintAttributes: string): void {
    const fontSizePixels = this.fontSizePixels();
    // Not the "middle" of SVG: that is at half the height of a small letter, and a canvas puts it higher.
    const baselineY = y + (this.textBaseline === 'middle' ? fontSizePixels * 0.35 : 0);
    this.addElement(
      `<text x="${x}" y="${baselineY}" text-anchor="middle" font-size="${fontSizePixels}" ` +
        `font-weight="${this.isBoldFont() ? 700 : 400}" font-family="Segoe UI Emoji, Segoe UI" ` +
        `${paintAttributes}>${text}</text>`,
    );
  }

  private fontSizePixels(): number {
    const fontSizeParts = /([\d.]+)px/.exec(this.font);
    if (fontSizeParts === null) throw new Error(`No size in pixels in the font "${this.font}"`);
    return Number(fontSizeParts[1]);
  }

  private isBoldFont(): boolean {
    return this.font.startsWith('700');
  }

  private strokeAttributes(): string {
    const dashAttribute = this.lineDash.length === 0 ? '' : `stroke-dasharray="${this.lineDash.join(' ')}"`;
    return (
      `fill="none" ${this.paintAttributes('stroke', this.strokeStyle)} stroke-width="${this.lineWidth}" ` +
      `stroke-linecap="${this.lineCap}" stroke-linejoin="${this.lineJoin}" ${dashAttribute}`
    );
  }

  private paintAttributes(attributeName: 'fill' | 'stroke', paintStyle: PaintStyle): string {
    if (typeof paintStyle === 'string') return `${attributeName}="${paintStyle}"`;
    return `${attributeName}="url(#${this.addGradientElement(paintStyle)})"`;
  }

  private createGradient(coordinates: number[]): HeadlessGradient {
    // A real canvas throws here too, and SVG would only leave the shape out.
    if (!coordinates.every(Number.isFinite)) throw new Error(`Gradient with the coordinates ${coordinates}`);
    const colorStops: HeadlessGradient['colorStops'] = [];
    return { coordinates, colorStops, addColorStop: (offset, color) => colorStops.push({ offset, color }) };
  }

  private addGradientElement({ coordinates, colorStops }: HeadlessGradient): string {
    const gradientId = createSvgId();
    const stopElements = colorStops
      .map(({ offset, color }) => `<stop offset="${offset}" stop-color="${color}"/>`)
      .join('');
    const sharedAttributes = `id="${gradientId}" gradientUnits="userSpaceOnUse"`;
    if (coordinates.length === 4) {
      const [startX, startY, endX, endY] = coordinates;
      this.svgElements.push(
        `<linearGradient ${sharedAttributes} x1="${startX}" y1="${startY}" x2="${endX}" y2="${endY}">` +
          `${stopElements}</linearGradient>`,
      );
    } else {
      const [startX, startY, startRadius, endX, endY, endRadius] = coordinates;
      this.svgElements.push(
        `<radialGradient ${sharedAttributes} fx="${startX}" fy="${startY}" fr="${startRadius}" ` +
          `cx="${endX}" cy="${endY}" r="${endRadius}">${stopElements}</radialGradient>`,
      );
    }
    return gradientId;
  }
}

export function createHeadlessCanvas(width: number, height: number): HeadlessCanvas {
  const canvas = { width, height } as HeadlessCanvas;
  canvas.context = new HeadlessCanvasContext(canvas);
  canvas.getContext = () => canvas.context;
  return canvas;
}

// The renderers create paths and layers through these two globals of the browser.
export function installHeadlessCanvasGlobals(): void {
  vi.stubGlobal('Path2D', HeadlessPath);
  vi.stubGlobal('document', { createElement: () => createHeadlessCanvas(0, 0) });
}

export async function canvasToPng({ width, height, context }: HeadlessCanvas, zoom: number): Promise<Buffer> {
  // In the game it would shift every frame that follows, and a single picture would not show it.
  if (context.savedStates.length > 0) throw new Error('save without restore');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width * zoom}" height="${height * zoom}" ` +
    `viewBox="0 0 ${width} ${height}">${context.svgElements.join('')}</svg>`;
  // Without "unlimited" the library refuses an SVG longer than 10 million characters.
  return sharp(Buffer.from(svg), { unlimited: true }).png().toBuffer();
}

export async function savePicturesInOneRow(pictures: Buffer[], filePath: string): Promise<void> {
  const { width, height } = await sharp(pictures[0]).metadata();
  const columnWidth = width + ROW_GAP_PIXELS;
  await sharp({ create: { width: columnWidth * pictures.length, height, channels: 3, background: '#000' } })
    .composite(pictures.map((picture, pictureIndex) => ({ input: picture, left: pictureIndex * columnWidth, top: 0 })))
    .png()
    .toFile(filePath);
}
