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
  /** highest heart rate up to a minute after the last step (bpm), null without a strap */
  maxHr?: number | null;
  /** heart rate at the threshold power (ftp), from the completed steps (bpm) */
  thresholdHr?: number | null;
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

/** Heart rate of a test: maximum up to a minute after the last step, and the heart rate at the threshold power,
 *  interpolated between the completed steps (average of each step's last 20 s). Null without heart-rate data. */
export function testHr(plan: Plan, failT: number, ftp: number, log: { t: number; hr: number | null }[]):
  { maxHr: number | null; thresholdHr: number | null } {
  const valid = log.filter((x): x is { t: number; hr: number } => typeof x.hr === 'number' && x.hr > 0);
  const upTo = valid.filter((x) => x.t <= failT + 60);
  const maxHr = upTo.length ? Math.round(Math.max(...upTo.map((x) => x.hr))) : null;
  const pts: [number, number][] = [];
  for (const s of plan.segs) {
    if (s.kind !== 'step' || s.start + s.dur > failT) continue;
    const end = s.start + s.dur, xs = valid.filter((x) => x.t >= end - 20 && x.t < end);
    if (xs.length) pts.push([s.watt, xs.reduce((a, x) => a + x.hr, 0) / xs.length]);
  }
  let thresholdHr: number | null = null;
  if (pts.length) {
    const i = pts.findIndex(([w]) => w >= ftp);
    if (i < 0) thresholdHr = pts[pts.length - 1][1];
    else if (i === 0) thresholdHr = pts[0][1];
    else { const [w0, h0] = pts[i - 1], [w1, h1] = pts[i]; thresholdHr = h0 + ((h1 - h0) * (ftp - w0)) / Math.max(1, w1 - w0); }
    thresholdHr = Math.round(thresholdHr);
  }
  return { maxHr, thresholdHr };
}

/** Where the test should end: the step at which the expected maximum power (last test, otherwise ≈ steady power
 *  / 0.72) is reached. Shown to the rower, so the test is not open-ended. */
export function testGoal(test: { start: number; inc: number }, expectedMap: number): { step: number; watt: number } {
  const step = Math.max(1, Math.ceil((expectedMap - test.start) / test.inc) + 1);
  return { step, watt: test.start + (step - 1) * test.inc };
}
