/** Heart-rate ring of the new training view (Plan 5): five sections, one per heart-rate zone (50 % → 100 % of the
 *  maximum, or of the reserve with a resting heart rate), each in its zone colour – faint as the track, bright up to the current heart rate. Only draws. */
import { hrFraction, HR_ZONES } from '../training/heartRate';
import type { CanvasView } from './canvas';
import { COLORS, HR_ZONE_COLORS } from './viewStyle';

export function drawHeartRing(o: CanvasView, bpm: number | null, max: number | null, rest?: number | null) {
  const { ctx, w, h } = o;
  if (!ctx || !w) return;
  ctx.clearRect(0, 0, w, h);
  const r = Math.max(10, Math.min(w, h) / 2 - 6), cx = w / 2, cy = h / 2, lw = Math.max(8, r * 0.14);
  const a0 = -Math.PI / 2;
  ctx.lineCap = 'butt';
  ctx.lineWidth = lw;
  if (!max) {
    // no maximum known: a plain ring, no zones
    ctx.strokeStyle = COLORS.dim;
    ctx.beginPath(); ctx.arc(cx, cy, r - lw / 2, 0, Math.PI * 2); ctx.stroke();
    return;
  }
  // ring from 50 % (zone 1 starts) to 100 % of the maximum
  const lo = HR_ZONES[0][1];
  const ang = (f: number) => a0 + ((f - lo) / (1 - lo)) * Math.PI * 2;
  const now = bpm ? Math.min(1, Math.max(lo, hrFraction(bpm, max, rest))) : lo;
  const gap = 0.025; // small gap between the zones
  HR_ZONES.forEach(([, from, to], i) => {
    ctx.strokeStyle = HR_ZONE_COLORS[i];
    ctx.globalAlpha = 0.22;
    ctx.beginPath(); ctx.arc(cx, cy, r - lw / 2, ang(from) + gap, ang(to) - gap); ctx.stroke();
    if (now > from) {
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(cx, cy, r - lw / 2, ang(from) + gap, Math.max(ang(from) + gap, ang(Math.min(now, to)) - (now >= to ? gap : 0))); ctx.stroke();
    }
  });
  ctx.globalAlpha = 1;
}
