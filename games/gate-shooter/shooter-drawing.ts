import type { ShooterWorldView } from './shooter-world-view';

/**
 * Everything on the road is drawn in road units. Only text is not: a font of 1 pixel loses its shape before it is
 * scaled up, so text is set in this many pixels per unit and scaled down.
 */
const TEXT_PIXELS_PER_UNIT = 100;

type ColorStop = [position: number, color: string];

/** A drawing made once, placed later by the point it was drawn around. The box is in the units it was drawn in. */
export type Sprite = { picture: HTMLCanvasElement; box: SpriteBox };
type SpriteBox = { left: number; top: number; width: number; height: number };

export function scaleToRoadUnits(context: CanvasRenderingContext2D, worldView: ShooterWorldView): void {
  context.translate(worldView.offsetXPixels, worldView.offsetYPixels);
  context.scale(worldView.pixelsPerUnit, worldView.pixelsPerUnit);
}

export function addColorStops(gradient: CanvasGradient, colorStops: ColorStop[]): CanvasGradient {
  for (const [position, color] of colorStops) gradient.addColorStop(position, color);
  return gradient;
}

export function createLayer(
  widthPixels: number,
  heightPixels: number,
  drawLayer: (context: CanvasRenderingContext2D) => void,
): HTMLCanvasElement {
  const layer = document.createElement('canvas');
  layer.width = Math.ceil(widthPixels);
  layer.height = Math.ceil(heightPixels);
  const context = layer.getContext('2d');
  if (context === null) throw new Error('This browser has no more 2D canvases');
  drawLayer(context);
  return layer;
}

export function createSprite(
  box: SpriteBox,
  pixelsPerUnit: number,
  drawSpritePicture: (context: CanvasRenderingContext2D) => void,
): Sprite {
  const picture = createLayer(box.width * pixelsPerUnit, box.height * pixelsPerUnit, (context) => {
    context.scale(pixelsPerUnit, pixelsPerUnit);
    context.translate(-box.left, -box.top);
    drawSpritePicture(context);
  });
  return { picture, box };
}

export function drawSprite(
  context: CanvasRenderingContext2D,
  { picture, box }: Sprite,
  x: number,
  y: number,
  scale: number,
): void {
  context.drawImage(picture, x + box.left * scale, y + box.top * scale, box.width * scale, box.height * scale);
}

/** Starts a new path. */
export function traceRoundedRectangle(
  context: CanvasRenderingContext2D,
  left: number,
  top: number,
  width: number,
  height: number,
  cornerRadius: number,
): void {
  const right = left + width;
  const bottom = top + height;
  context.beginPath();
  context.moveTo(left + cornerRadius, top);
  context.lineTo(right - cornerRadius, top);
  context.quadraticCurveTo(right, top, right, top + cornerRadius);
  context.lineTo(right, bottom - cornerRadius);
  context.quadraticCurveTo(right, bottom, right - cornerRadius, bottom);
  context.lineTo(left + cornerRadius, bottom);
  context.quadraticCurveTo(left, bottom, left, bottom - cornerRadius);
  context.lineTo(left, top + cornerRadius);
  context.quadraticCurveTo(left, top, left + cornerRadius, top);
  context.closePath();
}

/** Starts a new path. */
export function tracePolygon(context: CanvasRenderingContext2D, corners: readonly (readonly [number, number])[]): void {
  context.beginPath();
  for (const [x, y] of corners) context.lineTo(x, y);
  context.closePath();
}

export function fillEllipse(
  context: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  fillStyle: string | CanvasGradient,
): void {
  context.beginPath();
  context.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
  context.fillStyle = fillStyle;
  context.fill();
}

/** A light spot that fades to nothing at its rim. The color is three numbers, as in "255 120 40". */
export function fillGlow(
  context: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  rgbColor: string,
  opacity: number,
): void {
  context.save();
  context.translate(centerX, centerY);
  context.scale(radiusX, radiusY);
  const glowGradient = addColorStops(context.createRadialGradient(0, 0, 0, 0, 0, 1), [
    [0, `rgb(${rgbColor} / ${opacity})`],
    [0.45, `rgb(${rgbColor} / ${opacity * 0.5})`],
    [1, `rgb(${rgbColor} / 0)`],
  ]);
  fillEllipse(context, 0, 0, 1, 1, glowGradient);
  context.restore();
}

/** Numbers and signs only, centered on the point. */
export function drawOutlinedNumber(
  context: CanvasRenderingContext2D,
  numberText: string,
  centerX: number,
  centerY: number,
  fontSize: number,
  fillColor: string,
  outlineColor: string,
): void {
  context.save();
  context.translate(centerX, centerY);
  const textScale = fontSize / TEXT_PIXELS_PER_UNIT;
  context.scale(textScale, textScale);
  // On this right-to-left page "+10" is otherwise shown as "10+".
  context.direction = 'ltr';
  context.font = `700 ${TEXT_PIXELS_PER_UNIT}px "Segoe UI", Roboto, Arial, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineJoin = 'round';
  context.lineWidth = 17;
  context.strokeStyle = outlineColor;
  context.strokeText(numberText, 0, 0);
  context.fillStyle = fillColor;
  context.fillText(numberText, 0, 0);
  context.restore();
}

/** The largest font up to maxFontSize in which the text stays inside the width. A bold digit is about 0.6 of it wide. */
export function fontSizeToFit(numberText: string, maxWidth: number, maxFontSize: number): number {
  return Math.min(maxFontSize, maxWidth / (numberText.length * 0.62));
}
