/** Zielbereiche im Training und Trainingsbereiche aus dem Stufentest. Verhalten unverändert aus prototype/app.js. */
import type { Segment } from './plan';

export type PowerZone = 'low' | 'ok' | 'high';
export type RateZone = 'low' | 'ok' | 'high';

/** Liegt der Ruderer im Ziel? Warm-up/Cooldown sind Richtwerte und großzügig (kein „mehr Druck“, Zugrate ±4). */
export function computeZone(seg: Pick<Segment, 'kind' | 'watt' | 'spm'>, pSmooth: number, spm: number): { pz: PowerZone; sz: RateZone } {
  const hardSeg = ['sprint', 'work', 'step'].includes(seg.kind);
  const pr = seg.watt ? pSmooth / seg.watt : 1;
  const easy = ['warm', 'cool'].includes(seg.kind); // Warm-up/Cooldown: Richtwerte, kein Druck
  const pz: PowerZone = easy ? (pr > 1.35 ? 'high' : 'ok') : pr < 0.9 ? 'low' : pr > 1.25 && !hardSeg ? 'high' : 'ok';
  const tol = easy ? 4 : 2;
  const sz: RateZone = spm < seg.spm - tol ? (easy ? 'ok' : 'low') : spm > seg.spm + tol ? 'high' : 'ok';
  return { pz, sz };
}

/** Trainingsbereiche in % der Maximalleistung (MAP) aus dem Stufentest. */
export const ZONES: [string, string, number, number, string][] = [
  ['1', 'Regeneration', 0, 0.5, 'ganz locker, ausrudern'],
  ['2', 'Grundlage', 0.5, 0.65, 'lange Einheiten, Unterhaltung möglich – Großteil des Trainings'],
  ['3', 'Tempo', 0.65, 0.75, 'zügig, ganze Sätze werden schwer'],
  ['4', 'Schwelle', 0.75, 0.85, 'hart, 2–4 × 8–10 min'],
  ['5', 'VO₂max', 0.85, 1.0, 'sehr hart, 4–6 × 3 min'],
  ['6', 'Anaerob', 1.0, 1.5, 'Sprints 20–40 s'],
];

/** Wattbereich-Text je Trainingsbereich, wie in der Ergebnistabelle des Prototyps. */
export function zoneWattText(map: number, [n, , a, b]: (typeof ZONES)[number]): string {
  return (n === '1' ? 'bis ' + Math.round(map * b) : n === '6' ? 'über ' + Math.round(map * a) : Math.round(map * a) + '–' + Math.round(map * b)) + ' W';
}
