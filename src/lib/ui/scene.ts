/** Race scene (2D canvas): own boat, coach boat, ghost boat of the personal best.
 *  Only draws – reads the game state, never changes it. Unchanged from prototype/app.js apart from the language
 *  and the coach boat, which is now the simulated opponent (`GameState.opponent`, plan 9). */
import { clamp, now } from '../format';
import { segAt } from '../training/plan';
import { ghostDistAt } from '../training/history';
import type { GameState } from '../training/game';
import type { Messages } from '../i18n/locales/en';
import type { CanvasView } from './canvas';

/** Camera of the scene (smooth zoom) – display state, not game state. */
export interface SceneView extends CanvasView { ppm?: number; left?: number; lastT?: number }

export function drawBoat(ctx: CanvasRenderingContext2D, x: number, y: number, ppm: number, color: string, ghost: boolean, phi: number, label?: string) {
  const L = 8 * ppm, B = Math.max(6, 0.55 * ppm * 1.6);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = ghost ? 0.55 : 1;
  // oars
  const drive = 0.36;
  const a = phi < drive ? -0.75 + (phi / drive) * 1.5 : 0.75 - ((phi - drive) / (1 - drive)) * 1.5;
  const inWater = phi < drive;
  const oarLen = 3.2 * ppm;
  ctx.strokeStyle = ghost ? color : '#d8e4ef'; ctx.lineWidth = Math.max(2, ppm * 0.12); ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const ex = Math.sin(a) * oarLen * -1, ey = side * Math.cos(a) * oarLen;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = ghost ? color : '#f2f6fa';
    ctx.beginPath(); ctx.ellipse(ex, ey, ppm * 0.5, ppm * 0.18, a, 0, Math.PI * 2); ctx.fill();
    if (inWater && !ghost) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(ex + ppm * 0.5, ey, ppm * 0.35, 0, Math.PI * 2); ctx.fill();
    }
  }
  // hull
  ctx.fillStyle = color;
  if (ghost) { ctx.setLineDash([6, 5]); ctx.strokeStyle = color; ctx.lineWidth = 2; }
  ctx.beginPath();
  ctx.moveTo(L * 0.55, 0);
  ctx.quadraticCurveTo(L * 0.1, -B, -L * 0.45, -B * 0.35);
  ctx.lineTo(-L * 0.45, B * 0.35);
  ctx.quadraticCurveTo(L * 0.1, B, L * 0.55, 0);
  ctx.closePath();
  if (ghost) { ctx.globalAlpha = 0.28; ctx.fill(); ctx.globalAlpha = 0.8; ctx.stroke(); } else ctx.fill();
  ctx.setLineDash([]);
  // rower
  ctx.globalAlpha = ghost ? 0.6 : 1;
  ctx.fillStyle = ghost ? '#ffffff' : '#0b1420';
  const seat = inWater ? -0.6 + (phi / drive) * 1.0 : 0.4 - ((phi - drive) / (1 - drive)) * 1.0;
  ctx.beginPath(); ctx.arc(-seat * ppm * 0.6, 0, Math.max(4, ppm * 0.38), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (label) {
    ctx.save(); ctx.font = '600 14px system-ui'; ctx.fillStyle = ghost ? color : '#fff'; ctx.textAlign = 'center';
    ctx.globalAlpha = ghost ? 0.9 : 1;
    ctx.fillText(label, x, y - B - 3.6 * ppm * 0.5 - 6); ctx.restore();
  }
}

export function drawScene(scene: SceneView, g: GameState, planTime: number, m: Messages) {
  const { ctx, w, h } = scene;
  if (!w || !ctx) return;
  const seg = g.plan ? g.plan.segs[segAt(g.plan, planTime)] : null;
  const me = g.dispDist;
  // collect all boats so the camera can show them
  const lanes = g.bestGhost ? [0.24, 0.5, 0.76] : [0.33, 0.67];
  const laneY = (i: number) => h * lanes[i];
  const items: { d: number; y: number; color: string; name: string }[] = [];
  if (g.plan) {
    if (g.bestGhost) items.push({ d: ghostDistAt(g.bestGhost, g.elapsed), y: laneY(0), color: '#c792ff', name: m.scene.best });
    items.push({ d: g.opponent.d, y: laneY(g.bestGhost ? 1 : 0), color: '#7fd4ff', name: m.scene.coach });
  }
  // automatic zoom: normally 45 m visible, with a large gap zoom out until all boats fit
  const t = now(), dt = Math.min(0.1, (t - (scene.lastT || t)) / 1000); scene.lastT = t;
  const basePpm = clamp(w / 45, 8, 40), margin = 7, pad = 30;
  const ds = [me, ...items.map((it) => it.d)];
  const dMin = Math.min(...ds) - margin, dMax = Math.max(...ds) + margin;
  const fitsNormally = me - (w * 0.38) / basePpm <= dMin && me + (w * 0.62) / basePpm >= dMax;
  const targetPpm = fitsNormally ? basePpm : Math.min(basePpm, (w - 2 * pad) / (dMax - dMin));
  const targetLeft = fitsNormally ? me - (w * 0.38) / targetPpm : (dMin + dMax) / 2 - w / (2 * targetPpm);
  if (!scene.ppm || !Number.isFinite(scene.left) || g.elapsed < 0.5) { scene.ppm = targetPpm; scene.left = targetLeft; }
  const k = Math.min(1, dt * 2.5);
  scene.ppm += (targetPpm - scene.ppm) * k;
  scene.left = scene.left! + (targetLeft - scene.left!) * k;
  const ppm = scene.ppm;
  const left = scene.left;
  const toX = (d: number) => (d - left) * ppm;
  const camX = toX(me);
  const zoomed = ppm < basePpm * 0.95;

  // water
  const grd = ctx.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#0d3a5c'); grd.addColorStop(1, '#072540');
  ctx.fillStyle = grd; ctx.fillRect(0, 0, w, h);
  if (seg && seg.kind === 'sprint') { ctx.fillStyle = 'rgba(255,176,32,0.12)'; ctx.fillRect(0, 0, w, h); }

  // waves (move with your own distance)
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 2;
  const sp = Math.max(24, 3 * ppm);
  for (let row = 0; row < 9; row++) {
    const y = (h * (row + 0.5)) / 9, off = ((me * ppm + row * 37) % sp);
    for (let x = -off; x < w + sp; x += sp) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + sp * 0.25, y - 4, x + sp * 0.5, y); ctx.stroke();
    }
  }
  // lanes
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.setLineDash([2, 10]);
  for (let i = 0; i < lanes.length - 1; i++) { const y = h * (lanes[i] + lanes[i + 1]) / 2; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  ctx.setLineDash([]);

  // distance marks
  ctx.font = '600 13px system-ui'; ctx.textAlign = 'center';
  const step = [10, 50, 100, 250, 500, 1000].find((st) => st * ppm >= 14) || 1000, bigStep = step * 5;
  const d0 = Math.floor(left / step) * step, d1 = left + w / ppm;
  for (let d = Math.max(0, d0); d <= d1; d += step) {
    const x = toX(d), big = d % bigStep === 0;
    ctx.fillStyle = big ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.18)';
    ctx.fillRect(x - 1, h - (big ? 26 : 14), 2, big ? 26 : 14);
    if (big) {
      const lbl = g.mode === 'dist' ? Math.max(0, g.amount - d) + ' m' : d + ' m';
      ctx.fillText(lbl, x, h - 32);
      // buoys
      for (const ly of [0.06, 0.94]) { ctx.fillStyle = d % (bigStep * 2) === 0 ? '#ff7a45' : '#ffd166'; ctx.beginPath(); ctx.arc(x, h * ly, 5, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  // finish line
  if (g.mode === 'dist' && g.plan) {
    const x = toX(g.amount);
    if (x > -20 && x < w + 20) {
      for (let y = 0; y < h; y += 16) { ctx.fillStyle = (y / 16) % 2 ? '#fff' : '#000'; ctx.fillRect(x - 6, y, 12, 16); }
    }
  }
  if (!g.plan) return;

  // boats (when zoomed out, not smaller than clearly visible)
  const bs = Math.max(ppm, Math.min(basePpm, 9));
  if (zoomed) {
    ctx.save(); ctx.font = '600 13px system-ui'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText(m.scene.zoomed(Math.round(w / ppm)), 14, 22); ctx.restore();
  }
  for (const it of items) {
    const x = toX(it.d), diff = it.d - me;
    const lbl = `${it.name} ${diff >= 0 ? '+' : '−'}${Math.abs(diff).toFixed(0)} m`;
    if (x < -4 * bs || x > w + 4 * bs) {
      // outside: arrow at the edge
      const ax = x < 0 ? 18 : w - 18;
      ctx.fillStyle = it.color; ctx.globalAlpha = 0.85;
      ctx.beginPath();
      if (x < 0) { ctx.moveTo(ax - 10, it.y); ctx.lineTo(ax + 6, it.y - 10); ctx.lineTo(ax + 6, it.y + 10); }
      else { ctx.moveTo(ax + 10, it.y); ctx.lineTo(ax - 6, it.y - 10); ctx.lineTo(ax - 6, it.y + 10); }
      ctx.fill(); ctx.globalAlpha = 1;
      ctx.font = '600 14px system-ui'; ctx.textAlign = x < 0 ? 'left' : 'right';
      ctx.fillText(lbl, x < 0 ? 32 : w - 32, it.y + 5);
    } else {
      const coachPhi = (g.elapsed * (seg ? seg.spm : 20) / 60) % 1;
      drawBoat(ctx, x, it.y, bs, it.color, true, coachPhi, lbl);
    }
  }
  drawBoat(ctx, camX, laneY(lanes.length - 1), bs, '#ffb020', false, g.phi, m.scene.you);
}
