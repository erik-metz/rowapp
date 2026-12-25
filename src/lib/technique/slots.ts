/** Technique slots (Plan 10): where in the workout drills may run. Pure – the plan itself stays unchanged
 *  (golden tests), the slots are a separate list in plan time, which is the workout clock. */
import type { Plan, Segment } from '../training/plan';
import { ARMS_SPM, cooldownSteps, warmupSteps, type DrillPhase, type DrillStep } from './catalog';
import type { Frequency, TechniqueSettings } from './settings';

/** Seconds of plan time before a drill (not the build-up sequences) when it is announced and explained, so there is
 *  time to listen before doing it. Slots keep this much room free of sprints and other drills (technique/slots.ts). */
export const PREVIEW_SEC = 60;

export interface TechSlot {
  /** plan time (s) */
  start: number;
  dur: number;
  phase: DrillPhase;
  /** free seconds after the slot, for drills that count strokes and take longer */
  room?: number;
  /** index of the segment the slot starts in */
  seg: number;
  /** Plan 7 build-up / reverse sequence instead of a picked drill */
  steps?: DrillStep[];
  /** distance workouts: after the (estimated) end of the main part, so not rowed */
  skip?: boolean;
}

/** Plan 7 cool-down: when its reverse stages start, so that arms only is reached shortly before the end. */
export function coolStart(plan: Plan, steps: DrillStep[]): number {
  const need = steps.reduce((n, s) => n + (s.strokes * 60) / (s.drill === 'arms-only' ? ARMS_SPM : COOL_SPM), 0) + LAST_STAGE;
  return Math.max(plan.total - plan.cool, plan.total - need);
}

/** Length of a drill. With the minute of its announcement a drill takes two minutes, which is as long as it may feel. */
export const SLOT_SEC = 60;
/** Most seconds a drill that counts strokes may go on after its slot. */
const MAX_ROOM = 30;
/** no drill in the last 20 s before a sprint */
export const BEFORE_SPRINT = 20;
/** Undisturbed rowing before a drill is even announced: after a sprint or an interval (recover and find the rhythm
 *  again), after the mild build-ups of the easy plan, and at the start of the main part (shorter in short workouts). */
export const settleAfter = (s: Pick<Segment, 'name'>) => (s.name === 'build' ? 60 : 120);
export const settleStart = (plan: Plan) => (plan.total - plan.cool - plan.warm < 900 ? 120 : 180);
/** Earliest drill after a hard segment: recovery and announcement. */
export const afterHard = (s: Pick<Segment, 'name'>) => settleAfter(s) + PREVIEW_SEC;
/** normal rowing between the end of a drill and the announcement of the next one */
const GAP = 120;
/** two slots in one segment only if it lasts at least 3 min */
const TWO_PER_SEG = 180;
/** many: start to start */
const MANY_EVERY = 330;
const BASE_EXTRA: Record<Frequency, number> = { many: Infinity, normal: 360, few: Infinity };
const NO_SPRINT_EVERY: Record<Frequency, number> = { many: 240, normal: 360, few: 600 };
/** Plan 7 cool-down: assumed stroke rate to fit the reverse stages before the end */
const COOL_SPM = 18;
/** … and at least this long for the last stage (arms only) */
const LAST_STAGE = 30;

const isMain = (s: Segment) => s.kind === 'base' || s.kind === 'rest';
const isSprint = (s: Segment) => s.kind === 'sprint';
/** hard segments: no drill and no drill announcement during them */
const isHard = (s: Segment) => s.kind === 'sprint' || s.kind === 'work' || s.kind === 'step';

export function planSlots(plan: Plan, t: Pick<TechniqueSettings, 'on' | 'freq' | 'warmup' | 'warmupLen'>): TechSlot[] {
  // step test: only the build-up warm-up (its cool-down is added when the test ends)
  const isTest = !!plan.test || plan.intensity === 'test';
  if (isTest) t = { ...t, on: false };
  const segs = plan.segs;
  const slots: TechSlot[] = [];
  const sprints = segs.filter(isSprint);
  const segIdx = (time: number) => segs.findIndex((s) => time >= s.start - 1e-6 && time < s.start + s.dur - 1e-6);

  /** Does a slot fit here? Inside one main segment, away from sprints and other slots. */
  const fits = (start: number, dur: number): boolean => {
    const i = segIdx(start);
    if (i < 0) return false;
    const s = segs[i];
    // inside the calm part: every segment it covers is steady rowing or recovery (e.g. a ramp-up step and the
    // steady segment after it, or the 20 and 22 strokes/min steps of the moderate ladder)
    if (segs.some((x) => x.start < start + dur - 1e-6 && x.start + x.dur > start + 1e-6 && !isMain(x))) return false;
    if (start + dur > plan.total - plan.cool + 1e-6) return false;
    for (const sp of sprints) {
      if (start + dur > sp.start - BEFORE_SPRINT + 1e-6 && start < sp.start + sp.dur) return false;
    }
    // the minute before the drill is for its announcement, and before that comes undisturbed rowing
    const pre = start - PREVIEW_SEC;
    if (pre < plan.warm + settleStart(plan) - 1e-6) return false;
    if (segs.some((x) => isHard(x) && x.start < start - 1e-6 && x.start + x.dur + settleAfter(x) > pre + 1e-6)) return false;
    for (const o of slots) {
      if (pre < o.start + o.dur + GAP && o.start <= start) return false;
      if (o.start > start && o.start - PREVIEW_SEC < start + dur + GAP) return false;
      if (o.seg === i && s.dur < TWO_PER_SEG) return false;
    }
    return true;
  };
  const add = (start: number) => {
    const i = segIdx(start), s = segs[i];
    const limit = segs.find((x) => x.start > start && !isMain(x))?.start ?? plan.total;
    const room = Math.max(0, Math.min(MAX_ROOM, limit - 10 - start - SLOT_SEC));
    slots.push({ start, dur: SLOT_SEC, room, phase: s.kind as DrillPhase, seg: i });
    slots.sort((a, b) => a.start - b.start);
  };
  /** Place a slot as close as possible to `pref`, starting within [a, b]. */
  const placeNear = (pref: number, a: number, b: number): boolean => {
    let best: number | null = null;
    for (let x = Math.max(0, a); x <= b; x += 5) {
      if (fits(x, SLOT_SEC) && (best == null || Math.abs(x - pref) < Math.abs(best - pref))) best = x;
    }
    if (best == null) return false;
    add(best);
    return true;
  };
  const afterSprint = (sp: Segment) => {
    const x = sp.start + sp.dur + afterHard(sp);
    if (fits(x, SLOT_SEC)) add(x);
  };
  const mainStart = plan.warm, mainEnd = plan.total - plan.cool;

  if (t.on) {
    if (!sprints.length) {
      const every = NO_SPRINT_EVERY[t.freq];
      for (let x = mainStart + every; x < mainEnd; x += every) placeNear(x, x - every / 2, x + every / 2);
    } else if (t.freq === 'few') {
      const mid = (mainStart + mainEnd) / 2;
      for (const [a, b] of [[mainStart, mid], [mid, mainEnd]]) {
        const sp = sprints.find((s) => s.start + s.dur + afterHard(s) >= a && s.start + s.dur + afterHard(s) < b);
        placeNear(sp ? sp.start + sp.dur + afterHard(sp) : (a + b) / 2 - SLOT_SEC / 2, a, b - SLOT_SEC);
      }
    } else {
      // many: the first one as soon as the rower has settled in
      const first = mainStart + settleStart(plan) + PREVIEW_SEC;
      if (t.freq === 'many') placeNear(first, first, Math.min((mainStart + mainEnd) / 2, mainStart + 600));
      sprints.forEach((sp, k) => { if (t.freq === 'many' || k % 2 === 0) afterSprint(sp); });
      for (const s of segs) {
        if (s.kind === 'base' && s.dur > BASE_EXTRA[t.freq]) {
          if (slots.some((o) => segs[o.seg] === s) && s.dur < TWO_PER_SEG) continue;
          placeNear(s.start + s.dur / 2 - SLOT_SEC / 2, s.start, s.start + s.dur - SLOT_SEC);
        }
      }
      if (t.freq === 'normal' && !slots.length && plan.total >= 900) placeNear((mainStart + mainEnd) / 2 - SLOT_SEC / 2, mainStart, mainEnd - SLOT_SEC);
      // at least what "few" gives: one drill in each half of the main part
      const mid = (mainStart + mainEnd) / 2;
      for (const [a, b] of [[mainStart, mid], [mid, mainEnd]]) {
        if (!slots.some((o) => o.start >= a && o.start < b)) placeNear((a + b) / 2 - SLOT_SEC / 2, a, b - SLOT_SEC);
      }
      // many: no longer than about six minutes without a drill, where the rules allow one
      if (t.freq === 'many') for (let x = first; x < mainEnd; x += 15) if (slots.every((o) => Math.abs(o.start - x) >= MANY_EVERY) && fits(x, SLOT_SEC)) add(x);
    }
  }

  if (t.warmup && plan.warm > 0) {
    slots.unshift({ start: 0, dur: plan.warm, phase: 'warm', seg: 0, steps: warmupSteps(t.warmupLen) });
    if (isTest) return slots;
    const cool = cooldownSteps(t.warmupLen);
    const start = coolStart(plan, cool);
    slots.push({ start, dur: plan.total - start, phase: 'cool', seg: segIdx(start), steps: cool });
  }
  return slots;
}
