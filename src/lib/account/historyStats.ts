/** Evaluation for the history page: period totals, per-stroke series, segments, best/worst force curve,
 *  and local runs in the same shape as the API returns. Pure. */
import type { HistoryRun, StoredTest } from '../training/history';
import { localRunId } from '../training/history';
import { testClientId, toSummary, workoutWrite, type TestSummary, type WorkoutDetail, type WorkoutSummary } from './workoutRow';
import { workoutPayload, type WorkoutPayload } from './schemas';

/** Local run → API payload (`id` filled for runs saved before accounts). */
export const runPayload = (r: HistoryRun): WorkoutPayload => ({ ...r, id: localRunId(r) }) as WorkoutPayload;

/** Payload of a local run if it passes validation, else null (skipped on upload). */
export function validRunPayload(r: HistoryRun): WorkoutPayload | null {
  const res = workoutPayload.safeParse(runPayload(r));
  return res.success ? res.data : null;
}

export function localDetail(r: HistoryRun): WorkoutDetail {
  const w = workoutWrite(runPayload(r), true);
  return {
    ...toSummary(w.row), track: r.track ?? [], hr: w.series.hr, strokeData: r.strokeData ?? [],
    drills: w.row.drills, segments: w.row.segments,
  };
}
export const localSummary = (r: HistoryRun): WorkoutSummary => toSummary(workoutWrite(runPayload(r), true).row);
export const localTestSummary = (t: StoredTest): TestSummary => ({
  id: testClientId(t), date: t.date, map: t.map, ftp: t.ftp, ref: t.ref, done: t.done, peak: t.peak, maxSpm: t.maxSpm, maxHr: t.maxHr ?? null,
});

export type Period = 'week' | 'month';
export interface PeriodTotal { start: string; workouts: number; secs: number; dist: number; kcal: number }

/** Start of the week (Monday 00:00) or month, local time. */
export function periodStart(d: Date, by: Period): Date {
  if (by === 'month') return new Date(d.getFullYear(), d.getMonth(), 1);
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
  return s;
}

/** Totals per week or month, newest first. */
export function periodTotals(list: Pick<WorkoutSummary, 'startedAt' | 'durationS' | 'distanceM' | 'kcal'>[], by: Period): PeriodTotal[] {
  const map = new Map<number, PeriodTotal>();
  for (const w of list) {
    const start = periodStart(new Date(w.startedAt), by);
    const k = start.getTime();
    const t = map.get(k) ?? { start: start.toISOString(), workouts: 0, secs: 0, dist: 0, kcal: 0 };
    t.workouts++; t.secs += w.durationS; t.dist += w.distanceM; t.kcal += w.kcal ?? 0;
    map.set(k, t);
  }
  return [...map.entries()].sort((a, b) => b[0] - a[0]).map((e) => e[1]);
}

const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);

/** Per-stroke series from the stroke rows: time, watts, stroke rate. */
/** Per-stroke series for the charts: watts, stroke rate, heart rate (column 9) and technique score 0–100 (column 3,
 *  how well the force curve matched). Missing values are 0, which the charts skip. */
export function strokeSeries(rows: unknown[][]) {
  const t: number[] = [], watts: number[] = [], spm: number[] = [], hr: number[] = [], q: number[] = [];
  for (const r of rows) {
    const time = n(r[0]);
    if (time == null) continue;
    t.push(time); watts.push(n(r[1]) ?? 0); spm.push(n(r[2]) ?? 0); hr.push(n(r[9]) ?? 0); q.push(n(r[3]) ?? 0);
  }
  return { t, watts, spm, hr, q };
}

export interface SegmentSummary { kind: string; start: number; end: number; strokes: number; avgW: number; avgSpm: number; avgQ: number | null }

/** Consecutive strokes with the same segment kind (column 6) → one segment each. */
export function segmentsFromStrokes(rows: unknown[][]): SegmentSummary[] {
  const out: (SegmentSummary & { w: number; s: number; q: number; nq: number })[] = [];
  for (const r of rows) {
    const t = n(r[0]);
    const kind = typeof r[6] === 'string' ? r[6] : null;
    if (t == null || !kind) continue;
    let cur = out[out.length - 1];
    if (!cur || cur.kind !== kind) {
      cur = { kind, start: t, end: t, strokes: 0, avgW: 0, avgSpm: 0, avgQ: null, w: 0, s: 0, q: 0, nq: 0 };
      out.push(cur);
    }
    cur.end = t; cur.strokes++; cur.w += n(r[1]) ?? 0; cur.s += n(r[2]) ?? 0;
    const q = n(r[3]);
    if (q != null) { cur.q += q; cur.nq++; }
  }
  return out.map(({ w, s, q, nq, ...seg }) => ({
    ...seg, avgW: Math.round(w / seg.strokes), avgSpm: Math.round((10 * s) / seg.strokes) / 10, avgQ: nq ? Math.round(q / nq) : null,
  }));
}

export interface ScoredCurve { t: number; score: number; curve: number[] }

/** Stroke with the highest and the lowest technique score that has a force curve (columns 3 and 7). */
export function bestWorstCurve(rows: unknown[][]): { best: ScoredCurve; worst: ScoredCurve } | null {
  let best: ScoredCurve | null = null, worst: ScoredCurve | null = null;
  for (const r of rows) {
    const score = n(r[3]), curve = r[7];
    if (score == null || !Array.isArray(curve) || curve.length < 4 || !curve.every((x) => typeof x === 'number')) continue;
    const c = { t: n(r[0]) ?? 0, score, curve: curve as number[] };
    if (!best || score > best.score) best = c;
    if (!worst || score < worst.score) worst = c;
  }
  return best && worst ? { best, worst } : null;
}
