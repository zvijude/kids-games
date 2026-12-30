import {
  addColorStops,
  drawOutlinedNumber,
  fillGlow,
  fontSizeToFit,
  tracePolygon,
  traceRoundedRectangle,
} from './shooter-drawing';
import { RAIL_WIDTH } from './shooter-scenery';
import type { GateRowView } from './shooter-simulation';
import { gateEffectText, ROAD_WIDTH, SQUAD_LINE_Y, type GateEffect, type GateSideName } from './stage-plan';

const PANEL_HEIGHT = 1.6;
/** From the ground, where the row really is, up to the lower edge of the panel. */
const PANEL_LIFT = 0.12;
/** From the ground to the top of the posts. */
export const GATE_ROW_HEIGHT = PANEL_LIFT + PANEL_HEIGHT + 0.22;
/** A row that has just appeared at y = 0 fades in over this distance, since the haze does not hide it. */
const APPEARING_ROW_FADE_DISTANCE = 0.6;
const POST_WIDTH = 0.24;
/** From the post inside the rail to the post in the middle of the road. */
const PANEL_WIDTH = ROAD_WIDTH / 2 - RAIL_WIDTH - POST_WIDTH / 2;
const PANEL_LEFT: Record<GateSideName, number> = { left: ROAD_WIDTH / 2 - PANEL_WIDTH, right: ROAD_WIDTH / 2 };
const LARGEST_NUMBER_FONT_SIZE = 1.3;
/** A row that was passed is of no more use, and clears the view of the squad within this distance. */
const PASSED_ROW_FADE_DISTANCE = 0.9;

type GateColors = {
  light: string;
  middle: string;
  dark: string;
  frame: string;
  numberOutline: string;
  glowRgb: string;
};

const GAIN_COLORS: GateColors = {
  light: 'rgb(110 200 255 / 92%)',
  middle: 'rgb(42 128 255 / 86%)',
  dark: 'rgb(20 78 214 / 90%)',
  frame: '#d5f0ff',
  numberOutline: '#0b2c86',
  glowRgb: '70 160 255',
};
const LOSS_COLORS: GateColors = {
  light: 'rgb(255 140 120 / 92%)',
  middle: 'rgb(238 50 62 / 86%)',
  dark: 'rgb(176 18 48 / 90%)',
  frame: '#ffdcd2',
  numberOutline: '#6d0a20',
  glowRgb: '255 80 70',
};
const NEUTRAL_COLORS: GateColors = {
  light: 'rgb(214 218 234 / 92%)',
  middle: 'rgb(146 152 178 / 88%)',
  dark: 'rgb(98 104 134 / 90%)',
  frame: '#f4f5ff',
  numberOutline: '#343a5a',
  glowRgb: '200 205 230',
};

function gateColors(gateEffect: GateEffect): GateColors {
  if (gateEffect.operation === 'multiply') return GAIN_COLORS;
  if (gateEffect.operation === 'divide') return LOSS_COLORS;
  if (gateEffect.amount === 0) return NEUTRAL_COLORS;
  return gateEffect.amount > 0 ? GAIN_COLORS : LOSS_COLORS;
}

/** 1 at the moment a gate is raised by a bullet, falling to 0. */
export type GateBumpStrengths = Record<GateSideName, number>;

export function drawGateRow(
  context: CanvasRenderingContext2D,
  gateRow: GateRowView,
  bumpStrengths: GateBumpStrengths,
): void {
  const rowOpacity = gateRowOpacity(gateRow);
  if (rowOpacity === 0) return;
  context.save();
  context.translate(0, gateRow.y);
  for (const side of ['left', 'right'] as const) {
    const wasRefused = gateRow.takenSide !== null && gateRow.takenSide !== side;
    context.globalAlpha = wasRefused ? rowOpacity * 0.35 : rowOpacity;
    drawGatePanel(context, gateColors(gateRow[side]), PANEL_LEFT[side], bumpStrengths[side]);
  }
  context.globalAlpha = rowOpacity;
  for (const postX of [PANEL_LEFT.left, PANEL_LEFT.right, PANEL_LEFT.right + PANEL_WIDTH]) drawGatePost(context, postX);
  context.restore();
}

/**
 * Apart from the panels, because the numbers are drawn over everything that stands on the road: the choice between
 * the two is the game, and a wave that walks in front of a gate must not hide it.
 */
export function drawGateRowNumbers(
  context: CanvasRenderingContext2D,
  gateRow: GateRowView,
  bumpStrengths: GateBumpStrengths,
): void {
  // A passed number would only lie on the squad.
  if (gateRow.takenSide !== null) return;
  context.save();
  context.globalAlpha = gateRowOpacity(gateRow);
  for (const side of ['left', 'right'] as const) {
    const numberText = gateEffectText(gateRow[side]);
    drawOutlinedNumber(
      context,
      numberText,
      PANEL_LEFT[side] + PANEL_WIDTH / 2,
      gateRow.y - PANEL_LIFT - PANEL_HEIGHT / 2,
      fontSizeToFit(numberText, PANEL_WIDTH - 0.5, LARGEST_NUMBER_FONT_SIZE) * (1 + 0.16 * bumpStrengths[side]),
      '#ffffff',
      gateColors(gateRow[side]).numberOutline,
    );
  }
  context.restore();
}

function gateRowOpacity({ takenSide, y }: GateRowView): number {
  if (takenSide === null) return Math.min(1, Math.max(0, y / APPEARING_ROW_FADE_DISTANCE));
  return Math.min(1, Math.max(0, 1 - (y - SQUAD_LINE_Y) / PASSED_ROW_FADE_DISTANCE));
}

function drawGatePanel(
  context: CanvasRenderingContext2D,
  colors: GateColors,
  left: number,
  bumpStrength: number,
): void {
  const width = PANEL_WIDTH;
  const centerX = left + width / 2;
  const top = -PANEL_LIFT - PANEL_HEIGHT;
  fillGlow(context, centerX, 0.02, width * 0.56, 0.42, colors.glowRgb, 0.75);

  const panelGradient = addColorStops(context.createLinearGradient(0, top, 0, -PANEL_LIFT), [
    [0, colors.light],
    [0.45, colors.middle],
    [1, colors.dark],
  ]);
  traceRoundedRectangle(context, left + 0.06, top, width - 0.12, PANEL_HEIGHT, 0.14);
  context.fillStyle = panelGradient;
  context.fill();
  for (const [stripeLeft, stripeWidth] of [
    [0.12, 0.34],
    [0.2, 0.09],
  ] as const) {
    const stripeX = left + width * stripeLeft + (stripeWidth < 0.1 ? 0.42 : 0);
    tracePolygon(context, [
      [stripeX + 0.5, top + 0.08],
      [stripeX + 0.5 + stripeWidth, top + 0.08],
      [stripeX + stripeWidth, -PANEL_LIFT - 0.08],
      [stripeX, -PANEL_LIFT - 0.08],
    ]);
    context.fillStyle = 'rgb(255 255 255 / 16%)';
    context.fill();
  }
  if (bumpStrength > 0) {
    traceRoundedRectangle(context, left + 0.06, top, width - 0.12, PANEL_HEIGHT, 0.14);
    context.fillStyle = `rgb(255 255 255 / ${0.4 * bumpStrength})`;
    context.fill();
  }
  traceRoundedRectangle(context, left + 0.1, top + 0.04, width - 0.2, PANEL_HEIGHT - 0.08, 0.12);
  context.lineWidth = 0.08;
  context.strokeStyle = colors.frame;
  context.stroke();
}

function drawGatePost(context: CanvasRenderingContext2D, centerX: number): void {
  const left = centerX - POST_WIDTH / 2;
  const top = -PANEL_LIFT - PANEL_HEIGHT - 0.14;
  fillGlow(context, centerX, 0.06, 0.34, 0.14, '16 14 40', 0.8);
  traceRoundedRectangle(context, left, top, POST_WIDTH, -top + 0.06, 0.07);
  context.fillStyle = addColorStops(context.createLinearGradient(left, 0, left + POST_WIDTH, 0), [
    [0, '#7d86ad'],
    [0.35, '#ffffff'],
    [1, '#59618a'],
  ]);
  context.fill();
  context.lineWidth = 0.04;
  context.strokeStyle = '#2b3052';
  context.stroke();
  traceRoundedRectangle(context, left - 0.05, top - 0.08, POST_WIDTH + 0.1, 0.2, 0.07);
  context.fillStyle = '#ffc04a';
  context.fill();
  context.stroke();
}
