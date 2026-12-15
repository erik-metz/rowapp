/** Drill checks (Plan 10.5): measure a finished drill from the strokes rowed during it. Pure – the game collects the
 *  samples, this decides "good" or "practise again" and the points. Thresholds are first guesses, to be tuned with
 *  real strokes (Plan 8). */
import type { IssueKey } from '../coach/phrases';
import { drillById, type CheckKind, type DrillId } from './catalog';

/** One stroke during a drill, with the targets that applied to it. */
export interface DrillSample {
  /** power (W), stroke rate, drive and recovery time (s) */
  p: number; spm: number; dr: number; rc: number;
  /** force-curve issues, null without a (fresh) force curve */
  is: IssueKey[] | null;
  /** target power and stroke rate during this stroke */
  tw: number; ts: number;
}

export interface CheckResult {
  kind: CheckKind;
  ok: boolean;
  /** the measured value: pause = recovery s, ratio = recovery ÷ drive, rate = average stroke rate,
   *  power = average W, consistency = spread in %, rising = increase in %, curve = clean strokes in % */
  value: number;
}

/** Points for a finished drill, and extra points when its check is met. */
export const DRILL_BONUS = 25;
export const DRILL_CHECK_BONUS = 25;

/** too few strokes to judge */
const MIN_SAMPLES = 4;
/** a pause drill must lengthen the recovery by at least this much (s) */
const PAUSE_GAIN = 0.5;
/** without strokes before the drill: recovery at least this many times the drive */
const PAUSE_RATIO = 2.2;
const RATE_TOL = 1.5;
const RATE_SHARE = 0.7;
const POWER_SHARE = 0.95;
const CURVE_SHARE = 0.7;

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const r1 = (x: number) => Math.round(x * 10) / 10;

/** Average recovery time of the strokes before a drill (the baseline for pause drills), or null. */
export function baselineRecovery(rc: number[]): number | null {
  const xs = rc.filter((x) => x > 0);
  return xs.length >= 3 ? mean(xs) : null;
}

/** Measure a drill; null for feel drills, too few strokes, or a curve check without force curves. */
export function checkDrill(id: DrillId, samples: DrillSample[], baseRc: number | null = null): CheckResult | null {
  const c = drillById(id).check;
  if (!c) return null;
  const s = samples.filter((x) => x.p > 0 || x.spm > 0);
  if (s.length < MIN_SAMPLES) return null;
  const timed = s.filter((x) => x.dr > 0 && x.rc > 0);
  switch (c.kind) {
    case 'pause': {
      if (timed.length < MIN_SAMPLES) return null;
      const rc = mean(timed.map((x) => x.rc));
      const ok = baseRc != null ? rc >= baseRc + PAUSE_GAIN : rc >= PAUSE_RATIO * mean(timed.map((x) => x.dr));
      return { kind: 'pause', ok, value: r1(rc) };
    }
    case 'ratio': {
      if (timed.length < MIN_SAMPLES) return null;
      const ratio = mean(timed.map((x) => x.rc / x.dr));
      return { kind: 'ratio', ok: ratio >= (c.min ?? 2), value: r1(ratio) };
    }
    case 'rate': {
      const hit = s.filter((x) => Math.abs(x.spm - x.ts) <= RATE_TOL).length / s.length;
      return { kind: 'rate', ok: hit >= RATE_SHARE, value: r1(mean(s.map((x) => x.spm))) };
    }
    case 'power': {
      const p = mean(s.map((x) => x.p)), target = mean(s.map((x) => x.tw));
      return { kind: 'power', ok: p >= POWER_SHARE * target, value: Math.round(p) };
    }
    case 'consistency': {
      const ps = s.map((x) => x.p), m = mean(ps);
      if (m <= 0) return null;
      const cv = Math.sqrt(mean(ps.map((x) => (x - m) ** 2))) / m;
      return { kind: 'consistency', ok: cv <= (c.max ?? 0.06), value: Math.round(cv * 100) };
    }
    case 'rising': {
      const third = Math.max(1, Math.floor(s.length / 3));
      const first = mean(s.slice(0, third).map((x) => x.p)), last = mean(s.slice(-third).map((x) => x.p));
      if (first <= 0) return null;
      const gain = last / first;
      return { kind: 'rising', ok: gain >= (c.min ?? 1.25), value: Math.round((gain - 1) * 100) };
    }
    case 'curve': {
      const curves = s.filter((x) => x.is != null);
      if (curves.length < Math.max(MIN_SAMPLES, s.length / 2)) return null; // no force curves: feel only
      const issues = drillById(id).issues;
      const clean = curves.filter((x) => !x.is!.some((k) => issues.includes(k))).length / curves.length;
      return { kind: 'curve', ok: clean >= CURVE_SHARE, value: Math.round(clean * 100) };
    }
  }
}

/** Points for a finished drill with this result. */
export const drillPoints = (r: CheckResult | null) => DRILL_BONUS + (r?.ok ? DRILL_CHECK_BONUS : 0);
