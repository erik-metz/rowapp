/** Training plan: segments, target watts, coach distance. As in prototype/app.js except the moderate base (`MOD_BASE`);
 *  segments carry a language-neutral name (`name`, `part`/`parts`, `n`), the text comes from `segLabel`. */
import { clamp, speedFromPower } from '../format';

export type Intensity = 'easy' | 'mod' | 'hard';
export type Mode = 'time' | 'dist' | 'test';
export type SegKind = 'warm' | 'base' | 'sprint' | 'work' | 'rest' | 'cool' | 'step';
/** Segments whose force curve earns technique points and counts in the workout's technique average. Warm-up and
 *  cool-down are rowed easy (often with drills), so their curves say little about the technique. */
export const TECH_SCORED = (kind: SegKind) => kind !== 'warm' && kind !== 'cool';
/** Display name of a segment: the kind, `build` for the short progressions in the easy plan (kind `sprint`) or
 *  `ramp` for the steps between the warm-up and the main part (kind `base`). */
export type SegName = SegKind | 'build' | 'ramp';

/** Steady rowing is named by its stroke rate ("20 strokes/min"): "next: steady" said nothing while one was already
 *  rowing steadily, what changes is the rate. */
export const byRate = (s: { name: SegName }) => s.name === 'base' || s.name === 'ramp';
/** The same phase for the rower: steady rowing that goes on at the same stroke rate (only the watts change a little). */
export const samePhase = (a: Segment | undefined | null, b: Segment | undefined | null) => !!a && !!b && byRate(a) && byRate(b) && a.spm === b.spm;

export interface Segment {
  kind: SegKind;
  name: SegName;
  /** numbering within the plan, e.g. warm-up 2 of 3, sprint 1 of 4 */
  part?: number;
  parts?: number;
  dur: number;
  /** fraction of the steady power */
  pf: number;
  /** targets lowered during the workout (`Game.easeTargets`): share of the planned watts, unset = 1 */
  ease?: number;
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
  /** distance workouts: the main part ends with the distance, not with the clock (see `setMainEnd`) */
  main?: { amount: number; segs: Segment[] };
  test?: { start: number; inc: number };
}

type BlockDef = [SegKind, SegName, number, number, number];
interface IntensityDef {
  /** warm-up steps [share of the steady power, stroke rate], equal parts of the warm-up time */
  warm: [number, number][];
  /** ramp-up after the warm-up: steps towards the main load, equal parts of the ramp time */
  ramp: [number, number][];
  cool: [number, number][];
  block: BlockDef[];
  /** rows the time before the first full block, repeated and cut to length */
  fill: BlockDef[];
}

/** Average load of the moderate main part as a share of the steady power (prototype: 0.95). */
export const MOD_BASE = 0.85;

/** Session structure (docs/training-load.md, "Session structure"). A chosen time is the whole workout,
 *  with warm-up and cool-down; a chosen distance is the main part (green, with drills and sprints), and they come on
 *  top. Everything runs on the clock in whole minutes, also in distance workouts.
 *
 *  The main part starts with a ramp of two steps. The low stroke rates also get the lower watts, so that the work per
 *  stroke stays about the same: a fixed wattage at a lower rate means pulling harder on every stroke, and that tired
 *  the muscles long before the heart (workouts of 2026-12-22 and 23). The moderate main part is a rate ladder
 *  (20 → 22 → 26 strokes/min, then a minute easy). */
export const INTENSITY: Record<Intensity, IntensityDef> = {
  easy: { warm: [[0.4, 18], [0.5, 18], [0.58, 18]], ramp: [[0.62, 18], [0.7, 19]], cool: [[0.5, 18], [0.4, 18]],
    block: [['base', 'base', 240, 0.75, 20], ['sprint', 'build', 60, 0.95, 23]], fill: [['base', 'base', 240, 0.75, 20]] },
  mod: { warm: [[0.4, 18], [0.5, 18], [0.6, 18]], ramp: [[0.66, 18], [0.74, 20]], cool: [[0.5, 18], [0.4, 18]],
    block: [['base', 'base', 180, 0.78, 20], ['base', 'base', 120, 0.86, 22], ['sprint', 'sprint', 60, 1.2, 26], ['rest', 'rest', 60, 0.65, 20]],
    fill: [['base', 'base', 180, 0.78, 20], ['base', 'base', 120, 0.86, 22]] },
  hard: { warm: [[0.45, 18], [0.55, 18], [0.65, 19]], ramp: [[0.74, 20], [0.85, 22]], cool: [[0.55, 18], [0.4, 18]],
    block: [['work', 'work', 180, 1.15, 25], ['rest', 'rest', 60, 0.65, 20], ['sprint', 'sprint', 60, 1.5, 29], ['rest', 'rest', 120, 0.65, 20]],
    fill: [['base', 'base', 180, 0.85, 22]] },
};

/** Warm-up before the main part: 12 % of it in whole minutes, 3–7 min. */
export const warmupSec = (mainSec: number) => clamp(Math.round((mainSec * 0.12) / 60) * 60, 180, 420);
/** Cool-down after the main part: 10 % of it in whole minutes, 2–5 min. */
export const cooldownSec = (mainSec: number) => clamp(Math.round((mainSec * 0.1) / 60) * 60, 120, 300);
/** Warm-up and cool-down within a workout of `total` seconds: the same shares of the total; a short workout gets less
 *  than the usual minimum (about 20 % and 15 %, at least a minute each), so that a main part remains. */
const within = (sec: number, total: number, share: number) => Math.min(sec, Math.max(60, Math.round((total * share) / 60) * 60));

/** Ramp-up at the start of the main part: 15 % of it in whole minutes, 2–6 min; none under 15 min. */
export const rampSec = (mainSec: number) => (mainSec < 900 ? 0 : clamp(Math.round((mainSec * 0.15) / 60) * 60, 120, 360));

const newSeg = (kind: SegKind, name: SegName, dur: number, pf: number, spm: number, part?: number, parts?: number): Segment =>
  ({ kind, name, ...(part ? { part, parts } : {}), dur, pf, spm, start: 0, watt: 0, v: 0, d0: 0 });

/** Start times and sprint numbers of the segments, and the totals of the plan. */
function layout(plan: Plan) {
  const nSprint = plan.segs.filter((s) => s.kind === 'sprint').length;
  let t = 0, k = 0;
  for (const s of plan.segs) {
    s.start = t; t += s.dur;
    if (s.kind === 'sprint') { s.part = ++k; s.parts = nSprint; }
  }
  plan.total = t; plan.nSprint = nSprint;
}

/** The main part: ramp-up, the time that does not make a full block, then blocks. `length` > `mainSec` appends
 *  further blocks (distance workouts, whose end is only known while rowing). */
function mainSegs(mainSec: number, cfg: IntensityDef, length = mainSec): Segment[] {
  const segs: Segment[] = [];
  const add = (kind: SegKind, name: SegName, dur: number, pf: number, spm: number, part?: number, parts?: number) => {
    const last = segs[segs.length - 1];
    if (dur < 0.5) return;
    if (last && last.kind === kind && last.name === name && last.pf === pf && last.spm === spm && last.part === part) last.dur += dur;
    else segs.push(newSeg(kind, name, dur, pf, spm, part, parts));
  };
  const ramp = rampSec(mainSec);
  cfg.ramp.forEach(([pf, spm], i) => add('base', 'ramp', ramp / cfg.ramp.length, pf, spm, i + 1, cfg.ramp.length));
  const blockLen = cfg.block.reduce((n, b) => n + b[2], 0);
  const nBlocks = Math.floor((mainSec - ramp) / blockLen + 1e-6);
  let rest = mainSec - ramp - nBlocks * blockLen;
  for (let i = 0; rest >= 0.5; i = (i + 1) % cfg.fill.length) {
    const [k, l, d, pf, spm] = cfg.fill[i], dur = Math.min(d, rest);
    add(k, l, dur, pf, spm); rest -= dur;
  }
  const blocks = nBlocks + Math.max(0, Math.ceil((length - mainSec) / blockLen - 1e-6));
  for (let b = 0; b < blocks; b++) cfg.block.forEach(([k, l, d, pf, spm]) => add(k, l, d, pf, spm));
  return segs;
}

/** Plan around a main part of `mainSec`, without target watts (finalizePlan adds them). */
export function buildPlan(mainSec: number, intensity: Intensity, around = mainSec, warm = warmupSec(around), cool = cooldownSec(around)): Plan {
  const cfg = INTENSITY[intensity];
  const S = Math.max(60, Math.round(mainSec));
  const plan: Plan = {
    segs: [
      ...cfg.warm.map(([pf, spm], i) => newSeg('warm', 'warm', warm / cfg.warm.length, pf, spm, i + 1, cfg.warm.length)),
      ...mainSegs(S, cfg),
      ...cfg.cool.map(([pf, spm], i) => newSeg('cool', 'cool', cool / cfg.cool.length, pf, spm, i + 1, cfg.cool.length)),
    ],
    total: 0, intensity, warm, cool, nSprint: 0, coachTotal: 0,
  };
  layout(plan);
  return plan;
}

/** End of the main part (plan seconds). */
export const mainEnd = (plan: Plan) => plan.total - plan.cool;

/** Distance workouts: let the main part end at `end` (plan seconds); the cool-down follows. Segments that are already
 *  over never change, so segment numbers stay valid. */
export function setMainEnd(plan: Plan, end: number, ref: number) {
  if (!plan.main) return;
  const out = plan.segs.filter((s) => s.kind === 'warm');
  let t = plan.warm;
  for (const s of plan.main.segs) {
    const dur = Math.min(s.dur, end - t);
    if (dur <= 0.01) break;
    out.push({ ...s, dur }); t += dur;
  }
  plan.segs = [...out, ...plan.segs.filter((s) => s.kind === 'cool')];
  layout(plan);
  finalizePlan(plan, ref);
}
/** Longest main part a distance workout has segments for (plan seconds of its end). */
export const mainLimit = (plan: Plan) => plan.warm + (plan.main?.segs.reduce((n, s) => n + s.dur, 0) ?? 0);

export const segWatt = (s: Pick<Segment, 'pf' | 'ease'>, ref: number) => Math.round(ref * s.pf * (s.ease ?? 1));

/** Add target watts to the plan and compute the coach distance. */
export function finalizePlan(plan: Plan, ref: number): Plan {
  let d = 0;
  for (const s of plan.segs) {
    s.watt = segWatt(s, ref);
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
  if (mode === 'time') {
    const total = amount * 60, warm = within(warmupSec(total), total, 0.2), cool = within(cooldownSec(total), total, 0.15);
    return finalizePlan(buildPlan(total - warm - cool, intensity, total, warm, cool), ref);
  }
  // distance: a main part in which the coach boat covers exactly the distance. The warm-up and cool-down only depend on
  // the distance (at 2:30 /500 m), so that two runs of the same distance can be compared.
  const cfg = INTENSITY[intensity], around = amount * 0.3;
  const covered = (p: Plan) => coachDistAt(p, mainEnd(p)) - coachDistAt(p, p.warm);
  let S = amount / speedFromPower(ref * 0.85), plan = finalizePlan(buildPlan(S, intensity, around), ref);
  for (let i = 0; i < 5; i++) {
    S = S * (amount / covered(plan));
    plan = finalizePlan(buildPlan(S, intensity, around), ref);
  }
  // segments for slower rowers too: the distance decides when the main part ends (Game.fitDistance)
  const len = Math.round(S);
  plan.main = { amount, segs: mainSegs(len, cfg, len * 2.5) };
  let end = plan.warm, d = 0;
  for (const s of plan.main.segs) {
    const v = speedFromPower(segWatt(s, ref));
    if (d + v * s.dur >= amount) { end += (amount - d) / v; break; }
    d += v * s.dur; end += s.dur;
  }
  setMainEnd(plan, end, ref);
  return plan;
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
/** Key for personal bests / the ghost boat (also stored in the history). `net`: the distance is the main part, without
 *  the warm-up and cool-down (since 2026-12-23), so older runs are not compared with it. */
export const planKey = (mode: Mode, amount: number, int: Intensity) => (mode === 'test' ? 'test' : `${mode}|${amount}|${int}${mode === 'dist' ? '|net' : ''}`);
