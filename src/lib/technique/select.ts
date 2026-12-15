/** Drill selection (Plan 10.1 "Random", 10.3 "By need", 10.4 "Choose myself").
 *  score = need × freshness × variety × random(0.8–1.2); unfit drills score 0.
 *  - never the same drill twice in a row, and not twice in one session while others are left
 *  - least-recently-used first (drill log in localStorage)
 *  - category rotation: the previous drill's category only scores 0.3
 *  - by need: drills for the issues seen in the recent strokes and the last sessions score higher
 *  - choose myself: only the chosen drills, in order of freshness */
import { DRILLS, type Drill, type DrillCategory, type DrillId, type DrillLevel, type DrillPhase, type Requirement } from './catalog';
import { ISSUE_KEYS, type IssueKey } from '../coach/phrases';
import { store } from '../store';

/** Last time (ms since epoch) each drill was done. */
export type DrillLog = Partial<Record<DrillId, number>>;

export interface SelectContext {
  phase: DrillPhase;
  level: DrillLevel;
  optIn: boolean;
  caps: Set<Requirement>;
  log: DrillLog;
  /** drills already chosen in this session, in order */
  session: DrillId[];
  now: number;
  random: () => number;
  /** by need: share of strokes (0–1) that showed each issue */
  need?: IssueRates;
  /** choose myself: only these drills */
  chosen?: DrillId[];
}

/** Share of strokes with each issue (0–1). */
export type IssueRates = Partial<Record<IssueKey, number>>;

/** Issue → drills that work on it first (Plan 10, "Selection algorithm"). Other drills listing the issue in their
 *  `issues` count half. */
export const ISSUE_DRILLS: Record<IssueKey, DrillId[]> = {
  startSlow: ['quick-catch', 'catch-pause', 'push-the-floor'],
  latePeak: ['legs-only', 'hang', 'legs-first-10', 'push-the-floor'],
  armsEarly: ['legs-only', 'hang', 'legs-first-10'],
  earlyDrop: ['hold-body-angle', 'legs-body'],
  dip: ['connected-drive', 'half-slide-pause'],
  abruptEnd: ['draw-through', 'finish-pause'],
  jagged: ['smooth-pressure', 'listen-water', 'consistency'],
  rushed: ['ratio-1-2', 'hands-away-pause', 'slow-slide'],
};
/** how much a fully dominant issue (every stroke) multiplies a matching drill's score */
const NEED_GAIN = 6;
/** issues on fewer strokes than this are noise */
const NEED_MIN_RATE = 0.15;

/** need = 1 + weight of the matching issues (only issues above the noise floor). */
export function needScore(d: Drill, need: IssueRates | undefined): number {
  if (!need) return 1;
  let w = 0;
  for (const k of ISSUE_KEYS) {
    const r = need[k] ?? 0;
    if (r < NEED_MIN_RATE) continue;
    if (ISSUE_DRILLS[k].includes(d.id)) w += r;
    else if (d.issues.includes(k)) w += r / 2;
  }
  return 1 + NEED_GAIN * w;
}

/** One analysed stroke: its force-curve issues (null = no curve) and drive/recovery time. */
export interface IssueStroke { is: IssueKey[] | null; dr: number; rc: number }
/** same rule as the live coach: recovery shorter than 1.4 × drive = rushed */
const isRushed = (x: IssueStroke) => x.dr > 0 && x.rc > 0 && x.rc < 1.4 * x.dr;

/** Issue rates of a list of strokes (curve issues over the strokes with curves, `rushed` over the timed strokes). */
export function issueRates(strokes: IssueStroke[]): IssueRates {
  const out: IssueRates = {};
  const curves = strokes.filter((x) => x.is);
  for (const x of curves) for (const k of x.is!) out[k] = (out[k] ?? 0) + 1;
  for (const k of Object.keys(out) as IssueKey[]) out[k] = out[k]! / curves.length;
  const timed = strokes.filter((x) => x.dr > 0 && x.rc > 0);
  if (timed.length) {
    const r = timed.filter(isRushed).length / timed.length;
    if (r > 0) out.rushed = r;
  }
  return out;
}

/** Combine the current session (weight 2) and the history (weight 1); either may be empty. */
export function mergeRates(session: IssueRates, past: IssueRates): IssueRates {
  const out: IssueRates = {};
  for (const k of ISSUE_KEYS) {
    const a = session[k], b = past[k];
    if (a == null && b == null) continue;
    out[k] = a != null && b != null ? (2 * a + b) / 3 : (a ?? b)!;
  }
  return out;
}

/** Stroke rows of saved runs (`HistoryRun.strokeData`: … drive s [4], recovery s [5], …, issues [8]) → strokes. */
export function strokesFromRows(rows: unknown[][]): IssueStroke[] {
  return rows.map((r) => ({
    is: Array.isArray(r[8]) ? (r[8] as unknown[]).filter((k): k is IssueKey => ISSUE_KEYS.includes(k as IssueKey)) : null,
    dr: typeof r[4] === 'number' ? r[4] : 0,
    rc: typeof r[5] === 'number' ? r[5] : 0,
  }));
}

const DAY = 86_400_000;

/** Can this drill run here at all? */
export function eligible(d: Drill, c: Pick<SelectContext, 'phase' | 'level' | 'optIn' | 'caps'>): boolean {
  if (d.stepOnly || !d.phases.includes(c.phase)) return false;
  if (d.level === 'advanced' && c.level !== 'advanced') return false;
  if (d.optIn && !(c.optIn && c.level === 'advanced')) return false;
  return (d.requires ?? []).every((r) => c.caps.has(r));
}

/** grows with the time since the drill was last done; never done = 3 */
export function freshness(id: DrillId, log: DrillLog, now: number): number {
  const at = log[id];
  if (at == null) return 3;
  return 0.2 + Math.min(14, Math.max(0, (now - at) / DAY)) / 5;
}

export function pickDrill(c: SelectContext, pool: Drill[] = DRILLS): Drill | null {
  const choose = !!c.chosen?.length;
  const fit = pool.filter((d) => eligible(d, c) && (!choose || c.chosen!.includes(d.id)));
  if (!fit.length) return null;
  const prev = c.session.length ? c.session[c.session.length - 1] : null;
  const prevCat: DrillCategory | null = prev ? pool.find((d) => d.id === prev)?.category ?? null : null;
  const unused = fit.filter((d) => !c.session.includes(d.id));
  // choose myself: rotate through the chosen drills (the least recently done in this session comes back first)
  const candidates = unused.length ? unused : choose ? rotation(fit, c.session) : fit.filter((d) => d.id !== prev);
  if (!candidates.length) return null; // only the previous drill fits: skip rather than repeat
  let best: Drill | null = null, bestScore = -1;
  for (const d of candidates) {
    // the rower's own choice: freshness only (no category rotation, no randomness)
    const score = choose
      ? freshness(d.id, c.log, c.now) - c.chosen!.indexOf(d.id) * 1e-6
      : needScore(d, c.need) * freshness(d.id, c.log, c.now) * (d.category === prevCat ? 0.3 : 1) * (0.8 + 0.4 * c.random());
    if (score > bestScore) { best = d; bestScore = score; }
  }
  return best;
}

/** All chosen drills used in this session: the one done longest ago comes next (never the previous one). */
function rotation(fit: Drill[], session: DrillId[]): Drill[] {
  const prev = session[session.length - 1];
  const last = (d: Drill) => session.lastIndexOf(d.id);
  const rest = fit.filter((d) => d.id !== prev).sort((a, b) => last(a) - last(b));
  return rest.slice(0, 1);
}

/** "By need" from the history: issue rates over the last `n` saved runs that have stroke data. */
export function pastIssueRates(runs: { strokeData?: unknown[][] }[], n = 3): IssueRates {
  const rows = runs.filter((r) => r.strokeData?.length).slice(0, n).flatMap((r) => r.strokeData!);
  return rows.length ? issueRates(strokesFromRows(rows)) : {};
}

export const loadDrillLog = (): DrillLog => store.get<DrillLog>('drillLog', {});
export function recordDrill(id: DrillId, at: number) {
  const log = loadDrillLog();
  log[id] = at;
  store.set('drillLog', log);
}

/** Deterministic random numbers for tests (and reproducible sessions). */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
