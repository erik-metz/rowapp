/** Technique drill engine (Plan 10 + Plan 7): runs the planned slots during a workout. Pure state + events –
 *  `Game` turns the events into voice, banner and points. */
import type { Plan, Segment } from '../training/plan';
import { drillById, type DrillId, type DrillStep, type DrillTargets } from './catalog';
import { coolStart, PREVIEW_SEC, type TechSlot } from './slots';
import type { CheckKind } from './catalog';
import type { DrillSample } from './check';

export interface ActiveDrill {
  slot: number;
  id: DrillId;
  steps: DrillStep[] | null;
  step: number;
  /** strokes in the drill / in the current stage */
  strokes: number;
  stepStrokes: number;
  /** strokes the drill lasts (null = timed or open-ended sequence) */
  total: number | null;
  /** plan time: start, planned end (the drill ends earlier when its strokes are done) */
  start: number;
  end: number;
  reminded: boolean;
}
export interface DrillDone {
  id: DrillId; start: number; dur: number; strokes: number;
  /** measured result (Plan 10.5); missing for feel drills and drills that could not be measured */
  check?: CheckKind; value?: number; ok?: boolean;
  /** points the drill earned (completion + check bonus) */
  points?: number;
}
export interface TechState {
  slots: TechSlot[];
  /** drill chosen for each slot (null = none fits) */
  picks: (DrillId | null)[];
  next: number;
  active: ActiveDrill | null;
  done: DrillDone[];
  /** "new to rowing": description first, name after it */
  descFirst: boolean;
  /** strokes of the running drill (for its check) and the average recovery before it */
  samples: DrillSample[];
  baseRc: number | null;
  /** highest slot index whose drill was announced in advance (-1 = none) */
  previewed: number;
}

export { PREVIEW_SEC };
export type TechEvent =
  | { type: 'preview'; drill: DrillId }
  | { type: 'start'; drill: DrillId }
  | { type: 'stage'; n: number; drill: DrillId; strokes: number }
  | { type: 'remind'; drill: DrillId }
  | { type: 'end'; drill: DrillId };

export function createTechState(slots: TechSlot[], picks: (DrillId | null)[], descFirst = false): TechState {
  return { slots, picks, next: 0, active: null, done: [], descFirst, samples: [], baseRc: null, previewed: -1 };
}

/** Drill whose motion and targets apply right now (the stage of a sequence, else the drill itself). */
export function currentDrill(a: ActiveDrill | null): DrillId | null {
  if (!a) return null;
  return a.steps ? a.steps[Math.min(a.step, a.steps.length - 1)].drill : a.id;
}

/** Stages of a sequence in this slot (null = a single drill); the last one runs until the time is up. */
export function slotSteps(slot: Pick<TechSlot, 'steps'>, id: DrillId): DrillStep[] | null {
  const f = drillById(id).format;
  return slot.steps ?? ('steps' in f ? f.steps.map((s, k) => (k < f.steps.length - 1 ? s : { ...s, strokes: 0 })) : null);
}

function begin(st: TechState, i: number, pt: number): TechEvent[] {
  const slot = st.slots[i], id = st.picks[i];
  st.next = i + 1;
  if (!id) return [];
  const d = drillById(id), f = d.format;
  const steps = slotSteps(slot, id);
  // drills last as long as their slot; the ones whose texts name a count end after it, and like the sequences they may
  // use the free time after the slot
  const total = !steps && 'strokes' in f ? f.strokes : null;
  const end = slot.start + slot.dur + (total != null || steps ? slot.room ?? 0 : 0);
  st.active = { slot: i, id, steps, step: 0, strokes: 0, stepStrokes: 0, total, start: Math.max(pt, slot.start), end, reminded: false };
  st.samples = [];
  const ev: TechEvent[] = [{ type: 'start', drill: id }];
  if (steps) ev.push({ type: 'stage', n: 1, drill: steps[0].drill, strokes: steps[0].strokes });
  return ev;
}

function finish(st: TechState, pt: number): TechEvent[] {
  const a = st.active!;
  st.done.push({ id: a.id, start: a.start, dur: Math.max(0, pt - a.start), strokes: a.strokes });
  st.active = null;
  return [{ type: 'end', drill: a.id }];
}

/** Slots to pass over: their time is up (e.g. while paused), or the main part ends before them. */
const isOver = (s: TechSlot, pt: number) => !!s.skip || s.start + s.dur <= pt;

/** Distance workouts: the end of the main part moved (or was reached, `final`). Drills that would not fit any more are
 *  skipped, a running one ends with the main part, and the cool-down sequence moves along. */
export function fitSlots(st: TechState, plan: Plan, final: boolean) {
  const end = plan.total - plan.cool;
  st.slots.forEach((s, i) => {
    if (s.phase === 'cool' && s.steps) { s.start = coolStart(plan, s.steps); s.dur = plan.total - s.start; return; }
    if (s.phase === 'warm' || i < st.next) return;
    // an announced drill still starts, unless the main part is over
    s.skip = final || (i > st.previewed ? s.start + s.dur > end : false);
  });
  if (final && st.active) st.active.end = Math.min(st.active.end, end);
}

/** Index of the slot that starts at `pt` if nothing is running (so its drill can still be re-picked), else -1. */
export function dueSlot(st: TechState, pt: number): number {
  if (st.active) return -1;
  let i = st.next;
  while (i < st.slots.length && isOver(st.slots[i], pt)) i++;
  return i < st.slots.length && pt >= st.slots[i].start ? i : -1;
}

/** Index of the next slot whose drill is due to be announced (within `PREVIEW_SEC` of its start, not announced
 *  yet, no drill running), else -1. Build-up sequences are not announced: each stage is explained as it comes. */
export function previewDue(st: TechState, pt: number): number {
  if (st.active) return -1;
  let i = st.next;
  while (i < st.slots.length && isOver(st.slots[i], pt)) i++;
  const slot = st.slots[i];
  if (!slot || slot.steps || !st.picks[i] || i <= st.previewed) return -1;
  return pt >= slot.start - PREVIEW_SEC && pt < slot.start ? i : -1;
}

/** Seconds of plan time until the announced drill starts, or null when none is coming up. */
export function previewLeft(st: TechState | null, pt: number): { drill: DrillId; left: number } | null {
  if (!st || st.active || st.previewed < 0 || st.previewed < st.next) return null;
  const slot = st.slots[st.previewed], id = st.picks[st.previewed];
  if (!slot || !id || pt >= slot.start) return null;
  return { drill: id, left: slot.start - pt };
}

/** Every frame: announce the next drill a minute ahead, start a slot that has begun, end a drill whose time is up,
 *  remind halfway through timed drills. */
export function techTick(st: TechState, pt: number): TechEvent[] {
  const ev: TechEvent[] = [];
  const a = st.active;
  if (a) {
    if (pt >= a.end) return finish(st, pt);
    if (a.total == null && !a.steps && !a.reminded && pt >= (a.start + a.end) / 2) { a.reminded = true; ev.push({ type: 'remind', drill: a.id }); }
    return ev;
  }
  const p = previewDue(st, pt);
  if (p >= 0) { st.previewed = p; return [{ type: 'preview', drill: st.picks[p]! }]; }
  // skip slots that passed without being started (e.g. while paused)
  while (st.next < st.slots.length && isOver(st.slots[st.next], pt)) st.next++;
  const slot = st.slots[st.next];
  if (slot && pt >= slot.start) return begin(st, st.next, pt);
  return ev;
}

/** After every stroke: count, change the stage, remind halfway, end stroke-counted drills. */
export function techStroke(st: TechState, pt: number): TechEvent[] {
  const a = st.active;
  if (!a) return [];
  a.strokes++; a.stepStrokes++;
  if (a.steps) {
    const cur = a.steps[a.step];
    if (cur.strokes > 0 && a.stepStrokes >= cur.strokes) {
      if (a.step + 1 >= a.steps.length) return finish(st, pt);
      a.step++; a.stepStrokes = 0;
      const nx = a.steps[a.step];
      return [{ type: 'stage', n: a.step + 1, drill: nx.drill, strokes: nx.strokes }];
    }
    return [];
  }
  if (a.total != null) {
    if (a.strokes >= a.total) return finish(st, pt);
    if (!a.reminded && a.strokes >= Math.ceil(a.total / 2)) { a.reminded = true; return [{ type: 'remind', drill: a.id }]; }
  }
  return [];
}

/** Targets during a drill: `power: false` = no power target (warm-up build-up, legs only, pauses …).
 *  `pt` (plan time) selects the current step of a rate ladder. */
export function drillTargets(seg: Pick<Segment, 'watt' | 'spm'>, a: ActiveDrill | null, pt?: number): { watt: number; spm: number; power: boolean } {
  if (!a) return { watt: seg.watt, spm: seg.spm, power: true };
  const cur = drillById(currentDrill(a)!);
  const t: DrillTargets = { ...drillById(a.id).targets, ...cur.targets };
  let spm = seg.spm;
  if (t.spm != null) spm = Math.min(spm, t.spm);
  if (t.spmSet != null) spm = t.spmSet;
  if (t.spmDelta != null) spm += t.spmDelta;
  if (t.spmLadder?.length) {
    const n = t.spmLadder.length, part = Math.max(1, (a.end - a.start) / n);
    const k = pt == null ? 0 : Math.min(n - 1, Math.max(0, Math.floor((pt - a.start) / part)));
    spm += t.spmLadder[k];
  }
  const power = t.powerFactor !== null;
  const watt = t.powerFactor != null ? Math.round(seg.watt * t.powerFactor) : seg.watt;
  return { watt, spm, power };
}

/** Pacer figure range of motion right now (1 = full slide). */
export const drillRange = (a: ActiveDrill | null): number => {
  const id = currentDrill(a);
  return id ? drillById(id).motion?.range ?? 1 : 1;
};

/** Strokes left in the current drill or stage, or null for timed drills. */
export function strokesLeft(a: ActiveDrill | null): number | null {
  if (!a) return null;
  if (a.steps) { const s = a.steps[a.step]; return s.strokes > 0 ? Math.max(0, s.strokes - a.stepStrokes) : null; }
  return a.total != null ? Math.max(0, a.total - a.strokes) : null;
}
