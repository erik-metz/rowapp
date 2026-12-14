/** Kraftkurven-Analyse. Verhalten unverändert aus prototype/app.js. */
import { clamp } from '../format';
import type { IssueKey } from '../coach/phrases';

export const IDEAL_EXP = Math.log(0.5) / Math.log(0.4); // Spitze bei 40 % des Zugs
export const idealAt = (x: number) => Math.sin(Math.PI * Math.pow(clamp(x, 0, 1), IDEAL_EXP));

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
  let se = 0; for (let i = 0; i < n; i++) { const d = y[i] - idealAt(i / (n - 1)); se += d * d; }
  const rmse = Math.sqrt(se / n);
  // Rauigkeit auf den Rohdaten
  const yr = raw.map((v) => Math.max(0, v) / peakRaw);
  let rough = 0; for (let i = 1; i < yr.length - 1; i++) rough += Math.abs(yr[i - 1] - 2 * yr[i] + yr[i + 1]);
  rough /= Math.max(1, yr.length - 2);

  const issues: IssueKey[] = [];
  if (y[Math.round(0.12 * (n - 1))] < 0.35) issues.push('startSlow');
  if (peakPos > 0.55) issues.push('latePeak');
  if (peakPos < 0.28 && meanRange(y, 0.5, 0.8) < 0.5) issues.push('earlyDrop');
  // Delle: lokales Minimum zwischen 25 % und 80 %, das deutlich unter beiden Seiten liegt
  for (let i = Math.round(0.25 * (n - 1)); i <= Math.round(0.8 * (n - 1)); i++) {
    const before = Math.max(...y.slice(0, i)), after = Math.max(...y.slice(i + 1));
    if (y[i] < 0.82 * Math.min(before, after) && after > 0.5) { issues.push('dip'); break; }
  }
  if (meanRange(y, 0.88, 1) < 0.08 && y[Math.round(0.75 * (n - 1))] > 0.5) issues.push('abruptEnd');
  if (rough > 0.16) issues.push('jagged');
  if (issues.includes('startSlow') && issues.includes('latePeak')) issues.splice(0, issues.length, 'armsEarly', ...issues.filter((k) => k !== 'startSlow' && k !== 'latePeak'));

  const score = Math.round(clamp(100 - rmse * 190 - (issues.includes('jagged') ? 8 : 0), 0, 100));
  return { score, peakPos, issues, norm: y, peak: peakRaw, raw };
}

/** Häufigstes Technik-Thema in einer Liste von Analysen: [Schlüssel, Anzahl] oder undefined. */
export function topIssue(analyses: (CurveAnalysis | null)[]): [IssueKey, number] | undefined {
  const cnt: Partial<Record<IssueKey, number>> = {};
  analyses.forEach((x) => x && x.issues.forEach((k) => (cnt[k] = (cnt[k] || 0) + 1)));
  return (Object.entries(cnt) as [IssueKey, number][]).sort((p, q) => q[1] - p[1])[0];
}

/** Simulierte Kraftkurve (zum Testen ohne Gerät). */
export function simCurve(power: number, cyc: number, rnd: () => number = Math.random): number[] {
  // Energie pro Zug / Zuglänge ≈ mittlere Kraft
  const meanF = (power * cyc) / 1.2, peak = meanF / 0.62;
  const n = 22 + Math.round(rnd() * 6);
  const r = rnd();
  const exp = r < 0.18 ? 1.25 : r < 0.3 ? 0.45 : IDEAL_EXP * (0.9 + rnd() * 0.2);
  const dip = r > 0.3 && r < 0.45;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    let y = Math.sin(Math.PI * Math.pow(x, exp));
    if (dip) y *= 1 - 0.5 * Math.exp(-Math.pow((x - 0.55) / 0.08, 2));
    y = Math.max(0, y + (rnd() - 0.5) * 0.05);
    out.push(peak * (0.08 + 0.92 * y));
  }
  return out;
}
