/** Trainingsplan: Abschnitte, Zielwatt, Coach-Strecke. Verhalten unverändert aus prototype/app.js. */
import { clamp, fmtDist, speedFromPower } from '../format';

export type Intensity = 'easy' | 'mod' | 'hard';
export type Mode = 'time' | 'dist' | 'test';
export type SegKind = 'warm' | 'base' | 'sprint' | 'work' | 'rest' | 'cool' | 'step';

export interface Segment {
  kind: SegKind;
  label: string;
  dur: number;
  /** Anteil der Dauerleistung */
  pf: number;
  spm: number;
  start: number;
  /** nur Stufentest: Nummer der Stufe */
  n?: number;
  watt: number;
  /** Coach-Geschwindigkeit m/s */
  v: number;
  /** Coach-Strecke beim Abschnittsbeginn */
  d0: number;
}

export interface Plan {
  segs: Segment[];
  total: number;
  intensity: Intensity | 'test';
  warm: number;
  cool: number;
  nSprint: number;
  coachTotal: number;
  test?: { start: number; inc: number };
}

type BlockDef = [SegKind, string, number, number, number];
interface IntensityDef {
  name: string;
  warm: [number, number][];
  cool: [number, number][];
  block: BlockDef[];
  fill: [SegKind, string, number, number];
  blockLen: number;
}

export const INTENSITY: Record<Intensity, IntensityDef> = {
  easy: { name: 'Gemütlich', warm: [[0.5, 18], [0.6, 19], [0.65, 19]], cool: [[0.6, 19], [0.45, 18]],
    block: [['base', 'Dauerzug', 280, 0.75, 20], ['sprint', 'Steigerung', 20, 1.0, 24]], fill: ['base', 'Dauerzug', 0.75, 20], blockLen: 300 },
  mod: { name: 'Moderat', warm: [[0.55, 18], [0.65, 20], [0.75, 21]], cool: [[0.6, 20], [0.45, 18]],
    block: [['base', 'Dauerzug', 210, 0.95, 22], ['sprint', 'Sprint', 30, 1.35, 27]], fill: ['base', 'Dauerzug', 0.95, 22], blockLen: 240 },
  hard: { name: 'Auf Zug', warm: [[0.6, 18], [0.7, 20], [0.85, 22]], cool: [[0.65, 20], [0.45, 18]],
    block: [['work', 'Belastung', 180, 1.15, 25], ['rest', 'Erholung', 60, 0.65, 20], ['sprint', 'Sprint', 30, 1.7, 30], ['rest', 'Erholung', 90, 0.65, 20]],
    fill: ['base', 'Dauerzug', 0.9, 23], blockLen: 360 },
};

/** Abschnitte ohne Zielwatt (die kommen in finalizePlan dazu). */
export function buildPlan(totalSec: number, intensity: Intensity): Plan {
  const cfg = INTENSITY[intensity];
  const S = Math.max(180, Math.round(totalSec));
  let warm = clamp(Math.round((S * 0.15) / 30) * 30, 120, 600);
  let cool = clamp(Math.round((S * 0.1) / 30) * 30, 120, 300);
  if (S < 900) { warm = Math.round(S * 0.2); cool = Math.round(S * 0.15); }
  const segs: Segment[] = [];
  const add = (kind: SegKind, label: string, dur: number, pf: number, spm: number) => {
    if (dur > 0.5) segs.push({ kind, label, dur, pf, spm, start: 0, watt: 0, v: 0, d0: 0 });
  };

  cfg.warm.forEach(([pf, spm], i) => add('warm', `Warm-up ${i + 1}/${cfg.warm.length}`, warm / cfg.warm.length, pf, spm));
  const main = S - warm - cool;
  const nBlocks = Math.floor(main / cfg.blockLen);
  const rest = main - nBlocks * cfg.blockLen;
  const [fk, fl, fpf, fspm] = cfg.fill;
  add(fk, fl, rest, fpf, fspm);
  for (let b = 0; b < nBlocks; b++) cfg.block.forEach(([k, l, d, pf, spm]) => add(k, l, d, pf, spm));
  cfg.cool.forEach(([pf, spm], i) => add('cool', `Cooldown ${i + 1}/${cfg.cool.length}`, cool / cfg.cool.length, pf, spm));

  // gleiche Nachbarn zusammenfassen
  const merged: Segment[] = [];
  for (const s of segs) {
    const last = merged[merged.length - 1];
    if (last && last.kind === s.kind && last.pf === s.pf && last.spm === s.spm && last.label === s.label) last.dur += s.dur;
    else merged.push({ ...s });
  }
  const nSprint = merged.filter((s) => s.kind === 'sprint').length;
  let t = 0, k = 0;
  for (const s of merged) {
    s.start = t; t += s.dur;
    if (s.kind === 'sprint') s.label = `${s.label} ${++k}/${nSprint}`;
  }
  return { segs: merged, total: t, intensity, warm, cool, nSprint, coachTotal: 0 };
}

/** Plan mit Zielwatt versehen und Coach-Strecke berechnen. */
export function finalizePlan(plan: Plan, ref: number): Plan {
  let d = 0;
  for (const s of plan.segs) {
    s.watt = Math.round(ref * s.pf);
    s.v = speedFromPower(s.watt);
    s.d0 = d; d += s.v * s.dur;
  }
  plan.coachTotal = d;
  return plan;
}

/** Stufentest: 5 min Warm-up, dann jede Minute mehr Watt, bis die Stufe nicht mehr gehalten wird. */
export function testSteps(ref: number) {
  return { start: Math.max(20, Math.round((ref * 0.55) / 5) * 5), inc: Math.max(5, Math.round((ref * 0.15) / 5) * 5) };
}

export function makeTestPlan(ref: number): Plan {
  const { start, inc } = testSteps(ref);
  const segs: Segment[] = [];
  const seg = (s: Omit<Segment, 'start' | 'watt' | 'v' | 'd0'>): Segment => ({ ...s, start: 0, watt: 0, v: 0, d0: 0 });
  ([[0.4, 18, 120], [0.5, 19, 90], [0.6, 20, 90]] as const).forEach(([pf, spm, dur], i) =>
    segs.push(seg({ kind: 'warm', label: `Warm-up ${i + 1}/3`, dur, pf, spm })));
  for (let k = 0; k < 30; k++) {
    const watt = start + k * inc;
    segs.push(seg({ kind: 'step', label: `Stufe ${k + 1}`, n: k + 1, dur: 60, pf: watt / ref, spm: Math.min(34, 20 + k) }));
  }
  let t = 0;
  for (const x of segs) { x.start = t; t += x.dur; }
  return finalizePlan({ segs, total: t, intensity: 'test', warm: 300, cool: 0, nSprint: 0, coachTotal: 0, test: { start, inc } }, ref);
}

export function makePlan(mode: Mode, amount: number, intensity: Intensity, ref: number): Plan {
  if (mode === 'test') return makeTestPlan(ref);
  if (mode === 'time') return finalizePlan(buildPlan(amount * 60, intensity), ref);
  // Strecke: Gesamtzeit so wählen, dass das Coach-Boot genau die Strecke fährt
  let S = amount / speedFromPower(ref * 0.9), plan: Plan;
  for (let i = 0; i < 4; i++) {
    plan = finalizePlan(buildPlan(S, intensity), ref);
    S = S * (amount / plan.coachTotal);
  }
  plan = finalizePlan(buildPlan(S, intensity), ref);
  // Restfehler auf den letzten Abschnitt verteilen
  const last = plan.segs[plan.segs.length - 1];
  last.dur = Math.max(10, last.dur + (amount - plan.coachTotal) / last.v);
  plan.total = last.start + last.dur;
  return finalizePlan(plan, ref);
}

export const coachDistAt = (plan: Plan, t: number) => {
  for (const s of plan.segs) if (t < s.start + s.dur) return s.d0 + s.v * Math.max(0, t - s.start);
  return plan.coachTotal;
};
export const coachTimeAtDist = (plan: Plan, d: number) => {
  for (const s of plan.segs) if (d < s.d0 + s.v * s.dur) return s.start + (d - s.d0) / s.v;
  return plan.total;
};
export const segAt = (plan: Plan, t: number) => {
  let i = plan.segs.findIndex((s) => t < s.start + s.dur);
  if (i < 0) i = plan.segs.length - 1;
  return i;
};

export const AMOUNTS: Record<'time' | 'dist', number[]> = { time: [15, 20, 30, 45, 60], dist: [1000, 2000, 5000, 10000] };
export const planLabel = (mode: Mode, amount: number, int: Intensity) =>
  mode === 'test' ? 'Leistungstest' : `${mode === 'time' ? amount + ' min' : fmtDist(amount)} · ${INTENSITY[int].name}`;
/** Schlüssel für Bestleistungen/Geisterboot, wie im Prototyp. */
export const planKey = (mode: Mode, amount: number, int: Intensity) => (mode === 'test' ? 'test' : `${mode}|${amount}|${int}`);
