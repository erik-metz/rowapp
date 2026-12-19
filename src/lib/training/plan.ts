/** Training plan: segments, target watts, coach distance. As in prototype/app.js except the moderate base (`MOD_BASE`);
 *  segments carry a language-neutral name (`name`, `part`/`parts`, `n`), the text comes from `segLabel`. */
import { clamp, speedFromPower } from '../format';

export type Intensity = 'easy' | 'mod' | 'hard';
export type Mode = 'time' | 'dist' | 'test';
export type SegKind = 'warm' | 'base' | 'sprint' | 'work' | 'rest' | 'cool' | 'step';
/** Segments whose force curve earns technique points and counts in the workout's technique average. Warm-up and
 *  cool-down are rowed easy (often with drills), so their curves say little about the technique. */
export const TECH_SCORED = (kind: SegKind) => kind !== 'warm' && kind !== 'cool';
/** Display name of a segment: the kind, or `build` for the short progressions in the easy plan (kind `sprint`). */
export type SegName = SegKind | 'build';

export interface Segment {
  kind: SegKind;
  name: SegName;
  /** numbering within the plan, e.g. warm-up 2 of 3, sprint 1 of 4 */
  part?: number;
  parts?: number;
  dur: number;
  /** fraction of the steady power */
  pf: number;
  spm: number;
  start: number;
  /** fitness test only: step number */
  n?: number;
  watt: number;
  /** coach speed m/s */
  v: number;
  /** coach distance at the start of the segment */
  d0: number;
  /** the coach boat rows alongside instead of racing (e.g. technique drills, see training/opponent.ts) */
  alongside?: boolean;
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

type BlockDef = [SegKind, SegName, number, number, number];
interface IntensityDef {
  warm: [number, number][];
  cool: [number, number][];
  block: BlockDef[];
  fill: [SegKind, SegName, number, number];
  blockLen: number;
}

/** Moderate base as a share of the steady power (prototype: 0.95). */
export const MOD_BASE = 0.85;

/** Warm-up stroke rates rise from 16 to 18 strokes/min (prototype: up to 19–22): the warm-up is about long, easy
 *  strokes, and on a water rower a calm rate is what lets the movement settle before the main part. */
export const INTENSITY: Record<Intensity, IntensityDef> = {
  easy: { warm: [[0.5, 16], [0.6, 17], [0.65, 18]], cool: [[0.6, 19], [0.45, 18]],
    block: [['base', 'base', 280, 0.75, 20], ['sprint', 'build', 20, 1.0, 24]], fill: ['base', 'base', 0.75, 20], blockLen: 300 },
  // moderate base: 85 % of the steady power (≈ 61 % of the step test's MAP, rowing's UT2/UT1 border). The prototype's
  // 95 % (≈ 68 % MAP, upper UT1) made "moderate" a tempo workout: 3½-minute blocks at 22 strokes/min that a beginner
  // could not hold on a water rower, where low stroke rates need a lot of force per stroke.
  mod: { warm: [[0.55, 16], [0.65, 17], [0.75, 18]], cool: [[0.6, 20], [0.45, 18]],
    block: [['base', 'base', 210, MOD_BASE, 22], ['sprint', 'sprint', 30, 1.35, 27]], fill: ['base', 'base', MOD_BASE, 22], blockLen: 240 },
  hard: { warm: [[0.6, 16], [0.7, 17], [0.85, 18]], cool: [[0.65, 20], [0.45, 18]],
    block: [['work', 'work', 180, 1.15, 25], ['rest', 'rest', 60, 0.65, 20], ['sprint', 'sprint', 30, 1.7, 30], ['rest', 'rest', 90, 0.65, 20]],
    fill: ['base', 'base', 0.9, 23], blockLen: 360 },
};

/** Segments without target watts (finalizePlan adds them). */
export function buildPlan(totalSec: number, intensity: Intensity): Plan {
  const cfg = INTENSITY[intensity];
  const S = Math.max(180, Math.round(totalSec));
  let warm = clamp(Math.round((S * 0.15) / 30) * 30, 120, 600);
  let cool = clamp(Math.round((S * 0.1) / 30) * 30, 120, 300);
  if (S < 900) { warm = Math.round(S * 0.2); cool = Math.round(S * 0.15); }
  const segs: Segment[] = [];
  const add = (kind: SegKind, name: SegName, dur: number, pf: number, spm: number, part?: number, parts?: number) => {
    if (dur > 0.5) segs.push({ kind, name, ...(part ? { part, parts } : {}), dur, pf, spm, start: 0, watt: 0, v: 0, d0: 0 });
  };

  cfg.warm.forEach(([pf, spm], i) => add('warm', 'warm', warm / cfg.warm.length, pf, spm, i + 1, cfg.warm.length));
  const main = S - warm - cool;
  const nBlocks = Math.floor(main / cfg.blockLen);
  const rest = main - nBlocks * cfg.blockLen;
  const [fk, fl, fpf, fspm] = cfg.fill;
  add(fk, fl, rest, fpf, fspm);
  for (let b = 0; b < nBlocks; b++) cfg.block.forEach(([k, l, d, pf, spm]) => add(k, l, d, pf, spm));
  cfg.cool.forEach(([pf, spm], i) => add('cool', 'cool', cool / cfg.cool.length, pf, spm, i + 1, cfg.cool.length));

  // merge equal neighbours
  const merged: Segment[] = [];
  for (const s of segs) {
    const last = merged[merged.length - 1];
    if (last && last.kind === s.kind && last.pf === s.pf && last.spm === s.spm && last.name === s.name && last.part === s.part) last.dur += s.dur;
    else merged.push({ ...s });
  }
  const nSprint = merged.filter((s) => s.kind === 'sprint').length;
  let t = 0, k = 0;
  for (const s of merged) {
    s.start = t; t += s.dur;
    if (s.kind === 'sprint') { s.part = ++k; s.parts = nSprint; }
  }
  return { segs: merged, total: t, intensity, warm, cool, nSprint, coachTotal: 0 };
}

/** Add target watts to the plan and compute the coach distance. */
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

/** Fitness test: highest stroke rate asked for (34 was too fast on a water rower at low power). */
export const TEST_MAX_SPM = 28;
/** Fitness test: easy cool-down after the last step (s). */
export const TEST_COOL_SEC = 180;

/** Fitness test: 5 min warm-up, then more watts every minute until the step can no longer be held. */
export function testSteps(ref: number) {
  return { start: Math.max(20, Math.round((ref * 0.55) / 5) * 5), inc: Math.max(5, Math.round((ref * 0.15) / 5) * 5) };
}

export function makeTestPlan(ref: number): Plan {
  const { start, inc } = testSteps(ref);
  const segs: Segment[] = [];
  const seg = (s: Omit<Segment, 'start' | 'watt' | 'v' | 'd0'>): Segment => ({ ...s, start: 0, watt: 0, v: 0, d0: 0 });
  ([[0.4, 16, 120], [0.5, 17, 90], [0.6, 18, 90]] as const).forEach(([pf, spm, dur], i) =>
    segs.push(seg({ kind: 'warm', name: 'warm', part: i + 1, parts: 3, dur, pf, spm })));
  for (let k = 0; k < 30; k++) {
    const watt = start + k * inc;
    segs.push(seg({ kind: 'step', name: 'step', n: k + 1, dur: 60, pf: watt / ref, spm: Math.min(TEST_MAX_SPM, 20 + Math.floor(k / 2)) }));
  }
  let t = 0;
  for (const x of segs) { x.start = t; t += x.dur; }
  return finalizePlan({ segs, total: t, intensity: 'test', warm: 300, cool: 0, nSprint: 0, coachTotal: 0, test: { start, inc } }, ref);
}

export function makePlan(mode: Mode, amount: number, intensity: Intensity, ref: number): Plan {
  if (mode === 'test') return makeTestPlan(ref);
  if (mode === 'time') return finalizePlan(buildPlan(amount * 60, intensity), ref);
  // distance: choose the total time so that the coach boat covers exactly the distance
  let S = amount / speedFromPower(ref * 0.9), plan: Plan;
  for (let i = 0; i < 4; i++) {
    plan = finalizePlan(buildPlan(S, intensity), ref);
    S = S * (amount / plan.coachTotal);
  }
  plan = finalizePlan(buildPlan(S, intensity), ref);
  // put the remaining error into the last segment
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
/** Key for personal bests / the ghost boat, as in the prototype (also stored in the history). */
export const planKey = (mode: Mode, amount: number, int: Intensity) => (mode === 'test' ? 'test' : `${mode}|${amount}|${int}`);
