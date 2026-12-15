/** Pacer of the new training view (Plan 5): the rowing figure at the target rate, the working body part lights up
 *  only in the figure, a bar with a dot shows drive (white) and recovery (blue). The word is DOM text.
 *  Reuses the figure of the classic pacer (pacer.ts). Only draws. */
import type { CanvasView } from './canvas';
import { activePart, drawRower, rangePose, strokePose, type Pose } from './pacer';
import { COLORS } from './viewStyle';

/** Drive : recovery ≈ 1 : 2, as in `strokePose`. */
export const DRIVE_PART = 1 / 3;

/** Word of the pacer for a beat phase: null = not rowing (paused / waiting). */
export const pacerWord = (p: number | null): 'drive' | 'recover' | null => (p == null ? null : p < DRIVE_PART ? 'drive' : 'recover');

export function drawPacerFigure(o: CanvasView, p: number | null, range = 1) {
  const { ctx, w, h } = o;
  if (!ctx || !w) return;
  ctx.clearRect(0, 0, w, h);
  const pose: Pose = rangePose(p == null ? { drive: false, u: 0, L: 0, B: 0, A: 0 } : strokePose(p), range);
  const part = p != null && pose.drive ? activePart(pose.u, range) : null;
  const barH = Math.max(12, h * 0.08), figH = h - barH * 3;
  const k = Math.min(figH / 1.15, w / 2.55);
  const x0 = (w - 2.3 * k) / 2 + 0.15 * k;
  drawRower(ctx, x0, figH - 0.15 * k, k, pose, part, { active: COLORS.fg, body: '#62778f' });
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
