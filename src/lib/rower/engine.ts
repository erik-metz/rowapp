/** Rowing physics in the browser, for the RowApp Sensor firmware (firmware/rowapp-sensor), which only sends the
 *  time between two sensor impulses. Same model as ESP Rowing Monitor, written for RowApp:
 *  - angular velocity ω per impulse, acceleration α from a regression over the last `window` impulses
 *  - drive while the flywheel accelerates (the impulse intervals shrink), recovery while it slows down;
 *    minimum durations keep single noisy impulses from ending a phase
 *  - drag k from the recovery: 1/ω grows linearly, d(1/ω)/dt = k / I
 *  - handle force = (I·α + k·ω²) / sprocket radius, one value per drive impulse – available during the drive
 *  - power per stroke = k · ω̄³ (ω̄ = mean angular velocity over the stroke), distance = (k / magic)^⅓ per radian.
 *  Pure (no browser access), so it is tested against a recording of 100 strokes. */

export interface RowerProfile {
  impulsesPerRev: number;
  /** flywheel (water) inertia, kg·m² */
  inertia: number;
  /** speed–power constant (Concept2: 2.8) */
  magic: number;
  /** radius of the drum the strap winds on, m */
  sprocketRadius: number;
  /** impulses in the regression window (6, as the force target in analysis/curve.ts assumes) */
  window: number;
  /** minimum drive / recovery, s */
  minDrive: number;
  minRecovery: number;
  /** no impulse for this long (s) = rowing stopped */
  stopAfter: number;
  /** drag k (N·m·s²) before the first recovery was measured, and the accepted range */
  drag: number;
  dragRange: [number, number];
}

/** Christopeit WP1000 (6 magnets, 4.9 cm drum). Drag from the recording in firmware/wp1000-100-strokes.txt:
 *  k / I ≈ 0.0183 1/s; inertia see docs/training-load.md. */
export const WP1000: RowerProfile = {
  impulsesPerRev: 6, inertia: 0.72, magic: 2.8, sprocketRadius: 0.049, window: 6,
  minDrive: 0.4, minRecovery: 0.8, stopAfter: 7, drag: 0.72 * 0.0183, dragRange: [0.72 * 0.006, 0.72 * 0.06],
};

export interface StrokeData {
  /** strokes since the engine started */
  strokes: number;
  /** s */
  drive: number;
  recovery: number;
  /** W, mean over the last stroke cycle */
  power: number;
  /** handle force per drive impulse, N */
  forces: number[];
  /** m */
  distance: number;
  /** drag k in use */
  drag: number;
}

export interface EngineHooks {
  /** a stroke finished (end of the drive) */
  onStroke(s: StrokeData): void;
  /** cumulative distance (m), after every impulse */
  onDistance?(d: number): void;
  /** the force curve of the drive so far, after every drive impulse */
  onLiveForce?(forces: number[]): void;
}

/** Least-squares line through (x, y): slope, value at the last x and r². */
function regression(xs: number[], ys: number[]): { slope: number; last: number; r2: number } {
  const n = xs.length;
  let mx = 0, my = 0;
  for (let i = 0; i < n; i++) { mx += xs[i]; my += ys[i]; }
  mx /= n; my /= n;
  let sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < n; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
  const slope = sxx > 0 ? sxy / sxx : 0;
  return { slope, last: my + slope * (xs[n - 1] - mx), r2: sxx > 0 && syy > 0 ? (sxy * sxy) / (sxx * syy) : 0 };
}

export class RowerEngine {
  private step: number;
  /** time (s) and angle (rad) since the start */
  private t = 0;
  private theta = 0;
  private distance = 0;
  private strokes = 0;
  private k: number;
  /** window of recent impulses: mid-time, ω, interval */
  private win: { tm: number; w: number; dt: number }[] = [];
  private phase: 'recovery' | 'drive' = 'recovery';
  private phaseStart = 0;
  private lastRecovery = 0;
  /** start of the stroke cycle (end of the previous drive): time and angle */
  private cycle: { t: number; theta: number } | null = null;
  private forces: number[] = [];
  /** recovery samples (mid-time, 1/ω) for the drag */
  private rec: { tm: number; inv: number }[] = [];

  /** `from`: continue the distance and stroke count of an earlier engine (reconnect during a workout). */
  constructor(private p: RowerProfile, private hooks: EngineHooks, from?: { distance: number; strokes: number }) {
    this.step = (2 * Math.PI) / p.impulsesPerRev;
    this.k = p.drag;
    if (from) { this.distance = from.distance; this.strokes = from.strokes; }
  }

  get drag() { return this.k; }
  get totalDistance() { return this.distance; }
  get strokeCount() { return this.strokes; }

  /** The stroke detection starts over (rowing stopped or impulses were lost); distance, strokes and drag stay. */
  restart() {
    this.win = []; this.phase = 'recovery'; this.phaseStart = this.t; this.cycle = null; this.forces = []; this.rec = [];
  }

  /** One sensor impulse, `dtUs` µs after the previous one. */
  push(dtUs: number) {
    const p = this.p, dt = dtUs / 1e6;
    if (!(dt > 0)) return;
    if (dt > p.stopAfter) { this.t += dt; this.restart(); return; }
    this.t += dt; this.theta += this.step;
    this.distance += Math.cbrt(this.k / p.magic) * this.step;
    this.hooks.onDistance?.(this.distance);
    this.win.push({ tm: this.t - dt / 2, w: this.step / dt, dt });
    if (this.win.length > p.window) this.win.shift();
    if (this.win.length < p.window) return;

    const xs = this.win.map((x) => x.tm);
    const fit = regression(xs, this.win.map((x) => x.w));
    const alpha = fit.slope, omega = fit.last;
    const accelerating = regression(xs, this.win.map((x) => x.dt)).slope < 0;
    const since = this.t - this.phaseStart;

    if (this.phase === 'recovery') {
      this.rec.push({ tm: this.t - dt / 2, inv: 1 / omega });
      if (accelerating && (since >= p.minRecovery || !this.cycle)) this.startDrive(since);
    } else {
      const f = (p.inertia * alpha + this.k * omega * omega) / p.sprocketRadius;
      if (f > 0) { this.forces.push(f); this.hooks.onLiveForce?.(this.forces.slice()); }
      if (!accelerating && since >= p.minDrive) this.endDrive(since);
    }
  }

  private startDrive(recovery: number) {
    // drag from the recovery, without its last half window (the regression already sees the new drive there)
    const pts = this.rec.slice(0, Math.max(0, this.rec.length - Math.ceil(this.p.window / 2)));
    if (pts.length >= 4) {
      const r = regression(pts.map((x) => x.tm), pts.map((x) => x.inv));
      const k = r.slope * this.p.inertia;
      if (r.r2 >= 0.9 && k >= this.p.dragRange[0] && k <= this.p.dragRange[1]) this.k = k;
    }
    this.lastRecovery = this.cycle ? recovery : 0;
    this.phase = 'drive'; this.phaseStart = this.t; this.forces = []; this.rec = [];
  }

  private endDrive(drive: number) {
    const c = this.cycle;
    this.phase = 'recovery'; this.phaseStart = this.t;
    this.cycle = { t: this.t, theta: this.theta };
    if (!c) return; // the first drive after a start has no full cycle yet
    const T = this.t - c.t, w = (this.theta - c.theta) / T;
    this.strokes++;
    this.hooks.onStroke({
      strokes: this.strokes, drive, recovery: this.lastRecovery, power: this.k * w * w * w,
      forces: this.forces.slice(), distance: this.distance, drag: this.k,
    });
  }
}

/** Parse one notification of the RowApp Sensor: index of the first impulse, then the intervals (µs). */
export function parseImpulses(dv: DataView): { index: number; deltas: number[] } {
  const index = dv.getUint32(0, true), deltas: number[] = [];
  for (let o = 4; o + 4 <= dv.byteLength; o += 4) deltas.push(dv.getUint32(o, true));
  return { index, deltas };
}
