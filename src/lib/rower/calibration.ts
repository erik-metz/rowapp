/** Calibration round (RowApp Sensor only). Pure helpers, tested:
 *  - spin-down: after the last stroke the flywheel coasts; 1/ω grows linearly with time, slope = k / I
 *    (the water drag, which changes with the fill level);
 *  - the board computer: its stroke count checks the stroke detection, its distance gives the inertia that would
 *    match it (distance ∝ I^⅓). That inertia is only offered: matching the console earlier gave 0.328, which read
 *    2–3× too little power (docs/training-load.md);
 *  - the stored result turns the machine profile into the one the engine uses. */
import { WP1000, type RowerProfile } from './engine';

export interface Calibration {
  /** kg·m²; unset = the profile's */
  inertia?: number;
  /** water drag k / I (1/s) from the last spin-down */
  dragRatio?: number;
  /** ISO date */
  at: string;
}

/** Strokes rowed in the calibration round. */
export const CAL_STROKES = 30;
/** Spin-down: intervals up to this (µs, ω ≈ 7 rad/s) are water drag; a full stop on the WP1000 gave r² 0.84 with
 *  everything up to 1 s, and 0.99 up to 0.25 s. */
export const SPIN_MAX_US = 250_000;
/** Spin-down: impulses skipped at its start (the regression window of the drive end). */
export const SPIN_SKIP = 6;
/** Accepted range of k / I (WP1000 recording: 0.016–0.018). */
export const DRAG_RATIO_RANGE: [number, number] = [0.006, 0.06];

/** k / I from the impulses of a spin-down (intervals in µs, from the end of the last stroke until the stop).
 *  Uses the coasting part at the end: growing intervals, until the flywheel gets too slow to measure.
 *  null when there are too few impulses or the points do not lie on a line. */
export function spinDownRatio(deltasUs: number[], impulsesPerRev = WP1000.impulsesPerRev): { ratio: number; r2: number; n: number } | null {
  // the coasting part: while the water still brakes (intervals under SPIN_MAX_US; slower, the bearing friction
  // takes over and 1/ω bends upwards), and back from there as long as the intervals keep growing (an extra stroke
  // before letting go is left out; 3 % noise allowed). The first impulses are still the end of the drive.
  let end = deltasUs.findIndex((d) => d > SPIN_MAX_US);
  if (end < 0) end = deltasUs.length;
  let i = end - 1;
  while (i > 0 && deltasUs[i - 1] <= deltasUs[i] * 1.03) i--;
  i = Math.min(end, i + SPIN_SKIP);
  const pts: { t: number; inv: number }[] = [];
  const step = (2 * Math.PI) / impulsesPerRev;
  let t = 0;
  for (; i < end; i++) {
    const dt = deltasUs[i] / 1e6;
    t += dt;
    pts.push({ t: t - dt / 2, inv: dt / step });
  }
  if (pts.length < 8) return null;
  const n = pts.length, mx = pts.reduce((a, p) => a + p.t, 0) / n, my = pts.reduce((a, p) => a + p.inv, 0) / n;
  let sxx = 0, sxy = 0, syy = 0;
  for (const p of pts) { sxx += (p.t - mx) ** 2; sxy += (p.t - mx) * (p.inv - my); syy += (p.inv - my) ** 2; }
  const ratio = sxy / sxx, r2 = (sxy * sxy) / (sxx * syy);
  if (!(r2 >= 0.9) || ratio < DRAG_RATIO_RANGE[0] || ratio > DRAG_RATIO_RANGE[1]) return null;
  return { ratio, r2, n };
}

/** Inertia at which RowApp's distance would equal the board computer's (distance ∝ I^⅓). */
export const consoleInertia = (inertia: number, rowAppM: number, consoleM: number) =>
  rowAppM > 0 && consoleM > 0 ? inertia * (consoleM / rowAppM) ** 3 : inertia;

/** Machine profile with a calibration applied. */
export function calibratedProfile(cal: Calibration | undefined, base: RowerProfile = WP1000): RowerProfile {
  const inertia = cal?.inertia && cal.inertia > 0 ? cal.inertia : base.inertia;
  const ratio = cal?.dragRatio ?? base.drag / base.inertia;
  return { ...base, inertia, drag: inertia * ratio, dragRange: [inertia * DRAG_RATIO_RANGE[0], inertia * DRAG_RATIO_RANGE[1]] };
}

/** Result of a round: what the board computer and RowApp counted. */
export interface CalResult {
  strokes: number; consoleStrokes: number | null;
  distance: number; consoleDistance: number | null;
  spin: { ratio: number; r2: number } | null;
  inertia: number;
  /** inertia that would match the board computer's distance, and the factor on the watts it would mean */
  matchInertia: number | null;
  powerFactor: number | null;
  /** stroke detection: |RowApp − console| ≤ 1 */
  strokesOk: boolean | null;
}

export function evaluateRound(r: { strokes: number; distance: number; spinDeltas: number[]; inertia: number; consoleStrokes: number | null; consoleDistance: number | null }): CalResult {
  const spin = spinDownRatio(r.spinDeltas);
  const matchInertia = r.consoleDistance ? consoleInertia(r.inertia, r.distance, r.consoleDistance) : null;
  return {
    strokes: r.strokes, consoleStrokes: r.consoleStrokes, distance: r.distance, consoleDistance: r.consoleDistance,
    spin: spin && { ratio: spin.ratio, r2: spin.r2 }, inertia: r.inertia,
    matchInertia, powerFactor: matchInertia ? matchInertia / r.inertia : null,
    strokesOk: r.consoleStrokes == null ? null : Math.abs(r.consoleStrokes - r.strokes) <= 1,
  };
}
