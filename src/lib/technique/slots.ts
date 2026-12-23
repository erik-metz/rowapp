/** Technique slots (Plan 10): where in the workout drills may run. Pure – the plan itself stays unchanged
 *  (golden tests), the slots are a separate list in plan time, which is the workout clock. */
import type { Plan, Segment } from '../training/plan';
import { cooldownSteps, warmupSteps, type DrillPhase, type DrillStep } from './catalog';
import type { Frequency, TechniqueSettings } from './settings';

/** Seconds of plan time before a drill (not the build-up sequences) when it is announced and explained, so there is
 *  time to listen before doing it. Slots keep this much room free of sprints and other drills (technique/slots.ts). */
export const PREVIEW_SEC = 60;

export interface TechSlot {
  /** plan time (s) */
  start: number;
  dur: number;
  phase: DrillPhase;
  /** index of the segment the slot starts in */
  seg: number;
  /** Plan 7 build-up / reverse sequence instead of a picked drill */
  steps?: DrillStep[];
  /** distance workouts: after the (estimated) end of the main part, so not rowed */
  skip?: boolean;
}

/** Plan 7 cool-down: when its reverse stages start, so that arms only is reached shortly before the end. */
export function coolStart(plan: Plan, steps: DrillStep[]): number {
  const need = (steps.reduce((n, s) => n + s.strokes, 0) * 60) / COOL_SPM + 20;
  return Math.max(plan.total - plan.cool, plan.total - need);
}

/** Length of a drill slot in whole minutes: two in the main part (time to get into a drill), one in recovery segments. */
export const SLOT_SEC = 120;
export const REST_SLOT_SEC = 60;
/** Between the end of a hard segment and a drill announcement: room for "sprint done". */
export const PREVIEW_PAD = 5;
/** no drill in the last 20 s before a sprint; after a sprint only once its announcement (`PREVIEW_SEC`) fits after it */
export const BEFORE_SPRINT = 20;
export const AFTER_SPRINT = PREVIEW_SEC + PREVIEW_PAD;
/** minimum gap between two slots */
const GAP = 30;
/** two slots in one segment only if it lasts at least 3 min */
const TWO_PER_SEG = 180;
const BASE_EXTRA: Record<Frequency, number> = { many: 240, normal: 360, few: Infinity };
const NO_SPRINT_EVERY: Record<Frequency, number> = { many: 240, normal: 360, few: 600 };
/** Plan 7 cool-down: assumed stroke rate to fit the reverse stages before the end */
const COOL_SPM = 18;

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
  const slotLen = (s: Segment) => (s.kind === 'rest' ? REST_SLOT_SEC : SLOT_SEC);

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
      if (start + dur > sp.start - BEFORE_SPRINT - 1e-6 && start < sp.start + sp.dur + AFTER_SPRINT - 1e-6) return false;
    }
    // the minute before the drill is for its announcement: no hard segment and no other drill in it
    const pre = start - PREVIEW_SEC;
    if (pre < plan.warm - 1e-6) return false;
    if (segs.some((x) => isHard(x) && x.start < start - 1e-6 && x.start + x.dur > pre - PREVIEW_PAD + 1e-6)) return false;
    for (const o of slots) {
      if (start < o.start + o.dur + GAP && o.start < start + dur + GAP) return false;
      if (pre < o.start + o.dur + GAP && o.start < start) return false;
      if (o.start > start && o.start - PREVIEW_SEC < start + dur + GAP) return false;
      if (o.seg === i && s.dur < TWO_PER_SEG) return false;
    }
    return true;
  };
  const add = (start: number) => {
    const i = segIdx(start), s = segs[i];
    slots.push({ start, dur: slotLen(s), phase: s.kind as DrillPhase, seg: i });
    slots.sort((a, b) => a.start - b.start);
  };
  /** Place a slot as close as possible to `pref`, starting within [a, b]. */
  const placeNear = (pref: number, a: number, b: number): boolean => {
    let best: number | null = null;
    for (let x = Math.max(0, a); x <= b; x += 5) {
      const i = segIdx(x);
      if (i < 0) continue;
      if (fits(x, slotLen(segs[i])) && (best == null || Math.abs(x - pref) < Math.abs(best - pref))) best = x;
    }
    if (best == null) return false;
    add(best);
    return true;
  };
  const afterSprint = (sp: Segment) => {
    const x = sp.start + sp.dur + AFTER_SPRINT;
    const i = segIdx(x);
    if (i >= 0 && fits(x, slotLen(segs[i]))) add(x);
  };
  const mainStart = plan.warm, mainEnd = plan.total - plan.cool;

  if (t.on) {
    if (!sprints.length) {
      const every = NO_SPRINT_EVERY[t.freq];
      for (let x = mainStart + every; x < mainEnd; x += every) placeNear(x, x - every / 2, x + every / 2);
    } else if (t.freq === 'few') {
      const mid = (mainStart + mainEnd) / 2;
      for (const [a, b] of [[mainStart, mid], [mid, mainEnd]]) {
        const sp = sprints.find((s) => s.start + s.dur + AFTER_SPRINT >= a && s.start + s.dur + AFTER_SPRINT < b);
        placeNear(sp ? sp.start + sp.dur + AFTER_SPRINT : (a + b) / 2 - SLOT_SEC / 2, a, b - SLOT_SEC);
      }
    } else {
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
      // many: one more early in the main part, in the ramp-up or right after it
      if (t.freq === 'many') placeNear(mainStart + PREVIEW_SEC, mainStart + PREVIEW_SEC, Math.min(mid, mainStart + 600));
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
