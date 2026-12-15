/** Best-run selection for the ghost boat and personal bests. Pure, so the browser (localStorage) and the
 *  server (database) pick the same run. */

export interface BestCandidate {
  key: string;
  complete: boolean;
  secs: number;
  dist: number;
  /** number of track points; the ghost boat needs more than 2 */
  trackPoints: number;
}

export const isBestEligible = (key: string, r: BestCandidate) => r.key === key && r.complete && r.trackPoints > 2;

/** Negative when `a` is better: distance workouts by time, all others by distance. */
export const compareRuns = (key: string, a: Pick<BestCandidate, 'secs' | 'dist'>, b: Pick<BestCandidate, 'secs' | 'dist'>) =>
  key.startsWith('dist') ? a.secs - b.secs : b.dist - a.dist;

/** The best eligible run for `key`. On a tie the earlier entry in `runs` wins (lists are newest first). */
export function pickBest<T>(key: string, runs: T[], view: (r: T) => BestCandidate): T | null {
  let best: T | null = null;
  let bestView: BestCandidate | null = null;
  for (const r of runs) {
    const v = view(r);
    if (!isBestEligible(key, v)) continue;
    if (!bestView || compareRuns(key, v, bestView) < 0) { best = r; bestView = v; }
  }
  return best;
}
