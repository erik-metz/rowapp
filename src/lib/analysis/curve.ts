/** Force-curve analysis. Compares each stroke with the ideal stroke as the machine's sensor sees it (`targetCurve`);
 *  the prototype compared it with the textbook curve, which no stroke measured through the flywheel can reach. */
import { clamp } from '../format';
import type { IssueKey } from '../coach/phrases';
import { RowerEngine, WP1000 } from '../rower/engine';

export const IDEAL_EXP = Math.log(0.5) / Math.log(0.4); // peak at 40 % of the drive
export const idealAt = (x: number) => Math.sin(Math.PI * Math.pow(clamp(x, 0, 1), IDEAL_EXP));

/** What the machine sees of a stroke. ESP Rowing Monitor computes the handle force per sensor impulse from the
 *  flywheel (torque = I·α + k·ω², divided by the sprocket radius), with the acceleration α from a regression over the
 *  last `IMPULSE_WINDOW` impulses. That lags and smooths the curve by about a quarter of the drive. And for the
 *  machine the drive is over as soon as the handle force drops below the water resistance, at about `DRIVE_SEEN` of the
 *  real drive. So even a perfect stroke arrives with a slower rise, a later peak and a high end. Compared with the
 *  textbook curve (`idealAt`), good strokes on the WP1000 scored 45–67 and almost every stroke was "slow start". */
export const IMPULSE_WINDOW = 6;
export const DRIVE_SEEN = 0.9;
/** Force samples of a typical stroke (about 20–28 impulses per drive with 6 magnets on the WP1000). */
export const TYPICAL_SAMPLES = 24;
/** Share of the drive the regression window covers for a curve of `n` samples. */
export const lensWindow = (n: number) => clamp(IMPULSE_WINDOW / Math.max(1, n), 0.12, 0.35);

/** The true handle force `f` (0..1 over the real drive) as the sensor reports it at `x` (0..1 of the measured drive). */
export function seenBySensor(f: (x: number) => number, x: number, w: number): number {
  const k = 24, at = x * DRIVE_SEEN;
  let s = 0;
  for (let j = 0; j <= k; j++) { const u = at - (w * j) / k; s += u <= 0 || u >= 1 ? 0 : f(u); }
  return s / (k + 1);
}

/** Which measurement the force curves come from: `esp` = ESP Rowing Monitor (its own drive detection, the curve
 *  starts near zero), `sensor` = the RowApp Sensor, whose curves come from rower/engine.ts. Set on connect. */
export type CurveModel = 'esp' | 'sensor';
export const curveModel: { kind: CurveModel } = { kind: 'esp' };
export function setCurveModel(kind: CurveModel) { curveModel.kind = kind; }

/** Simulated stroke cycle for the RowApp Sensor model: 24 strokes/min, 0.85 s drive. The shape barely changes with
 *  rate and force (the drag torque grows with the force like everything else). */
const SIM_SPM = 24, SIM_DRIVE = 0.85, SIM_PEAK = 600, SIM_STEP = 2e-4, SIM_CYCLES = 8;

/** A handle force `f` (0..1 over the real drive) rowed on the WP1000, as rower/engine.ts reports it: the flywheel is
 *  integrated (I·dω/dt = r·F − k·ω², the handle only drives while it pulls harder than the water brakes), its sensor
 *  impulses go through the engine, and the last stroke's force samples come back. Unlike the ESP Rowing Monitor's
 *  curve this one starts high: the flywheel still spins at the catch, so the engine sees the drive only once the
 *  handle force exceeds the water resistance (about 40 % of the peak), and it ends at the water resistance too. */
export function engineSeen(f: (x: number) => number): number[] {
  const p = WP1000, step = (2 * Math.PI) / p.impulsesPerRev, cyc = 60 / SIM_SPM;
  let last: number[] = [];
  const eng = new RowerEngine(p, { onStroke: (s) => { last = s.forces; } });
  let w = 10, th = 0, t = 0, prev = 0;
  for (let i = 0, n = Math.round((SIM_CYCLES * cyc) / SIM_STEP); i < n; i++) {
    const tc = t % cyc;
    const tau = tc < SIM_DRIVE ? Math.max(0, p.sprocketRadius * SIM_PEAK * f(tc / SIM_DRIVE)) : 0;
    w += ((tau - p.drag * w * w) / p.inertia) * SIM_STEP; th += w * SIM_STEP; t += SIM_STEP;
    if (th >= step) { th -= step; eng.push(Math.round((t - prev) * 1e6)); prev = t; }
  }
  return last;
}

const targets = new Map<number, number[]>();
/** Target curve for a stroke with `n` force samples: the ideal stroke as the active measurement sees it, 61 points,
 *  peak 1. */
export function targetCurve(n = TYPICAL_SAMPLES, model: CurveModel = curveModel.kind): number[] {
  const key = model === 'sensor' ? -1 : Math.round(lensWindow(n) * 1000);
  let y = targets.get(key);
  if (!y) {
    const w = lensWindow(n), raw = model === 'sensor' ? resample(engineSeen(idealAt), 61)
      : Array.from({ length: 61 }, (_, i) => seenBySensor(idealAt, i / 60, w));
    const pk = Math.max(...raw);
    y = raw.map((v) => v / pk);
    targets.set(key, y);
  }
  return y;
}
/** Target curve at `x` (0..1), linear between its points. */
export function targetAt(x: number, n = TYPICAL_SAMPLES, model: CurveModel = curveModel.kind): number {
  const y = targetCurve(n, model), f = clamp(x, 0, 1) * 60, i = Math.min(59, Math.floor(f));
  return y[i] + (y[i + 1] - y[i]) * (f - i);
}

export function smooth(a: number[]): number[] {
  if (a.length < 3) return a.slice();
  return a.map((v, i) => (i === 0 || i === a.length - 1 ? v : (a[i - 1] + 2 * v + a[i + 1]) / 4));
}
export function resample(a: number[], n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * (a.length - 1), j = Math.floor(x), f = x - j;
    out.push(j + 1 < a.length ? a[j] * (1 - f) + a[j + 1] * f : a[a.length - 1]);
  }
  return out;
}
export const meanRange = (y: number[], a: number, b: number) => {
  const i0 = Math.floor(a * (y.length - 1)), i1 = Math.ceil(b * (y.length - 1));
  let s = 0, n = 0;
  for (let i = i0; i <= i1; i++) { s += y[i]; n++; }
  return n ? s / n : 0;
};

export const IDEAL_MEAN = (() => { let s = 0; for (let i = 0; i <= 200; i++) s += idealAt(i / 200); return s / 201; })();
/** Mean of the target curve (peak 1): converts a target power into the target curve's peak force. */
export function targetMean(model: CurveModel = curveModel.kind): number {
  const y = targetCurve(TYPICAL_SAMPLES, model);
  return y.reduce((a, b) => a + b, 0) / y.length;
}

export interface CurveAnalysis {
  score: number;
  peakPos: number;
  issues: IssueKey[];
  norm: number[];
  peak: number;
  raw: number[];
}

export function analyzeCurve(raw: number[] | null | undefined, model: CurveModel = curveModel.kind): CurveAnalysis | null {
  if (!raw || raw.length < 4) return null;
  const peakRaw = Math.max(...raw);
  if (!(peakRaw > 1)) return null;
  const sm = smooth(raw);
  const peak = Math.max(...sm);
  const y = resample(sm.map((v) => Math.max(0, v) / peak), 60);
  const n = y.length;
  let pi = 0; for (let i = 1; i < n; i++) if (y[i] > y[pi]) pi = i;
  const peakPos = pi / (n - 1);
  const T = resample(targetCurve(raw.length, model), n);
  let tp = 0; for (let i = 1; i < n; i++) if (T[i] > T[tp]) tp = i;
  const targetPeak = tp / (n - 1);
  let se = 0; for (let i = 0; i < n; i++) { const d = y[i] - T[i]; se += d * d; }
  const rmse = Math.sqrt(se / n);
  // roughness on the raw data
  const yr = raw.map((v) => Math.max(0, v) / peakRaw);
  let rough = 0; for (let i = 1; i < yr.length - 1; i++) rough += Math.abs(yr[i - 1] - 2 * yr[i] + yr[i + 1]);
  rough /= Math.max(1, yr.length - 2);

  // findings relative to the target curve (what a good stroke looks like through this sensor)
  const at = (a: number[], x: number) => a[Math.round(x * (n - 1))];
  const issues: IssueKey[] = [];
  if (at(y, 0.2) < 0.55 * at(T, 0.2)) issues.push('startSlow');
  if (peakPos > targetPeak + 0.15) issues.push('latePeak');
  if (peakPos < targetPeak - 0.17 && meanRange(y, 0.6, 0.85) < 0.75 * meanRange(T, 0.6, 0.85)) issues.push('earlyDrop');
  // dip: local minimum between 25 % and 80 % that lies clearly below both sides
  for (let i = Math.round(0.25 * (n - 1)); i <= Math.round(0.8 * (n - 1)); i++) {
    const before = Math.max(...y.slice(0, i)), after = Math.max(...y.slice(i + 1));
    if (y[i] < 0.9 * Math.min(before, after) && after > 0.5) { issues.push('dip'); break; }
  }
  if (meanRange(y, 0.88, 1) < 0.08 && y[Math.round(0.75 * (n - 1))] > 0.5) issues.push('abruptEnd');
  if (rough > 0.16) issues.push('jagged');
  if (issues.includes('startSlow') && issues.includes('latePeak')) issues.splice(0, issues.length, 'armsEarly', ...issues.filter((k) => k !== 'startSlow' && k !== 'latePeak'));

  const score = Math.round(clamp(100 - rmse * 190 - (issues.includes('jagged') ? 8 : 0), 0, 100));
  return { score, peakPos, issues, norm: y, peak: peakRaw, raw };
}

/** Most frequent technique issue in a list of analyses: [key, count] or undefined. */
export function topIssue(analyses: (CurveAnalysis | null)[]): [IssueKey, number] | undefined {
  const cnt: Partial<Record<IssueKey, number>> = {};
  analyses.forEach((x) => x && x.issues.forEach((k) => (cnt[k] = (cnt[k] || 0) + 1)));
  return (Object.entries(cnt) as [IssueKey, number][]).sort((p, q) => q[1] - p[1])[0];
}

const simShapes = new Map<string, number[]>();
/** Simulated force curve (for testing without a device): a handle force (good, late peak, early peak or with a
 *  dip) as the active measurement reports it (`seenBySensor`, or `engineSeen` for the RowApp Sensor). */
export function simCurve(power: number, cyc: number, rnd: () => number = Math.random, model: CurveModel = curveModel.kind): number[] {
  // energy per stroke / stroke length ≈ mean force
  const meanF = (power * cyc) / 1.2, peak = meanF / 0.62;
  const n = 22 + Math.round(rnd() * 6);
  const r = rnd();
  const exp = r < 0.18 ? 1.25 : r < 0.3 ? 0.45 : IDEAL_EXP * (0.9 + rnd() * 0.2);
  const dip = r > 0.3 && r < 0.45;
  const handle = (x: number) => {
    const y = Math.sin(Math.PI * Math.pow(x, exp));
    return dip ? y * (1 - 0.5 * Math.exp(-Math.pow((x - 0.55) / 0.08, 2))) : y;
  };
  let seen: number[];
  if (model === 'sensor') {
    // the engine simulation is slow-ish: one per shape, the exponent rounded to 0.05
    const e = Math.round(exp * 20) / 20, key = `${e}|${dip}`;
    let c = simShapes.get(key);
    if (!c) {
      const h = (x: number) => { const y = Math.sin(Math.PI * Math.pow(x, e)); return dip ? y * (1 - 0.5 * Math.exp(-Math.pow((x - 0.55) / 0.08, 2))) : y; };
      c = engineSeen(h);
      simShapes.set(key, c);
    }
    seen = resample(c, n);
  } else {
    const w = lensWindow(n);
    seen = Array.from({ length: n }, (_, i) => seenBySensor(handle, i / (n - 1), w));
  }
  const top = Math.max(...seen) || 1;
  return seen.map((v) => peak * Math.max(0, v / top + (rnd() - 0.5) * 0.05));
}
