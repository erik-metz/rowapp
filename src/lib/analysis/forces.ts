/** Incoming force curves (from the device or the simulation), and the live curve of the drive going on. */
import { now } from '../format';
import { analyzeCurve, type CurveAnalysis } from './curve';

export const forces = {
  list: [] as number[][],
  analyses: [] as (CurveAnalysis | null)[],
  lastAt: 0,
  /** force curve of the drive that is going on (RowApp Sensor), null between drives */
  live: null as number[] | null,
  /** Hooks: new analysis (for the workout), new curve (redraw). */
  onCurve: (_a: CurveAnalysis) => {},
  onChange: () => {},
  reset() { this.list = []; this.analyses = []; this.live = null; },
};

/** The growing curve during the drive (drawn live; analysed only when the stroke is complete). */
export function forcesLive(arr: number[]) {
  forces.live = arr;
}

export function forcesIn(arr: number[]) {
  forces.live = null;
  const clean = arr.filter((v) => Number.isFinite(v));
  if (clean.length < 3) return;
  const prev = forces.list[forces.list.length - 1];
  if (prev && prev.length === clean.length && prev.every((v, i) => Math.abs(v - clean[i]) < 1e-3)) return; // duplicate
  forces.list.push(clean);
  if (forces.list.length > 30) forces.list.shift();
  const a = analyzeCurve(clean);
  forces.analyses.push(a);
  if (forces.analyses.length > 30) forces.analyses.shift();
  forces.lastAt = now();
  if (a) forces.onCurve(a);
  forces.onChange();
}
