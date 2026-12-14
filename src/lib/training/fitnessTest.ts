/** Step-test evaluation. Behaviour unchanged from prototype/app.js (game.finishTest). */
import type { Plan } from './plan';

export interface TestResult {
  /** maximum aerobic power: last full step + share of the step that was started */
  map: number;
  /** full steps */
  done: number;
  peak: number;
  maxSpm: number;
  /** estimated threshold ≈ 75 % MAP */
  ftp: number;
  /** suggested steady power (72 % MAP, rounded to 5 W) */
  ref: number;
}

/** failT = workout time (s) from which the step was no longer held. Less than one full minute of test: null. */
export function evaluateTest(plan: Plan, failT: number, strokeLog: { p: number; spm: number }[]): TestResult | null {
  const { start, inc } = plan.test!;
  const steps = plan.segs.filter((s) => s.kind === 'step');
  const first = steps[0].start;
  const tIn = Math.max(0, failT - first);
  const done = Math.floor(tIn / 60);
  // maximum aerobic power (MAP): last full step + share of the step that was started
  const map = done === 0 ? Math.round(start * (tIn / 60)) : Math.round(start + (done - 1) * inc + ((tIn % 60) / 60) * inc);
  const peak = Math.max(0, ...strokeLog.map((x) => x.p));
  const maxSpm = Math.max(0, ...strokeLog.map((x) => x.spm));
  return tIn < 60 ? null : { map, done, peak, maxSpm, ftp: Math.round(map * 0.75), ref: Math.round((map * 0.72) / 5) * 5 };
}
