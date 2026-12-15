/** Drill selection (Plan 10, "Random" mode): random with variety.
 *  score = freshness × variety × random(0.8–1.2); unfit drills score 0.
 *  - never the same drill twice in a row, and not twice in one session while others are left
 *  - least-recently-used first (drill log in localStorage)
 *  - category rotation: the previous drill's category only scores 0.3 */
import { DRILLS, type Drill, type DrillCategory, type DrillId, type DrillLevel, type DrillPhase, type Requirement } from './catalog';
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
  const fit = pool.filter((d) => eligible(d, c));
  if (!fit.length) return null;
  const prev = c.session.length ? c.session[c.session.length - 1] : null;
  const prevCat: DrillCategory | null = prev ? pool.find((d) => d.id === prev)?.category ?? null : null;
  const unused = fit.filter((d) => !c.session.includes(d.id));
  const candidates = unused.length ? unused : fit.filter((d) => d.id !== prev);
  if (!candidates.length) return null; // only the previous drill fits: skip rather than repeat
  let best: Drill | null = null, bestScore = -1;
  for (const d of candidates) {
    const score = freshness(d.id, c.log, c.now) * (d.category === prevCat ? 0.3 : 1) * (0.8 + 0.4 * c.random());
    if (score > bestScore) { best = d; bestScore = score; }
  }
  return best;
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
