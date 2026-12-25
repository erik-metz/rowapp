/** Rules of the voice coach: at most one hint every 20 s, only for recurring issues.
 *  Behaviour as in prototype/app.js (game.coach), except that sprints and test steps get no technique hints;
 *  the texts come from the active language. */
import type { Segment } from '../training/plan';
import type { PowerZone, RateZone } from '../training/zones';
import type { CoachStyle, CoachTexts, IssueKey } from './phrases';

export interface RecentStroke {
  pz: PowerZone;
  sz: RateZone;
  issues: IssueKey[] | null;
  q: number | null;
  rushed: boolean;
}
export interface CueState {
  /** time (ms) of the last announcement */
  at: number;
  key: string | null;
  /** how often each hint was given (to alternate the phrases) */
  n: Record<string, number>;
  goodAt: number;
}

/** No comments on the stroke here: a sprint or a test step is about holding the power, and warm-up and cool-down are
 *  for rowing easy. Power and stroke-rate hints still come. */
export const NO_TECHNIQUE: Segment['kind'][] = ['sprint', 'step', 'warm', 'cool'];

/** Hints that sound like "more force": not when the power is already on target. */
export const PRESSURE: IssueKey[] = ['startSlow', 'latePeak', 'armsEarly', 'earlyDrop'];

/** Pick the next coach hint (or null). Increments `cue.n` and sets `cue.goodAt` on praise – like the prototype. */
export function pickCoachHint(recent: RecentStroke[], seg: Segment, cue: CueState, t: number, style: CoachStyle, coach: CoachTexts): { key: string; text: string } | null {
  const c = cue, r = recent.slice(-5);
  if (r.length < 4 || t - c.at < 20000) return null;
  const count = (f: (x: RecentStroke) => boolean) => r.filter(f).length;
  const pick = (key: string, list: string[]) => { c.n[key] = (c.n[key] || 0) + 1; return list[(c.n[key] - 1) % list.length]; };
  let key: string | null = null, text: string | null = null;
  // warm-up/cool-down: no pushing and no technique, only calm hints – and always in the friendly tone
  const easy = ['warm', 'cool'].includes(seg.kind);
  const ph = easy ? coach.friendly : coach[style || 'friendly'];
  // 1. target zone
  if (!easy && count((x) => x.pz === 'low') >= 4) { key = 'pLow'; text = pick(key, ph.pLow(seg)); }
  else if (!easy && count((x) => x.sz === 'low') >= 4) { key = 'sLow'; text = pick(key, ph.sLow(seg)); }
  else if (count((x) => x.sz === 'high') >= 4) { key = 'sHigh'; text = pick(key, easy ? [coach.easy.sHigh(seg)] : ph.sHigh(seg)); }
  else if (count((x) => x.pz === 'high') >= 4) { key = 'pHigh'; text = pick(key, easy ? [coach.easy.pHigh(seg)] : ph.pHigh(seg)); }
  // 2. technique (not while going flat out)
  if (!key && !NO_TECHNIQUE.includes(seg.kind)) {
    const cnt: Partial<Record<IssueKey, number>> = {};
    r.forEach((x) => { (x.issues || []).forEach((k) => (cnt[k] = (cnt[k] || 0) + 1)); if (x.rushed) cnt.rushed = (cnt.rushed || 0) + 1; });
    const powerOk = r.filter((x) => x.pz !== 'low').length >= 4;
    if (powerOk) PRESSURE.forEach((k) => delete cnt[k]);
    const top = (Object.entries(cnt) as [IssueKey, number][]).sort((p, q) => q[1] - p[1])[0];
    if (top && top[1] >= 3) { key = top[0]; text = pick(key, ph.issue(top[0])); }
  }
  // 3. praise
  if (!key && !easy) {
    const qs = r.map((x) => x.q).filter((x): x is number => x != null);
    if (qs.length >= 4 && qs.every((x) => x >= 85) && r.every((x) => x.pz === 'ok') && t - c.goodAt > 120000) {
      key = 'good'; text = pick(key, ph.good()); c.goodAt = t;
    }
  }
  return key && text != null ? { key, text } : null;
}
