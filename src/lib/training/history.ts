/** Workout history, step tests and ghost boat – stored in the browser under `ruderspiel.history` / `ruderspiel.tests`. */
import { store } from '../store';
import type { TestResult } from './fitnessTest';
import { pickBest } from './best';
import type { DrillRecord } from './result';

export interface HistoryRun {
  /** client id (set since accounts were added; older runs use `localRunId`) */
  id?: string;
  /** start time (ISO), set since accounts were added */
  startedAt?: string;
  date: string;
  key: string;
  /** plan label in the language active when it was saved (display uses `runLabel`) */
  label: string;
  complete: boolean;
  secs: number;
  dist: number;
  avgP: number;
  score: number;
  quality: number | null;
  inZone: number;
  strokes: number;
  kcal: number;
  /** [time s, distance m] every 2 s */
  track: [number, number][];
  /** heart rate (bpm) average and maximum; missing in older entries and workouts without a strap */
  avgHr?: number;
  maxHr?: number;
  /** each row: [time s, watts, stroke rate, technique, drive s, recovery s, segment kind, force curve N (24 points), issues,
   *  heart rate bpm or null] – older rows end after the issues */
  strokeData?: unknown[][];
  /** technique drills done (Plan 10.5); missing without technique and in older entries */
  drills?: DrillRecord[];
}
export interface StoredTest extends TestResult { date: string }

export const history = (): HistoryRun[] => store.get('history', []);
export const tests = (): StoredTest[] => store.get('tests', []);

export function bestRun(key: string, runs: HistoryRun[] = history()): HistoryRun | null {
  return pickBest(key, runs, (r) => ({ key: r.key, complete: r.complete, secs: r.secs, dist: r.dist, trackPoints: r.track?.length ?? 0 }));
}

/** Stable id of a local run: its own id, or one derived from end time + plan key for runs saved before accounts. */
export const localRunId = (r: Pick<HistoryRun, 'id' | 'date' | 'key'>) => r.id ?? `local-${r.date}-${r.key}`;

export function ghostDistAt(run: Pick<HistoryRun, 'track'>, t: number): number {
  const tr = run.track;
  if (t <= 0) return 0;
  for (let i = 1; i < tr.length; i++) {
    if (t <= tr[i][0]) { const [t0, d0] = tr[i - 1], [t1, d1] = tr[i]; return d0 + ((d1 - d0) * (t - t0)) / Math.max(0.01, t1 - t0); }
  }
  return tr[tr.length - 1][1];
}

/** Simulated workouts (and their test result) are kept apart: never in the history, bests, ghost boat, tests or
 *  the account – only the last few, for checking the app. */
export interface SimRun extends HistoryRun { test?: TestResult }
export const simRuns = (): SimRun[] => store.get('simHistory', []);
export function saveSimRun(run: SimRun) {
  const h = simRuns(); h.unshift(run); store.set('simHistory', h.slice(0, 10));
}

export function saveTest(tr: TestResult) {
  const h = tests(); h.unshift({ date: new Date().toISOString(), ...tr }); store.set('tests', h.slice(0, 40));
}

/** Replace the local lists (used when runs or tests are deleted on the history page). */
export const setHistory = (h: HistoryRun[]) => store.set('history', h);
export const setTests = (t: StoredTest[]) => store.set('tests', t);

export function saveRun(run: HistoryRun) {
  const h = history();
  h.unshift(run);
  // keep stroke data (~60 KB per workout) only for the last 10 workouts – browser storage is limited to ~5 MB
  h.forEach((x, i) => { if (i >= 10) delete x.strokeData; });
  store.set('history', h.slice(0, 60));
}
