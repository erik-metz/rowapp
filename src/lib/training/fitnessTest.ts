/** Stufentest-Auswertung. Verhalten unverändert aus prototype/app.js (game.finishTest). */
import type { Plan } from './plan';

export interface TestResult {
  /** Maximalleistung: letzte volle Stufe + Anteil der angefangenen Stufe */
  map: number;
  /** volle Stufen */
  done: number;
  peak: number;
  maxSpm: number;
  /** geschätzte Schwelle ≈ 75 % MAP */
  ftp: number;
  /** vorgeschlagene Dauerleistung (72 % MAP, auf 5 W gerundet) */
  ref: number;
}

/** failT = Trainingszeit (s), ab der die Stufe nicht mehr gehalten wurde. Unter einer vollen Minute Test: null. */
export function evaluateTest(plan: Plan, failT: number, strokeLog: { p: number; spm: number }[]): TestResult | null {
  const { start, inc } = plan.test!;
  const steps = plan.segs.filter((s) => s.kind === 'step');
  const first = steps[0].start;
  const tIn = Math.max(0, failT - first);
  const done = Math.floor(tIn / 60);
  // Maximalleistung (MAP): letzte volle Stufe + Anteil der angefangenen Stufe
  const map = done === 0 ? Math.round(start * (tIn / 60)) : Math.round(start + (done - 1) * inc + ((tIn % 60) / 60) * inc);
  const peak = Math.max(0, ...strokeLog.map((x) => x.p));
  const maxSpm = Math.max(0, ...strokeLog.map((x) => x.spm));
  return tIn < 60 ? null : { map, done, peak, maxSpm, ftp: Math.round(map * 0.75), ref: Math.round((map * 0.72) / 5) * 5 };
}
