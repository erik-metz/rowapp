/** Eingang der Kraftkurven (vom Gerät oder der Simulation). Verhalten unverändert aus prototype/app.js. */
import { now } from '../format';
import { analyzeCurve, type CurveAnalysis } from './curve';

export const forces = {
  list: [] as number[][],
  analyses: [] as (CurveAnalysis | null)[],
  lastAt: 0,
  /** Hooks: neue Analyse (für das Training), neue Kurve (Neuzeichnen). */
  onCurve: (_a: CurveAnalysis) => {},
  onChange: () => {},
  reset() { this.list = []; this.analyses = []; },
};

export function forcesIn(arr: number[]) {
  const clean = arr.filter((v) => Number.isFinite(v));
  if (clean.length < 3) return;
  const prev = forces.list[forces.list.length - 1];
  if (prev && prev.length === clean.length && prev.every((v, i) => Math.abs(v - clean[i]) < 1e-3)) return; // doppelt
  forces.list.push(clean);
  if (forces.list.length > 30) forces.list.shift();
  const a = analyzeCurve(clean);
  forces.analyses.push(a);
  if (forces.analyses.length > 30) forces.analyses.shift();
  forces.lastAt = now();
  if (a) forces.onCurve(a);
  forces.onChange();
}
