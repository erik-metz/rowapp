/** Simplified force display of the new training view (Plan 5): green target area (the ideal stroke as the sensor
 *  sees it, `targetAt`), the last stroke as one line and
 *  three fields legs | back | arms below it. With the RowApp Sensor the line grows during the drive. Only draws. */
import { smooth, targetAt } from '../analysis/curve';
import type { CanvasView } from './canvas';
import { REGIONS as SPANS } from './forceChart';
import { COLORS, px, toneColor, type Tone } from './viewStyle';
import { REGIONS, type Region } from './viewModel';

export interface ForceLiveInput {
  curve: number[] | null;
  /** peak of the target curve in N (from target watts), null = scale to the stroke */
  targetPeak: number | null;
  fields: Record<Region, Tone>;
  /** live curve of a drive still going on: samples the whole drive will have (the last stroke's), so the curve
   *  grows from left to right instead of being stretched over the full width */
  expected?: number;
  labels: Record<Region, string>;
}

export function drawForceLive(o: CanvasView, f: ForceLiveInput, scale = 1) {
  const { ctx, w, h } = o;
  if (!ctx || !w) return;
  ctx.clearRect(0, 0, w, h);
  const fs = px('forceLabel', scale);
  const fieldH = fs * 2;
  const pad = 8, ph = h - fieldH - pad * 2, top = pad;
  const X = (x: number) => pad + x * (w - pad * 2);
  const s = f.curve ? smooth(f.curve) : null;
  const peak = s ? Math.max(...s) : 0;
  const tp = f.targetPeak && f.targetPeak > 0 ? f.targetPeak : peak || 1;
  const maxF = Math.max(tp, peak, 1) * 1.2;
  const n = f.curve?.length || undefined;
  const Y = (v: number) => top + ph - (v / maxF) * ph;
  // target area: ±15 % around the target curve
  ctx.fillStyle = COLORS.ok; ctx.globalAlpha = 0.22;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) { const x = i / 60; ctx.lineTo(X(x), Y(tp * targetAt(x, n) * 1.15)); }
  for (let i = 60; i >= 0; i--) { const x = i / 60; ctx.lineTo(X(x), Y(tp * targetAt(x, n) * 0.85)); }
  ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
  // base line
  ctx.fillStyle = COLORS.dim; ctx.fillRect(X(0), top + ph, X(1) - X(0), 2);
  // last stroke
  if (s) {
    ctx.strokeStyle = COLORS.fg; ctx.lineWidth = Math.max(4, 4 * scale); ctx.lineJoin = 'round';
    ctx.beginPath();
    const span = Math.max(2, s.length, f.expected ?? 0);
    s.forEach((v, i) => { const x = X(Math.min(1, i / (span - 1))), y = Y(v); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.stroke();
  }
  // legs | back | arms
  const fy = h - fieldH - pad;
  ctx.font = `700 ${fs}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const sp of SPANS) {
    const k = sp.key as Region;
    if (!REGIONS.includes(k)) continue;
    const tone = f.fields[k];
    const x0 = X(sp.a) + 3, x1 = X(sp.b) - 3;
    ctx.fillStyle = tone === 'neutral' ? COLORS.dim : toneColor(tone);
    ctx.globalAlpha = tone === 'neutral' ? 0.6 : 0.9;
    ctx.beginPath(); ctx.roundRect(x0, fy, x1 - x0, fieldH, 10); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = tone === 'neutral' ? COLORS.fg : '#071019';
    ctx.fillText(f.labels[k], (x0 + x1) / 2, fy + fieldH / 2, x1 - x0 - 8);
  }
}
