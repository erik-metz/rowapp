/** Mapping between the browser's workout payload and the database columns. Pure – shared by server and tests. */
import type { TestPayload, WorkoutPayload } from './schemas';

/** Typed columns of a workout (the `Workout` table without ids and timestamps). */
export interface WorkoutRow {
  clientId: string;
  status: 'active' | 'finished';
  startedAt: Date;
  endedAt: Date | null;
  key: string;
  mode: string;
  amount: number | null;
  intensity: string | null;
  label: string | null;
  complete: boolean;
  refPower: number | null;
  durationS: number;
  distanceM: number;
  strokes: number;
  avgWatts: number | null;
  maxWatts: number | null;
  avgSpm: number | null;
  kcal: number | null;
  avgHr: number | null;
  maxHr: number | null;
  quality: number | null;
  points: number | null;
  inZone: number | null;
  trackPoints: number;
  technique: string | null;
  drills: unknown[] | null;
  plan: unknown;
  segments: unknown;
  source: string | null;
  /** payload without track, heart-rate series and stroke rows */
  raw: Record<string, unknown>;
}

export interface WorkoutSeriesData { t: number[]; dist: number[]; hr: number[] }
export interface WorkoutWrite { row: WorkoutRow; series: WorkoutSeriesData; strokeRows: unknown[][] }

/** Plan key → mode/amount/intensity (`time|30|mod`, `dist|2000|easy`, `test`; extra suffixes are ignored). */
export function parseKey(key: string): { mode: string; amount: number | null; intensity: string | null } {
  const [mode, amount, intensity] = key.split('|');
  if (mode === 'test') return { mode, amount: null, intensity: null };
  const n = Number(amount);
  return { mode: mode || 'time', amount: Number.isFinite(n) && amount ? Math.round(n) : null, intensity: intensity || null };
}

const round = (x: number | null | undefined) => (x == null || !Number.isFinite(x) ? null : Math.round(x));
const numAt = (row: unknown[], i: number) => (typeof row[i] === 'number' && Number.isFinite(row[i]) ? (row[i] as number) : null);

/** Build the columns from a payload. `finish` marks the final upload (status, end time). */
export function workoutWrite(p: WorkoutPayload, finish: boolean, now = new Date()): WorkoutWrite {
  const track = p.track ?? [];
  const strokeRows = p.strokeData ?? [];
  const watts = strokeRows.map((r) => numAt(r, 1)).filter((x): x is number => x != null);
  const spm = strokeRows.map((r) => numAt(r, 2)).filter((x): x is number => x != null && x > 0);
  const end = p.date ? new Date(p.date) : now;
  const start = p.startedAt ? new Date(p.startedAt) : new Date(end.getTime() - Math.round(p.secs) * 1000);
  const { mode, amount, intensity } = parseKey(p.key);
  const { track: _t, strokeData: _s, hr: _h, ...raw } = p;
  void _t; void _s; void _h;
  const hr = (p.hr ?? []).map((x) => x ?? 0);
  const hrValues = hr.filter((x) => x > 0);
  return {
    row: {
      clientId: p.id,
      status: finish ? 'finished' : 'active',
      startedAt: start,
      endedAt: finish ? end : null,
      key: p.key, mode, amount, intensity,
      label: p.label ?? null,
      complete: finish ? !!p.complete : false,
      refPower: round(p.ref),
      durationS: Math.round(p.secs),
      distanceM: Math.round(p.dist),
      strokes: p.strokes ?? strokeRows.length,
      avgWatts: round(p.avgP ?? (watts.length ? watts.reduce((a, b) => a + b, 0) / watts.length : null)),
      maxWatts: round(watts.length ? Math.max(...watts) : null),
      avgSpm: spm.length ? Math.round((10 * spm.reduce((a, b) => a + b, 0)) / spm.length) / 10 : null,
      kcal: round(p.kcal),
      avgHr: round(p.avgHr ?? (hrValues.length ? hrValues.reduce((a, b) => a + b, 0) / hrValues.length : null)),
      maxHr: round(p.maxHr ?? (hrValues.length ? Math.max(...hrValues) : null)),
      quality: round(p.quality),
      points: round(p.score),
      inZone: round(p.inZone),
      trackPoints: track.length,
      technique: p.technique ?? null,
      drills: p.drills ?? null,
      plan: p.plan ?? null,
      segments: p.segments ?? null,
      source: p.source ?? null,
      raw,
    },
    series: { t: track.map((x) => x[0]), dist: track.map((x) => x[1]), hr },
    strokeRows,
  };
}

/** Workout summary as the API returns it (list, export). */
export interface WorkoutSummary {
  id: string;
  status: string;
  startedAt: string;
  endedAt: string | null;
  key: string;
  mode: string;
  label: string | null;
  complete: boolean;
  durationS: number;
  distanceM: number;
  strokes: number;
  avgWatts: number | null;
  maxWatts: number | null;
  avgSpm: number | null;
  kcal: number | null;
  avgHr: number | null;
  maxHr: number | null;
  quality: number | null;
  points: number | null;
  inZone: number | null;
  technique: string | null;
}

export interface WorkoutDetail extends WorkoutSummary {
  track: [number, number][];
  hr: number[];
  strokeData: unknown[][];
  drills: unknown[] | null;
  segments: unknown;
}

export const toSummary = (r: WorkoutRow): WorkoutSummary => ({
  id: r.clientId, status: r.status, startedAt: r.startedAt.toISOString(), endedAt: r.endedAt?.toISOString() ?? null,
  key: r.key, mode: r.mode, label: r.label, complete: r.complete, durationS: r.durationS, distanceM: r.distanceM,
  strokes: r.strokes, avgWatts: r.avgWatts, maxWatts: r.maxWatts, avgSpm: r.avgSpm, kcal: r.kcal, avgHr: r.avgHr,
  maxHr: r.maxHr, quality: r.quality, points: r.points, inZone: r.inZone, technique: r.technique,
});

/** Typed columns of a step test. */
export interface TestRow {
  clientId: string;
  date: Date;
  map: number;
  ftp: number;
  ref: number;
  steps: number;
  peak: number | null;
  maxSpm: number | null;
  maxHr: number | null;
  thresholdHr: number | null;
  raw: Record<string, unknown>;
}

export const testClientId = (t: Pick<TestPayload, 'date'>) => `test-${t.date}`;

export const testRow = (t: TestPayload): TestRow => ({
  clientId: testClientId(t), date: new Date(t.date), map: Math.round(t.map), ftp: Math.round(t.ftp), ref: Math.round(t.ref),
  steps: t.done, peak: t.peak ?? null, maxSpm: t.maxSpm ?? null, maxHr: round(t.maxHr), thresholdHr: round(t.thresholdHr), raw: t,
});

/** Step test as the API returns it (same shape as `StoredTest` in the browser). */
export interface TestSummary { id: string; date: string; map: number; ftp: number; ref: number; done: number; peak: number; maxSpm: number; maxHr: number | null }
export const toTestSummary = (t: TestRow): TestSummary => ({
  id: t.clientId, date: t.date.toISOString(), map: t.map, ftp: t.ftp, ref: t.ref, done: t.steps, peak: t.peak ?? 0, maxSpm: t.maxSpm ?? 0, maxHr: t.maxHr,
});
