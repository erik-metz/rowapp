/** Technique slots (Plan 10): where in the workout drills may run. Pure – the plan itself stays unchanged
 *  (golden tests), the slots are a separate list in plan time. For distance workouts plan time is coach time,
 *  so the slots follow the coach distance like the sprints do. */
import type { Plan, Segment } from '../training/plan';
import { cooldownSteps, warmupSteps, type DrillPhase, type DrillStep } from './catalog';
import type { Frequency, TechniqueSettings } from './settings';

export interface TechSlot {
  /** plan time (s) */
  start: number;
  dur: number;
  phase: DrillPhase;
  /** index of the segment the slot starts in */
  seg: number;
  /** Plan 7 build-up / reverse sequence instead of a picked drill */
  steps?: DrillStep[];
}

/** Length of a drill slot in the main part; shorter in recovery segments. */
export const SLOT_SEC = 60;
export const REST_SLOT_SEC = 45;
/** no drill in the last 20 s before a sprint, and only from 30 s after a sprint */
export const BEFORE_SPRINT = 20;
export const AFTER_SPRINT = 30;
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
    if (!isMain(s) || start + dur > s.start + s.dur + 1e-6) return false;
    for (const sp of sprints) {
      if (start + dur > sp.start - BEFORE_SPRINT - 1e-6 && start < sp.start + sp.dur + AFTER_SPRINT - 1e-6) return false;
    }
    for (const o of slots) {
      if (start < o.start + o.dur + GAP && o.start < start + dur + GAP) return false;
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
    }
  }

  if (t.warmup && plan.warm > 0) {
    slots.unshift({ start: 0, dur: plan.warm, phase: 'warm', seg: 0, steps: warmupSteps(t.warmupLen) });
    if (isTest) return slots;
    const cool = cooldownSteps(t.warmupLen);
    const counted = cool.reduce((n, s) => n + s.strokes, 0);
    // full slide easy first, then the stages, so that arms only is reached shortly before the end
    const need = (counted * 60) / COOL_SPM + 20;
    const start = Math.max(mainEnd, plan.total - need);
    slots.push({ start, dur: plan.total - start, phase: 'cool', seg: segIdx(start), steps: cool });
  }
  return slots;
}
