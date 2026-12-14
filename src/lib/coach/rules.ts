/** Regeln des Sprach-Coachs: höchstens alle 20 s ein Hinweis, nur bei wiederkehrenden Themen.
 *  Verhalten unverändert aus prototype/app.js (game.coach). */
import type { Segment } from '../training/plan';
import type { PowerZone, RateZone } from '../training/zones';
import { PHRASES, type CoachStyle, type IssueKey } from './phrases';

export interface RecentStroke {
  pz: PowerZone;
  sz: RateZone;
  issues: IssueKey[] | null;
  q: number | null;
  rushed: boolean;
}
export interface CueState {
  /** Zeitpunkt (ms) der letzten Ansage */
  at: number;
  key: string | null;
  /** wie oft welcher Hinweis schon kam (für das Abwechseln der Sätze) */
  n: Record<string, number>;
  goodAt: number;
}

/** Hinweise, die nach „mehr Kraft“ klingen: nicht im Warm-up/Cooldown und nicht, wenn die Leistung schon im Ziel ist. */
export const PRESSURE: IssueKey[] = ['startSlow', 'latePeak', 'armsEarly', 'earlyDrop'];

/** Nächsten Coach-Hinweis bestimmen (oder null). Zählt `cue.n` hoch und setzt bei Lob `cue.goodAt` – wie der Prototyp. */
export function pickCoachHint(recent: RecentStroke[], seg: Segment, cue: CueState, t: number, style: CoachStyle): { key: string; text: string } | null {
  const c = cue, r = recent.slice(-5);
  if (r.length < 4 || t - c.at < 20000) return null;
  const count = (f: (x: RecentStroke) => boolean) => r.filter(f).length;
  const pick = (key: string, list: string[]) => { c.n[key] = (c.n[key] || 0) + 1; return list[(c.n[key] - 1) % list.length]; };
  let key: string | null = null, text: string | null = null;
  // Warm-up/Cooldown: kein Antreiben, nur ruhige Hinweise – und immer im freundlichen Ton
  const easy = ['warm', 'cool'].includes(seg.kind);
  const ph = easy ? PHRASES.nett : PHRASES[style || 'nett'];
  // 1. Zielbereich
  if (!easy && count((x) => x.pz === 'low') >= 4) { key = 'pLow'; text = pick(key, ph.pLow(seg)); }
  else if (!easy && count((x) => x.sz === 'low') >= 4) { key = 'sLow'; text = pick(key, ph.sLow(seg)); }
  else if (count((x) => x.sz === 'high') >= 4) { key = 'sHigh'; text = pick(key, easy ? [`Ganz ruhig, kein Stress. Zugrate etwa ${seg.spm}.`] : ph.sHigh(seg)); }
  else if (count((x) => x.pz === 'high') >= 4) { key = 'pHigh'; text = pick(key, easy ? [seg.kind === 'warm' ? 'Langsam anfangen. Das ist noch das Warm-up.' : 'Locker ausrudern, nicht mehr drücken.'] : ph.pHigh(seg)); }
  // 2. Technik
  if (!key) {
    const cnt: Partial<Record<IssueKey, number>> = {};
    r.forEach((x) => { (x.issues || []).forEach((k) => (cnt[k] = (cnt[k] || 0) + 1)); if (x.rushed) cnt.rushed = (cnt.rushed || 0) + 1; });
    const powerOk = r.filter((x) => x.pz !== 'low').length >= 4;
    if (easy || powerOk) PRESSURE.forEach((k) => delete cnt[k]);
    const top = (Object.entries(cnt) as [IssueKey, number][]).sort((p, q) => q[1] - p[1])[0];
    if (top && top[1] >= 3) { key = top[0]; text = pick(key, ph.issue(top[0])); }
  }
  // 3. Lob
  if (!key) {
    const qs = r.map((x) => x.q).filter((x): x is number => x != null);
    if (qs.length >= 4 && qs.every((x) => x >= 85) && r.every((x) => x.pz === 'ok') && t - c.goodAt > 120000) {
      key = 'good'; text = pick(key, ph.good()); c.goodAt = t;
    }
  }
  return key && text != null ? { key, text } : null;
}
