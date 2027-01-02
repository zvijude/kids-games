import type { WorldPoint } from './level-definitions';
import type { WorldView } from './world-view';

/**
 * Everything of a level is drawn in world meters. Only text is not: a font of 1 pixel loses its shape before it is
 * scaled up, so text is set in this many pixels per meter and scaled down.
 */
export const TEXT_PIXELS_PER_METER = 100;

type ColorStop = [position: number, color: string];

export function scaleToWorldMeters(context: CanvasRenderingContext2D, worldView: WorldView): void {
  context.translate(worldView.offsetXPixels, worldView.offsetYPixels);
  context.scale(worldView.pixelsPerMeter, worldView.pixelsPerMeter);
}

export function addColorStops(gradient: CanvasGradient, colorStops: ColorStop[]): CanvasGradient {
  for (const [position, color] of colorStops) gradient.addColorStop(position, color);
  return gradient;
}

export function addLineToPath(path: Path2D | CanvasRenderingContext2D, linePoints: WorldPoint[]): void {
  for (const [pointIndex, linePoint] of linePoints.entries()) {
    if (pointIndex === 0) path.moveTo(linePoint.x, linePoint.y);
    else path.lineTo(linePoint.x, linePoint.y);
  }
}

export function addCircleToPath(path: Path2D | CanvasRenderingContext2D, center: WorldPoint, radius: number): void {
  // Without the move, a line would connect the circle to the shape before it.
  path.moveTo(center.x + radius, center.y);
  path.arc(center.x, center.y, radius, 0, Math.PI * 2);
}

/** A gradient that was built around the origin for a circle of radius 1 fits a circle of any size. */
export function fillCircleWithUnitGradient(
  context: CanvasRenderingContext2D,
  center: WorldPoint,
  radius: number,
  unitGradient: CanvasGradient,
): void {
  context.save();
  context.translate(center.x, center.y);
  context.scale(radius, radius);
  context.beginPath();
  context.arc(0, 0, 1, 0, Math.PI * 2);
  context.fillStyle = unitGradient;
  context.fill();
  context.restore();
}

/** A drop around the center with its point above it. A gradient is built for radius 1, as for a circle. */
export function fillTeardrop(
  context: CanvasRenderingContext2D,
  center: WorldPoint,
  radius: number,
  fillStyle: string | CanvasGradient,
): void {
  context.save();
  context.translate(center.x, center.y);
  context.scale(radius, radius);
  context.beginPath();
  context.moveTo(0, -2.2);
  context.quadraticCurveTo(0.15, -1.1, Math.cos(Math.PI / 6), -0.5);
  context.arc(0, 0, 1, -Math.PI / 6, (7 * Math.PI) / 6);
  context.quadraticCurveTo(-0.15, -1.1, 0, -2.2);
  context.closePath();
  context.fillStyle = fillStyle;
  context.fill();
  context.restore();
}

/** Text centered on the point it is drawn at. The fonts are those of the page, from style.css. */
export function setTextStyle(context: CanvasRenderingContext2D, fontSizePixels: number): void {
  context.font = `700 ${fontSizePixels}px "Fredoka", "Segoe UI", Roboto, "Noto Sans Hebrew", "Heebo", "Arial Hebrew", Arial, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
}

export function drawEmojiAtOrigin(context: CanvasRenderingContext2D, emoji: string, fontSizeMeters: number): void {
  context.save();
  context.scale(1 / TEXT_PIXELS_PER_METER, 1 / TEXT_PIXELS_PER_METER);
  context.font = `${fontSizeMeters * TEXT_PIXELS_PER_METER}px "Apple Color Emoji", "Noto Color Emoji", "Segoe UI Emoji", sans-serif`;
  context.fillStyle = '#000000';
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  // Centered by the measured glyph: emoji fonts sit off the middle by a different amount on each phone, and the pet
  // would wobble around its body when it rolls.
  const emojiMetrics = context.measureText(emoji);
  context.fillText(
    emoji,
    (emojiMetrics.actualBoundingBoxLeft - emojiMetrics.actualBoundingBoxRight) / 2,
    (emojiMetrics.actualBoundingBoxAscent - emojiMetrics.actualBoundingBoxDescent) / 2,
  );
  context.restore();
}
