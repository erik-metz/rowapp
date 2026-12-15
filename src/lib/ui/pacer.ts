/** Pacer (2D canvas): rowing figure at the target rate, progress bar, target and own stroke rate.
 *  Only draws. Unchanged from prototype/app.js apart from the language. */
import { clamp, css } from '../format';
import type { Messages } from '../i18n/locales/en';
import type { CanvasView } from './canvas';

export interface Pose { drive: boolean; u: number; L: number; B: number; A: number }
type Pt = { x: number; y: number };
type Part = 'legs' | 'back' | 'arms' | null;
export interface PacerInput {
  started: boolean;
  paused: boolean;
  /** beat phase from the metronome or null */
  phase: { p: number } | null;
  targetSpm: number;
  mySpm: number;
  /** range of motion during a technique drill: arms only ≈ 0.35, arms + body 0.55, quarter 0.7, half 0.8, full 1 */
  range?: number;
}

export const ease = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/** Body position in the cycle: legs → back → arms in the drive, reversed on the recovery. */
export function strokePose(p: number): Pose {
  const D = 1 / 3; // drive : recovery ≈ 1 : 2
  if (p < D) {
    const u = p / D;
    return { drive: true, u, L: ease(u / 0.6), B: ease((u - 0.3) / 0.5), A: ease((u - 0.6) / 0.4) };
  }
  const u = (p - D) / (1 - D);
  return { drive: false, u, A: 1 - ease(u / 0.25), B: 1 - ease((u - 0.1) / 0.35), L: 1 - ease((u - 0.3) / 0.7) };
}
/** Limit a pose to a range of motion (Plan 7): below 0.5 only the arms move (legs straight, body slightly back),
 *  from 0.5 the body swings, above 0.6 the legs use a growing part of the slide (quarter 0.7, half 0.8, full 1). */
export function rangePose(pose: Pose, range: number): Pose {
  if (range >= 1) return pose;
  const legs = clamp((range - 0.6) / 0.4, 0, 1);
  return { ...pose, L: 1 - legs * (1 - pose.L), B: range >= 0.5 ? pose.B : 1 };
}
/** Body part working in the drive for a range of motion. */
export function activePart(u: number, range = 1): Part {
  if (range < 0.5) return 'arms';
  if (range < 0.6) return u < 0.5 ? 'back' : 'arms';
  return u < 0.45 ? 'legs' : u < 0.75 ? 'back' : 'arms';
}
/** `colors` lets the new training view (Plan 5) use its own palette; the classic pacer keeps the defaults. */
export function drawRower(ctx: CanvasRenderingContext2D, x0: number, y0: number, k: number, pose: Pose, active: Part, colors?: { active?: string; body?: string }) {
  // rowing machine: rail, footboard on the right, tank at the far right
  const foot = { x: x0 + 1.55 * k, y: y0 - 0.12 * k };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#5c6f86'; ctx.lineWidth = 0.05 * k;
  ctx.beginPath(); ctx.moveTo(x0 - 0.15 * k, y0 + 0.08 * k); ctx.lineTo(x0 + 1.75 * k, y0 + 0.08 * k); ctx.stroke();
  ctx.fillStyle = '#2c4a66'; ctx.beginPath(); ctx.arc(x0 + 1.95 * k, y0 - 0.15 * k, 0.28 * k, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7fd4ff55'; ctx.lineWidth = 0.03 * k; ctx.beginPath(); ctx.arc(x0 + 1.95 * k, y0 - 0.15 * k, 0.2 * k, 0, Math.PI * 2); ctx.stroke();
  // seat: L = 0 at the catch (close to the footboard), 1 at the finish (legs straight)
  const T = 0.5, S = 0.5, dMin = 0.42, dMax = 0.97;
  const hip = { x: foot.x - (dMin + pose.L * (dMax - dMin)) * k, y: y0 - 0.12 * k };
  ctx.fillStyle = '#8ea2b8'; ctx.fillRect(hip.x - 0.14 * k, y0 - 0.08 * k, 0.28 * k, 0.08 * k);
  // knee (circle intersection, upwards)
  const dx = foot.x - hip.x, dy = foot.y - hip.y, d = Math.min(Math.hypot(dx, dy), (T + S) * k * 0.999);
  const a = Math.atan2(dy, dx), alpha = Math.acos(clamp((T * T * k * k + d * d - S * S * k * k) / (2 * T * k * d), -1, 1));
  const knee = { x: hip.x + T * k * Math.cos(a - alpha), y: hip.y + T * k * Math.sin(a - alpha) };
  // upper body: leaning forward at the catch, slightly back at the finish
  const ang = ((30 - pose.B * 52) * Math.PI) / 180, tor = 0.62 * k;
  const sh = { x: hip.x + tor * Math.sin(ang), y: hip.y - tor * Math.cos(ang) };
  // hands: reaching towards the footboard, at the stomach at the finish
  const reach = 0.62 * k;
  const hand = { x: sh.x + reach * (1 - pose.A) + 0.18 * k * pose.A, y: sh.y + 0.2 * k + 0.08 * k * pose.A };
  const elbow = { x: (sh.x + hand.x) / 2 - 0.12 * k * pose.A, y: (sh.y + hand.y) / 2 + 0.16 * k * pose.A };
  // rope to the tank
  ctx.strokeStyle = '#7fd4ff88'; ctx.lineWidth = 0.02 * k;
  ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.lineTo(x0 + 1.72 * k, y0 - 0.2 * k); ctx.stroke();
  const body = colors?.body ?? '#dce6f0';
  const col = (part: Part) => (active === part ? colors?.active ?? css('--sprint') : body);
  const seg = (pts: Pt[], c: string, wd: number) => { ctx.strokeStyle = c; ctx.lineWidth = wd * k; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); pts.slice(1).forEach((q) => ctx.lineTo(q.x, q.y)); ctx.stroke(); };
  seg([hip, knee, foot], col('legs'), 0.1);
  seg([hip, sh], col('back'), 0.13);
  seg([sh, elbow, hand], col('arms'), 0.075);
  ctx.fillStyle = body; ctx.beginPath(); ctx.arc(sh.x + 0.05 * k * Math.sin(ang), sh.y - 0.17 * k, 0.12 * k, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8ea2b8'; ctx.fillRect(hand.x - 0.03 * k, hand.y - 0.09 * k, 0.06 * k, 0.18 * k); // handle
}
export function drawPacer(o: CanvasView, g: PacerInput, m: Messages) {
  if (!o.ctx) return;
  const t = m.pacer;
  const ctx = o.ctx, w = o.w, h = o.h;
  ctx.clearRect(0, 0, w, h);
  const ph = g.started && !g.paused ? g.phase : null;
  const tg = { spm: g.targetSpm };
  const range = g.range ?? 1;
  const pose: Pose = ph ? rangePose(strokePose(ph.p), range) : rangePose({ drive: false, u: 0, L: 0, B: 0, A: 0 }, range);
  // active body part matching the force curve (legs · back · arms)
  let active: Part = null;
  if (ph && pose.drive) active = activePart(pose.u, range);
  // figure on the left
  const k = Math.min(h / 1.35, w * 0.14);
  const figW = 2.75 * k;
  drawRower(ctx, 0.35 * k, h * 0.5 + 0.55 * k, k, pose, active);
  // middle: big cue + progress bar over the whole cycle
  const x1 = figW + 20, x2 = w - Math.max(170, w * 0.2);
  const bw = Math.max(80, x2 - x1);
  const big = Math.min(h * 0.38, bw / 5);
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  if (!ph) {
    ctx.fillStyle = '#8ea2b8'; ctx.font = `800 ${big * 0.7}px system-ui`;
    ctx.fillText(g.started ? t.paused : t.ready, x1, h * 0.35);
  } else {
    const word = pose.drive ? m.chart.regions[active === 'legs' ? 'legs' : active === 'back' ? 'back' : 'arms'] : t.forward;
    ctx.fillStyle = pose.drive ? css('--sprint') : '#8ea2b8';
    ctx.font = `900 ${big}px system-ui`;
    ctx.fillText(pose.drive && pose.u < 0.2 ? t.catch : word, x1, h * 0.35);
  }
  // bar: first third = drive, rest = recovery; the ball moves along
  const by = h * 0.75, bh = Math.max(14, h * 0.12);
  const D = 1 / 3;
  ctx.fillStyle = '#ffb02033'; ctx.fillRect(x1, by - bh / 2, bw * D, bh);
  ctx.fillStyle = '#22b8a622'; ctx.fillRect(x1 + bw * D, by - bh / 2, bw * (1 - D), bh);
  ctx.fillStyle = '#8ea2b8'; ctx.font = `600 ${Math.max(12, bh * 0.75)}px system-ui`; ctx.textBaseline = 'bottom';
  ctx.fillText(t.drive, x1 + 6, by - bh / 2 - 4);
  ctx.fillText(t.recovery, x1 + bw * D + 6, by - bh / 2 - 4);
  if (ph) {
    const bx = x1 + bw * ph.p;
    ctx.fillStyle = pose.drive ? css('--sprint') : css('--base');
    ctx.beginPath(); ctx.arc(bx, by, bh * 0.95, 0, Math.PI * 2); ctx.fill();
    // flash at the catch
    if (ph.p < 0.08) { ctx.globalAlpha = 1 - ph.p / 0.08; ctx.strokeStyle = css('--sprint'); ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6); ctx.globalAlpha = 1; }
  }
  // right: target rate and own stroke rate
  const xr = w - Math.max(160, w * 0.19);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const sz = Math.min(h * 0.34, 72);
  ctx.fillStyle = '#8ea2b8'; ctx.font = `600 ${sz * 0.32}px system-ui`;
  ctx.fillText(t.rate, xr, h * 0.2);
  ctx.fillStyle = '#eef3f8'; ctx.font = `800 ${sz}px system-ui`;
  ctx.fillText(String(tg.spm), xr, h * 0.2 + sz);
  const mine = Math.round(g.mySpm || 0), diff = mine - tg.spm;
  const ok = Math.abs(diff) <= 2;
  ctx.fillStyle = '#8ea2b8'; ctx.font = `600 ${sz * 0.32}px system-ui`;
  ctx.fillText(t.you, xr, h * 0.2 + sz * 1.45);
  ctx.fillStyle = !mine ? '#8ea2b8' : ok ? css('--ok') : css('--sprint');
  ctx.font = `800 ${sz * 0.8}px system-ui`;
  ctx.fillText(mine ? `${mine} ${ok ? '✓' : diff < 0 ? '↑' : '↓'}` : '–', xr, h * 0.2 + sz * 2.25);
}
