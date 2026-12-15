/** Workout history, step tests and ghost boat – stored in the browser under `ruderspiel.history` / `ruderspiel.tests`. */
import { store } from '../store';
import type { TestResult } from './fitnessTest';

export interface HistoryRun {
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
}
export interface StoredTest extends TestResult { date: string }

export const history = (): HistoryRun[] => store.get('history', []);
export const tests = (): StoredTest[] => store.get('tests', []);

export function bestRun(key: string, runs: HistoryRun[] = history()): HistoryRun | null {
  const ok = runs.filter((r) => r.key === key && r.complete && r.track && r.track.length > 2);
  if (!ok.length) return null;
  return ok.sort((a, b) => (key.startsWith('dist') ? a.secs - b.secs : b.dist - a.dist))[0];
}

export function ghostDistAt(run: Pick<HistoryRun, 'track'>, t: number): number {
  const tr = run.track;
  if (t <= 0) return 0;
  for (let i = 1; i < tr.length; i++) {
    if (t <= tr[i][0]) { const [t0, d0] = tr[i - 1], [t1, d1] = tr[i]; return d0 + ((d1 - d0) * (t - t0)) / Math.max(0.01, t1 - t0); }
  }
  return tr[tr.length - 1][1];
}

export function saveTest(tr: TestResult) {
  const h = tests(); h.unshift({ date: new Date().toISOString(), ...tr }); store.set('tests', h.slice(0, 40));
}

export function saveRun(run: HistoryRun) {
  const h = history();
  h.unshift(run);
  // keep stroke data (~60 KB per workout) only for the last 10 workouts – browser storage is limited to ~5 MB
  h.forEach((x, i) => { if (i >= 10) delete x.strokeData; });
  store.set('history', h.slice(0, 60));
}
