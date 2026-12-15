/** Heart-rate ring of the new training view (Plan 5): the ring fills up to the maximum heart rate, five ticks mark
 *  the zone limits. Neutral colors only (green/orange are reserved for target/actual). Only draws. */
import { HR_ZONES } from '../training/heartRate';
import type { CanvasView } from './canvas';
import { COLORS } from './viewStyle';

export function drawHeartRing(o: CanvasView, bpm: number | null, max: number | null) {
  const { ctx, w, h } = o;
  if (!ctx || !w) return;
  ctx.clearRect(0, 0, w, h);
  const r = Math.max(10, Math.min(w, h) / 2 - 6), cx = w / 2, cy = h / 2, lw = Math.max(8, r * 0.14);
  const a0 = -Math.PI / 2;
  ctx.lineCap = 'butt';
  ctx.strokeStyle = COLORS.dim; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.arc(cx, cy, r - lw / 2, 0, Math.PI * 2); ctx.stroke();
  if (!max) return;
  // ring from 50 % (zone 1 starts) to 100 % of the maximum
  const lo = HR_ZONES[0][1];
  const frac = bpm ? Math.min(1, Math.max(0, (bpm / max - lo) / (1 - lo))) : 0;
  ctx.strokeStyle = COLORS.fg;
  ctx.beginPath(); ctx.arc(cx, cy, r - lw / 2, a0, a0 + frac * Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#071019'; ctx.lineWidth = 3;
  for (const [, from] of HR_ZONES.slice(1)) {
    const a = a0 + ((from - lo) / (1 - lo)) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (r - lw), cy + Math.sin(a) * (r - lw)); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke();
  }
}
