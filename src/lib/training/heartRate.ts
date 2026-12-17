/** Heart-rate zones and summaries. Pure functions (no browser access), so they can be tested. */

/** Accepted range for a maximum heart rate entered by hand (bpm). */
export const HR_MAX_RANGE: [number, number] = [120, 230];

/** Maximum heart rate estimate by Tanaka et al. (2001): 208 − 0.7 × age. */
export function estimateMaxHr(birthYear: number, year: number = new Date().getFullYear()): number {
  return Math.round(208 - 0.7 * (year - birthYear));
}

export function validBirthYear(y: unknown, year: number = new Date().getFullYear()): y is number {
  return typeof y === 'number' && Number.isInteger(y) && y >= 1920 && y <= year - 5;
}
/** Accepted resting heart rate (bpm), as in the profile. */
export function validRestHr(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 25 && v <= 130;
}
export function validMaxHr(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= HR_MAX_RANGE[0] && v <= HR_MAX_RANGE[1];
}

/** `rest`: resting heart rate from the profile; with it the zones use the heart-rate reserve (Karvonen). */
export interface MaxHr { value: number; source: 'set' | 'estimated'; rest?: number }

/** Maximum heart rate from the settings: the value set by hand wins, otherwise the estimate from the birth year.
 *  null if neither is set (then only bpm are shown, without zones). */
export function maxHrFrom(s: { hrMax?: number | null; birthYear?: number | null; hrRest?: number | null }, year: number = new Date().getFullYear()): MaxHr | null {
  const max: MaxHr | null = validMaxHr(s.hrMax) ? { value: Math.round(s.hrMax), source: 'set' }
    : validBirthYear(s.birthYear, year) ? { value: estimateMaxHr(s.birthYear, year), source: 'estimated' } : null;
  if (max && validRestHr(s.hrRest) && s.hrRest < max.value - 30) max.rest = Math.round(s.hrRest);
  return max;
}

/** Five heart-rate zones: [number, from, to] as a share of the heart-rate reserve (maximum − resting, Karvonen) when the
 *  resting heart rate is known, else of the maximum. Names: `Messages['heartRate'].zones`.
 *  Why the reserve: with % of the maximum, zone 1 (50–60 %) starts at about 92 bpm for a maximum of 183, barely
 *  above a resting heart rate of 55, so easy rowing that is hard for the muscles sat in "zone 1" for a whole workout.
 *  The reserve puts the same zone at 119–132 bpm, in line with rowing's training bands (UT2 ≈ 55–70 % of the
 *  reserve, UT1 ≈ 70–80 %, AT ≈ 80–85 %; GB Rowing training matrix). */
export const HR_ZONES: [number, number, number][] = [
  [1, 0.5, 0.6],
  [2, 0.6, 0.7],
  [3, 0.7, 0.8],
  [4, 0.8, 0.9],
  [5, 0.9, 1.0],
];

/** Share of the zone scale a heart rate reaches: of the reserve with a resting heart rate, else of the maximum. */
export function hrFraction(bpm: number, max: number, rest?: number | null): number {
  return rest && rest > 0 && rest < max ? (bpm - rest) / (max - rest) : bpm / max;
}

/** Zone 1–5 for a heart rate, 0 below zone 1 (under 50 %); above the maximum counts as zone 5. */
export function hrZone(bpm: number, max: number, rest?: number | null): number {
  if (!(bpm > 0) || !(max > 0)) return 0;
  const f = hrFraction(bpm, max, rest);
  if (f < HR_ZONES[0][1]) return 0;
  for (const [n, , to] of HR_ZONES) if (f < to) return n;
  return HR_ZONES.length;
}

/** bpm range of a zone, e.g. "131–149". */
export function hrZoneRange(n: number, max: number, rest?: number | null): [number, number] {
  const z = HR_ZONES[n - 1], r = rest && rest > 0 && rest < max ? rest : 0;
  return [Math.round(r + (max - r) * z[1]), Math.round(r + (max - r) * z[2])];
}

export interface HrSummary { avg: number; max: number }

/** Average and maximum of the heart-rate values; null if there are none (no strap). */
export function hrSummary(values: (number | null | undefined)[]): HrSummary | null {
  const v = values.filter((x): x is number => typeof x === 'number' && x > 0);
  if (!v.length) return null;
  return { avg: Math.round(v.reduce((a, b) => a + b, 0) / v.length), max: Math.round(Math.max(...v)) };
}

/** Index of the heart rate in a stored `strokeData` row (appended last, so older rows simply lack it). */
export const STROKE_HR_INDEX = 9;

/** Heart rate of a stored stroke row, or null (older workouts and workouts without a strap). */
export function strokeRowHr(row: unknown[]): number | null {
  const v = row[STROKE_HR_INDEX];
  return typeof v === 'number' && v > 0 ? v : null;
}

/** Heart-rate summary of a stored workout: the saved fields, else computed from the stroke rows, else null (old entries). */
export function runHr(run: { avgHr?: number | null; maxHr?: number | null; strokeData?: unknown[][] }): HrSummary | null {
  if (typeof run.avgHr === 'number' && typeof run.maxHr === 'number') return { avg: run.avgHr, max: run.maxHr };
  return run.strokeData ? hrSummary(run.strokeData.map(strokeRowHr)) : null;
}
