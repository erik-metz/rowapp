/** Pacer of the new training view (Plan 5): the rowing figure at the target rate, the working body part lights up
 *  only in the figure, a bar with a dot shows drive (white) and recovery (blue). The word is DOM text.
 *  Reuses the figure of the classic pacer (pacer.ts). Only draws. */
import type { CanvasView } from './canvas';
import { activePart, blendPose, drawRower, ease, rangeStrokePose, type Pose } from './pacer';
import { COLORS } from './viewStyle';

/** Drive : recovery ≈ 1 : 2, as in `strokePose`. */
export const DRIVE_PART = 1 / 3;
/** Duration of the change between two ranges of motion (ms). */
export const RANGE_BLEND_MS = 450;

/** Word of the pacer for a beat phase: null = not rowing (paused / waiting). */
export const pacerWord = (p: number | null): 'drive' | 'recover' | null => (p == null ? null : p < DRIVE_PART ? 'drive' : 'recover');

/** Range of motion shown by the figure. A new range (next stage of a drill) waits for the next catch and then
 *  blends in, so the figure never jumps in the middle of a stroke. */
export interface RangeMotion { from: number; to: number; at: number; lastP: number | null }
export const createRangeMotion = (range = 1): RangeMotion => ({ from: range, to: range, at: -Infinity, lastP: null });

/** Update with the wanted range at beat phase `p` and time `t` (ms); returns the blend [from, to, k]. */
export function stepRangeMotion(m: RangeMotion, want: number, p: number | null, t: number): [number, number, number] {
  const k = ease((t - m.at) / RANGE_BLEND_MS);
  if (want !== m.to) {
    const atCatch = p == null || (m.lastP != null && p < m.lastP - 0.5);
    if (atCatch) { m.from = k < 1 ? m.from : m.to; m.to = want; m.at = t; }
  }
  m.lastP = p;
  return [m.from, m.to, ease((t - m.at) / RANGE_BLEND_MS)];
}

export function drawPacerFigure(o: CanvasView, p: number | null, range: number | [number, number, number] = 1) {
  const { ctx, w, h } = o;
  if (!ctx || !w) return;
  ctx.clearRect(0, 0, w, h);
  const [from, to, k] = typeof range === 'number' ? [range, range, 1] : range;
  const rest: Pose = { drive: false, u: 0, L: 0, B: 0, A: 0 };
  const at = (r: number) => (p == null ? rest : rangeStrokePose(p, r, DRIVE_PART));
  const pose = k >= 1 || from === to ? at(to) : blendPose(at(from), at(to), k);
  const part = p != null && pose.drive ? activePart(pose.u, to) : null;
  const barH = Math.max(12, h * 0.08), figH = h - barH * 3;
  const s = Math.min(figH / 1.15, w / 2.55);
  const x0 = (w - 2.3 * s) / 2 + 0.15 * s;
  drawRower(ctx, x0, figH - 0.15 * s, s, pose, part, { active: COLORS.fg, body: '#62778f' });
  // bar: drive | recovery, the dot runs along
  const by = h - barH * 1.5, bx = 10, bw = w - 20;
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = COLORS.fg; ctx.fillRect(bx, by - barH / 2, bw * DRIVE_PART, barH);
  ctx.fillStyle = COLORS.recovery; ctx.fillRect(bx + bw * DRIVE_PART, by - barH / 2, bw * (1 - DRIVE_PART), barH);
  ctx.globalAlpha = 1;
  if (p != null) {
    ctx.fillStyle = pose.drive ? COLORS.fg : COLORS.recovery;
    ctx.beginPath(); ctx.arc(bx + bw * p, by, barH * 1.1, 0, Math.PI * 2); ctx.fill();
  }
}
