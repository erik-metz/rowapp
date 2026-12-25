/** Target zones during the workout and training zones from the step test. Behaviour as in prototype/app.js, except that
 *  a sprint has no upper limit for the stroke rate. */
import type { Messages } from '../i18n/locales/en';
import type { Segment } from './plan';

export type PowerZone = 'low' | 'ok' | 'high';
export type RateZone = 'low' | 'ok' | 'high';

/** Is the rower on target? Warm-up/cool-down are guide values and generous (no "more pressure", stroke rate ±4).
 *  In a sprint more is always fine, in watts and in stroke rate: the target is the minimum. */
export function computeZone(seg: Pick<Segment, 'kind' | 'watt' | 'spm'>, pSmooth: number, spm: number): { pz: PowerZone; sz: RateZone } {
  const hardSeg = ['sprint', 'work', 'step'].includes(seg.kind);
  const pr = seg.watt ? pSmooth / seg.watt : 1;
  const easy = ['warm', 'cool'].includes(seg.kind); // warm-up/cool-down: guide values, no pressure
  const pz: PowerZone = easy ? (pr > 1.35 ? 'high' : 'ok') : pr < 0.9 ? 'low' : pr > 1.25 && !hardSeg ? 'high' : 'ok';
  const tol = easy ? 4 : 2;
  const sz: RateZone = spm < seg.spm - tol ? (easy ? 'ok' : 'low') : spm > seg.spm + tol && seg.kind !== 'sprint' ? 'high' : 'ok';
  return { pz, sz };
}

/** Training zones in % of maximum power (MAP) from the step test: [number, from, to]. Names: `Messages['zones'].list`. */
export const ZONES: [number, number, number][] = [
  [1, 0, 0.5],
  [2, 0.5, 0.65],
  [3, 0.65, 0.75],
  [4, 0.75, 0.85],
  [5, 0.85, 1.0],
  [6, 1.0, 1.5],
];

/** Watt range per training zone, as in the prototype's result table. */
export function zoneWattText(map: number, [n, a, b]: (typeof ZONES)[number], m: Messages): string {
  return n === 1 ? m.zones.upTo(Math.round(map * b)) : n === 6 ? m.zones.over(Math.round(map * a)) : Math.round(map * a) + '–' + Math.round(map * b) + ' W';
}
