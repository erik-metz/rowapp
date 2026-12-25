/** Heart-rate ring of the new training view (Plan 5): five sections, one per heart-rate zone (50 % → 100 % of the
 *  maximum, or of the reserve with a resting heart rate), each in its zone colour – faint as the track, bright up to
 *  the current heart rate, which a white mark shows. Below zone 1 a light grey section starts near the resting heart
 *  rate, so the ring already moves while the heart rate climbs from 60 to 120 in the warm-up. Only draws. */
import { hrFraction, HR_ZONES } from '../training/heartRate';

/** Where the ring starts, as a fraction (`hrFraction`): with a resting heart rate 10 % of the reserve (rest 55,
 *  max 183 → 68 bpm), without one 40 % of the maximum (≈ 73 bpm). */
export function ringStart(max: number, rest?: number | null): number {
  return rest && rest > 0 && rest < max ? 0.1 : 0.4;
}
import type { CanvasView } from './canvas';
import { COLORS, HR_BELOW_COLOR, HR_ZONE_COLORS } from './viewStyle';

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
  // ring from near the resting heart rate (grey, below zone 1) through the five zones to 100 % of the maximum
  const lo = ringStart(max, rest);
  const ang = (f: number) => a0 + ((f - lo) / (1 - lo)) * Math.PI * 2;
  const now = bpm ? Math.min(1, Math.max(lo, hrFraction(bpm, max, rest))) : lo;
  const gap = 0.025; // small gap between the sections
  const sections: [number, number, string][] = [[lo, HR_ZONES[0][1], HR_BELOW_COLOR], ...HR_ZONES.map(([, from, to], i): [number, number, string] => [from, to, HR_ZONE_COLORS[i]])];
  sections.forEach(([from, to, color]) => {
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.22;
    ctx.beginPath(); ctx.arc(cx, cy, r - lw / 2, ang(from) + gap, ang(to) - gap); ctx.stroke();
    if (now > from) {
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(cx, cy, r - lw / 2, ang(from) + gap, Math.max(ang(from) + gap, ang(Math.min(now, to)) - (now >= to ? gap : 0))); ctx.stroke();
    }
  });
  ctx.globalAlpha = 1;
  if (!bpm) return;
  // where the heart rate is: a white mark across the ring, with a dark edge so it stands out on every colour
  const a = ang(now), mark = (color: string, width: number) => {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (r - lw * 1.35), cy + Math.sin(a) * (r - lw * 1.35)); ctx.lineTo(cx + Math.cos(a) * (r + 3), cy + Math.sin(a) * (r + 3)); ctx.stroke();
  };
  ctx.lineCap = 'round';
  mark('#0b1420', Math.max(9, r * 0.12)); mark(COLORS.fg, Math.max(5, r * 0.065));
}
