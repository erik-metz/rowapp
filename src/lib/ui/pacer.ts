/** Rowing figure: stroke poses and drawing, shared by the pacer figure and the race view. Only draws. */
import { clamp, css } from '../format';

export interface Pose { drive: boolean; u: number; L: number; B: number; A: number }
type Pt = { x: number; y: number };
type Part = 'legs' | 'back' | 'arms' | null;

export const ease = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/** Body position in the cycle: legs → back → arms in the drive, reversed on the recovery. `D` = share of the drive. */
export function strokePose(p: number, D = 1 / 3 /* drive : recovery ≈ 1 : 2 */): Pose {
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
/** Pose for a range of motion, timed so the body parts that move use the whole drive and recovery. With the full
 *  stroke's timing the arms only start at 60 % of the drive, so in "arms only" the figure stood still for half a
 *  second after the catch while the voice already said "drive". From the quarter slide on the legs start at the
 *  catch anyway, so `rangePose` is enough there. */
export function rangeStrokePose(p: number, range = 1, D = 1 / 3): Pose {
  if (range >= 0.6) return rangePose(strokePose(p, D), range);
  const drive = p < D, u = drive ? p / D : (p - D) / (1 - D);
  if (range < 0.5) return { drive, u, L: 1, B: 1, A: drive ? ease(u / 0.9) : 1 - ease(u / 0.5) };
  return drive
    ? { drive, u, L: 1, B: ease(u / 0.55), A: ease((u - 0.45) / 0.55) }
    : { drive, u, L: 1, A: 1 - ease(u / 0.3), B: 1 - ease((u - 0.15) / 0.45) };
}
/** Blend two poses (k = 0 → a, 1 → b), for a smooth change between ranges of motion. */
export function blendPose(a: Pose, b: Pose, k: number): Pose {
  const f = clamp(k, 0, 1), mix = (x: number, y: number) => x + (y - x) * f;
  return { ...b, L: mix(a.L, b.L), B: mix(a.B, b.B), A: mix(a.A, b.A) };
}
/** Body part working in the drive for a range of motion (matches the timing of `rangeStrokePose`). */
export function activePart(u: number, range = 1): Part {
  if (range < 0.5) return 'arms';
  if (range < 0.6) return u < 0.45 ? 'back' : 'arms';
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
