/** Force-curve analysis. Compares each stroke with the ideal stroke as the machine's sensor sees it (`targetCurve`);
 *  the prototype compared it with the textbook curve, which no stroke measured through the flywheel can reach. */
import { clamp } from '../format';
import type { IssueKey } from '../coach/phrases';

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

const targets = new Map<number, number[]>();
/** Target curve for a stroke with `n` force samples: the ideal stroke as the sensor sees it, 61 points, peak 1. */
export function targetCurve(n = TYPICAL_SAMPLES): number[] {
  const key = Math.round(lensWindow(n) * 1000);
  let y = targets.get(key);
  if (!y) {
    const w = lensWindow(n), raw = Array.from({ length: 61 }, (_, i) => seenBySensor(idealAt, i / 60, w));
    const pk = Math.max(...raw);
    y = raw.map((v) => v / pk);
    targets.set(key, y);
  }
  return y;
}
/** Target curve at `x` (0..1), linear between its points. */
export function targetAt(x: number, n = TYPICAL_SAMPLES): number {
  const y = targetCurve(n), f = clamp(x, 0, 1) * 60, i = Math.min(59, Math.floor(f));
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
export const TARGET_MEAN = (() => { const y = targetCurve(); return y.reduce((a, b) => a + b, 0) / y.length; })();

export interface CurveAnalysis {
  score: number;
  peakPos: number;
  issues: IssueKey[];
  norm: number[];
  peak: number;
  raw: number[];
}

export function analyzeCurve(raw: number[] | null | undefined): CurveAnalysis | null {
  if (!raw || raw.length < 4) return null;
  const peakRaw = Math.max(...raw);
  if (!(peakRaw > 1)) return null;
  const sm = smooth(raw);
  const peak = Math.max(...sm);
  const y = resample(sm.map((v) => Math.max(0, v) / peak), 60);
  const n = y.length;
  let pi = 0; for (let i = 1; i < n; i++) if (y[i] > y[pi]) pi = i;
  const peakPos = pi / (n - 1);
  const T = resample(targetCurve(raw.length), n);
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

/** Simulated force curve (for testing without a device): a handle force (good, late peak, early peak or with a
 *  dip) as the sensor reports it (`seenBySensor`). */
export function simCurve(power: number, cyc: number, rnd: () => number = Math.random): number[] {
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
  const w = lensWindow(n), seen = Array.from({ length: n }, (_, i) => seenBySensor(handle, i / (n - 1), w));
  const top = Math.max(...seen) || 1;
  return seen.map((v) => peak * Math.max(0, v / top + (rnd() - 0.5) * 0.05));
}
