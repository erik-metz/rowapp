/** Arc gauge of the new training view (Plan 5): green target range, needle for the actual value.
 *  Only draws; the number and label below it are DOM text. */
import { clamp } from '../format';
import type { CanvasView } from './canvas';
import { COLORS, toneColor, type Tone } from './viewStyle';
import type { Band } from './viewModel';

/** 270° arc, open at the bottom (canvas angles, clockwise from +x). */
export const GAUGE_START = 0.75 * Math.PI;
export const GAUGE_SWEEP = 1.5 * Math.PI;

/** Angle of a value on the arc (clamped to the range). */
export const gaugeAngle = (v: number, range: Band) =>
  GAUGE_START + clamp((v - range[0]) / Math.max(1e-9, range[1] - range[0]), 0, 1) * GAUGE_SWEEP;

/** Centre and radius of the arc inside a canvas (also used to place the DOM number). */
export function gaugeGeometry(w: number, h: number) {
  const r = Math.max(10, Math.min(w / 2 - 8, h / (1 + Math.SQRT1_2) - 8));
  return { cx: w / 2, cy: 8 + r, r };
}

export interface GaugeInput {
  range: Band;
  /** green target range, null = no target */
  band: Band | null;
  target: number | null;
  /** displayed (eased) value */
  value: number;
  tone: Tone;
}

export function drawGauge(o: CanvasView, g: GaugeInput, scale = 1) {
  const { ctx, w, h } = o;
  if (!ctx || !w) return;
  ctx.clearRect(0, 0, w, h);
  const { cx, cy, r } = gaugeGeometry(w, h);
  const lw = Math.max(10, r * 0.16);
  ctx.lineCap = 'butt';
  // track
  ctx.strokeStyle = COLORS.dim; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.arc(cx, cy, r - lw / 2, GAUGE_START, GAUGE_START + GAUGE_SWEEP); ctx.stroke();
  // target range
  if (g.band) {
    const a = gaugeAngle(g.band[0], g.range), b = gaugeAngle(Math.min(g.band[1], g.range[1]), g.range);
    ctx.strokeStyle = COLORS.ok; ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.arc(cx, cy, r - lw / 2, a, b); ctx.stroke(); ctx.globalAlpha = 1;
  }
  // target tick
  if (g.target != null) {
    const a = gaugeAngle(g.target, g.range);
    ctx.strokeStyle = COLORS.fg; ctx.lineWidth = Math.max(3, 3 * scale);
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (r - lw - 4), cy + Math.sin(a) * (r - lw - 4)); ctx.lineTo(cx + Math.cos(a) * (r + 2), cy + Math.sin(a) * (r + 2)); ctx.stroke();
  }
  // needle (actual)
  const a = gaugeAngle(g.value, g.range), col = toneColor(g.tone);
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(5, r * 0.06);
  ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 0.42, cy + Math.sin(a) * r * 0.42); ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2)); ctx.stroke();
}
