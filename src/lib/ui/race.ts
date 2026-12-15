/** Race in side view for the new training view (Plan 5): large boats, own boat in front, coach boat (and the ghost of
 *  the personal best) in the lanes behind. The camera zooms automatically so every boat stays visible.
 *  Only draws; the gap number is DOM text. */
import { clamp } from '../format';
import type { CanvasView } from './canvas';
import { strokePose } from './pacer';
import { COLORS, px } from './viewStyle';

export interface RaceCamera extends CanvasView { span?: number; left?: number; lastT?: number }

export interface RaceBoat { d: number; phi: number; name: string; kind: 'you' | 'coach' | 'ghost'; /** share of the drive in the cycle */ drive?: number }
export interface RaceInput {
  boats: RaceBoat[];
  /** own distance (the camera follows it) */
  me: number;
  /** finish line in distance mode */
  finish: number | null;
  /** first frames: jump instead of easing */
  reset: boolean;
  t: number;
}

/** Hull length in metres (single scull). */
export const BOAT_M = 8;
/** Fewest metres in view: boats stay large while the race is close. */
export const MIN_SPAN = 30;

/** Visible metres and left edge so all boats fit, own boat a little left of the centre when the gap is small. */
export function raceFrame(me: number, ds: number[]): { span: number; left: number } {
  const lo = Math.min(me, ...ds) - BOAT_M - 4, hi = Math.max(me, ...ds) + 4;
  const span = Math.max(MIN_SPAN, hi - lo);
  const left = clamp(me - span * 0.55, lo - (span - (hi - lo)), lo);
  return { span, left };
}

function drawBoat(ctx: CanvasRenderingContext2D, bow: number, y: number, len: number, b: RaceBoat) {
  const col = b.kind === 'you' ? COLORS.fg : COLORS.coach;
  const ghost = b.kind === 'ghost';
  const hh = Math.max(8, len * 0.07);
  ctx.save();
  ctx.globalAlpha = ghost ? 0.5 : 1;
  // oar and blade (drive: blade in the water moving back; recovery: feathered above the water)
  const pose = strokePose(b.phi % 1, b.drive);
  const pin = bow - len * 0.42;
  const sweep = pose.drive ? -0.55 + pose.u * 1.1 : 0.55 - pose.u * 1.1;
  const oar = len * 0.38;
  const bladeY = pose.drive ? y + hh * 2.6 : y + hh * 0.6;
  const bx = pin + Math.sin(sweep) * oar;
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, len * 0.012); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(pin, y - hh * 1.4); ctx.lineTo(bx, bladeY); ctx.stroke();
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.ellipse(bx, bladeY, len * 0.04, hh * 0.7, 0, 0, Math.PI * 2); ctx.fill();
  // hull: pointed bow (right) and stern (left)
  ctx.fillStyle = col;
  if (ghost) { ctx.setLineDash([8, 6]); ctx.strokeStyle = col; ctx.lineWidth = 2; }
  ctx.beginPath();
  ctx.moveTo(bow, y);
  ctx.quadraticCurveTo(bow - len * 0.5, y + hh * 1.6, bow - len, y);
  ctx.lineTo(bow - len, y - hh * 0.3);
  ctx.lineTo(bow, y - hh * 0.3);
  ctx.closePath();
  if (ghost) ctx.stroke(); else ctx.fill();
  ctx.setLineDash([]);
  // rower: seat slides with the legs, body swings
  const seatX = pin - len * 0.14 + (pose.L - 0.5) * len * 0.12 * -1;
  const torso = len * 0.13, ang = ((30 - pose.B * 52) * Math.PI) / 180;
  const hipY = y - hh * 0.6;
  const sx = seatX - Math.sin(-ang) * torso, sy = hipY - Math.cos(ang) * torso;
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(4, len * 0.03);
  ctx.beginPath(); ctx.moveTo(seatX, hipY); ctx.lineTo(sx, sy); ctx.stroke();
  ctx.beginPath(); ctx.arc(sx + Math.sin(ang) * len * 0.02, sy - len * 0.035, len * 0.032, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawRace(cam: RaceCamera, g: RaceInput, scale = 1) {
  const { ctx, w, h } = cam;
  if (!ctx || !w) return;
  const dt = Math.min(0.1, (g.t - (cam.lastT ?? g.t)) / 1000); cam.lastT = g.t;
  const target = raceFrame(g.me, g.boats.map((b) => b.d));
  if (g.reset || cam.span == null || !Number.isFinite(cam.left)) { cam.span = target.span; cam.left = target.left; }
  const k = Math.min(1, dt * 2);
  cam.span += (target.span - cam.span) * k;
  cam.left! += (target.left - cam.left!) * k;
  const ppm = w / cam.span, left = cam.left!;
  const X = (d: number) => (d - left) * ppm;

  // water
  const grd = ctx.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#0f3554'); grd.addColorStop(1, '#06203a');
  ctx.fillStyle = grd; ctx.fillRect(0, 0, w, h);
  // distance marks along the bottom
  const fs = px('boat', scale);
  const step = [10, 25, 50, 100, 250, 500, 1000].find((s) => s * ppm >= fs * 4.5) ?? 1000;
  ctx.font = `600 ${fs}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  for (let d = Math.max(0, Math.floor(left / step) * step); d <= left + cam.span; d += step) {
    const x = X(d);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x - 1, h * 0.18, 2, h * 0.82 - fs * 1.4);
    ctx.fillStyle = COLORS.muted; ctx.fillText(`${d} m`, x, h - fs * 0.35);
  }
  // finish line
  if (g.finish != null) {
    const x = X(g.finish);
    if (x > -20 && x < w + 20) for (let y = 0; y < h - fs * 1.4; y += 16) { ctx.fillStyle = (y / 16) % 2 ? '#fff' : '#000'; ctx.fillRect(x - 5, y, 10, 16); }
  }
  // lanes: far lanes higher and a little smaller (side view with depth)
  const lanes: Record<RaceBoat['kind'], { y: number; s: number }> = {
    ghost: { y: 0.46, s: 0.8 }, coach: { y: 0.62, s: 0.9 }, you: { y: 0.8, s: 1 },
  };
  const order = [...g.boats].sort((a, b) => lanes[a.kind].y - lanes[b.kind].y);
  for (const b of order) {
    // boats as long as the scale allows, but never so tall that the lanes overlap
    const L = lanes[b.kind], len = Math.min(Math.max(BOAT_M * ppm, 110 * scale), h * 0.9) * L.s, y = h * L.y - fs * 0.6;
    const bow = X(b.d);
    drawBoat(ctx, bow, y, len, b);
    // name beside the boat (behind the stern, or ahead of the bow when there is no room), never above it
    ctx.font = `700 ${fs}px system-ui`; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(b.name).width, behind = bow - len - 12 - tw >= 4;
    ctx.textAlign = behind ? 'right' : 'left';
    ctx.fillStyle = b.kind === 'you' ? COLORS.fg : COLORS.coach;
    ctx.globalAlpha = b.kind === 'ghost' ? 0.75 : 1;
    ctx.fillText(b.name, behind ? bow - len - 12 : Math.min(bow + 12, w - tw - 4), y);
    ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic';
  }
}
