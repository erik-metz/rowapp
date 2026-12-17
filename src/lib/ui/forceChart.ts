/** Force curve (2D canvas): last stroke, target curve, previous strokes, regions legs · back · arms.
 *  Only draws. Unchanged from prototype/app.js apart from the language. */
import { clamp } from '../format';
import { analyzeCurve, smooth, targetAt } from '../analysis/curve';
import { ISSUE_REGION } from '../coach/phrases';
import type { Messages } from '../i18n/locales/en';
import type { CanvasView } from './canvas';

export interface ForceView extends CanvasView { hoverX?: number | null }
export interface ForceOpts { ideal: boolean; zones: boolean; prev: boolean; targetPeak?: number | null }

/** Parts of the drive along the stroke (0 = catch, 1 = finish). */
export const REGIONS = [
  { key: 'legs', a: 0, b: 0.45, color: 'rgba(74,140,255,0.10)' },
  { key: 'back', a: 0.45, b: 0.75, color: 'rgba(34,184,166,0.10)' },
  { key: 'arms', a: 0.75, b: 1, color: 'rgba(154,123,255,0.10)' },
] as const;

export function drawCurveInto(o: ForceView, curves: number[][], opts: ForceOpts, m: Messages) {
  const t = m.chart;
  const { ctx, w, h } = o;
  if (!w || !ctx) return;
  ctx.clearRect(0, 0, w, h);
  const L = 46, R = 12, T = 22, B = 26, pw = w - L - R, ph = h - T - B;
  const cur = curves[curves.length - 1];
  const tp = opts.ideal && opts.targetPeak != null && opts.targetPeak > 0 ? opts.targetPeak : null;
  const maxF = Math.max(50, tp || 0, ...curves.flat()) * 1.15;
  const X = (x: number) => L + x * pw, Y = (f: number) => T + ph - (f / maxF) * ph;
  const an = cur ? analyzeCurve(cur) : null;
  const issueRegion = an && an.issues.length ? ISSUE_REGION[an.issues[0]] : null;

  if (opts.zones) {
    for (const r of REGIONS) {
      ctx.fillStyle = issueRegion === r.key ? 'rgba(255,93,93,0.18)' : r.color;
      ctx.fillRect(X(r.a), T, X(r.b) - X(r.a), ph);
      ctx.fillStyle = issueRegion === r.key ? '#ff8a8a' : 'rgba(255,255,255,0.55)';
      ctx.font = '600 12px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(t.regions[r.key] + (issueRegion === r.key ? ' ⚠' : ''), (X(r.a) + X(r.b)) / 2, T - 7);
    }
  }
  // axes
  ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1; ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '12px system-ui'; ctx.textAlign = 'right';
  const step = maxF > 600 ? 200 : maxF > 300 ? 100 : 50;
  for (let f = 0; f <= maxF; f += step) { ctx.beginPath(); ctx.moveTo(L, Y(f)); ctx.lineTo(w - R, Y(f)); ctx.stroke(); ctx.fillText(f + ' N', L - 6, Y(f) + 4); }
  ctx.textAlign = 'center';
  for (const x of [0, 0.25, 0.5, 0.75, 1]) ctx.fillText(Math.round(x * 100) + ' %', X(x), h - 8);

  if (!cur) {
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = '15px system-ui';
    ctx.fillText(t.noStroke, L + pw / 2, T + ph / 2);
    return;
  }
  const line = (arr: number[]) => {
    const s = smooth(arr);
    ctx.beginPath();
    s.forEach((f, i) => { const x = X(i / (s.length - 1)), y = Y(f); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
  };
  if (opts.prev) {
    curves.slice(0, -1).slice(-3).forEach((c, i, arr) => {
      ctx.strokeStyle = `rgba(255,255,255,${0.12 + 0.1 * (i / Math.max(1, arr.length - 1))})`; ctx.lineWidth = 2; line(c); ctx.stroke();
    });
  }
  // current stroke
  const peak = Math.max(...smooth(cur));
  line(cur); ctx.lineTo(X(1), Y(0)); ctx.lineTo(X(0), Y(0)); ctx.closePath();
  const gr = ctx.createLinearGradient(0, T, 0, T + ph);
  gr.addColorStop(0, 'rgba(255,176,32,0.55)'); gr.addColorStop(1, 'rgba(255,176,32,0.05)');
  ctx.fillStyle = gr; ctx.fill();
  ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 3; line(cur); ctx.stroke();
  // target curve
  if (opts.ideal) {
    ctx.setLineDash([7, 6]); ctx.strokeStyle = '#7fd4ff'; ctx.lineWidth = 2.5; ctx.beginPath();
    const ip = tp || peak;
    for (let i = 0; i <= 60; i++) { const x = i / 60, y = Y(ip * targetAt(x, cur.length)); if (i) ctx.lineTo(X(x), y); else ctx.moveTo(X(x), y); }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#7fd4ff'; ctx.textAlign = 'left'; ctx.font = '600 12px system-ui';
    ctx.fillText(t.target, X(0.6) + 6, Y(ip) - 6);
  }
  // mark the peak
  if (an) {
    const px = X(an.peakPos);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, Y(peak), 4, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'center'; ctx.font = '600 12px system-ui';
    ctx.fillText(t.peak(Math.round(peak), Math.round(an.peakPos * 100)), clamp(px, L + 70, w - R - 70), Y(peak) - 10);
  }
  // mouse/finger: show the value
  const hx = o.hoverX;
  if (hx != null && hx >= 0 && hx <= 1) {
    const s = smooth(cur), i = Math.round(hx * (s.length - 1)), x = X(i / (s.length - 1));
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, T + ph); ctx.stroke();
    const r = REGIONS.find((q) => hx >= q.a && hx <= q.b) || REGIONS[0];
    const txt = `${Math.round(s[i])} N · ${t.regions[r.key]}` + (opts.ideal ? t.hoverTarget(Math.round((tp || peak) * targetAt(i / (s.length - 1), cur.length))) : '');
    ctx.font = '600 13px system-ui'; const tw = ctx.measureText(txt).width + 16;
    const bx = clamp(x - tw / 2, L, w - R - tw);
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(bx, T + 4, tw, 24);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(txt, bx + 8, T + 21);
  }
}

/** Peak force of the target curve from target watts, stroke rate and estimated stroke length (like drawForce in the prototype). */
export const targetPeakFor = (watt: number, spm: number, strokeLen: number, idealMean: number) =>
  (watt * 60 / spm) / ((strokeLen || 1.2) * idealMean);
