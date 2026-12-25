/** Pure helpers of the new training view (Plan 5): target bands for the gauges, the gap text, segment progress,
 *  force fields and the per-stroke latch. No DOM access, so everything here is tested. */
import { clamp } from '../format';
import { ISSUE_REGION } from '../coach/phrases';
import type { CurveAnalysis } from '../analysis/curve';
import { samePhase, segAt, type Plan, type SegKind, type Segment } from '../training/plan';
import type { Tone } from './viewStyle';
import type { TestState } from '../training/game';
import type { Messages } from '../i18n/locales/en';

export type Band = [number, number];

/** Green target range of the watts and stroke-rate gauges. Mirrors `computeZone` (training/zones.ts): power is on
 *  target from 90 % (warm-up/cool-down: from 0) up to 125 % (warm-up/cool-down 135 %, hard segments: no upper limit);
 *  stroke rate ±2 (warm-up/cool-down: anything up to +4, sprint: no upper limit). `power: false` = no power target (some drills). */
export function targetBands(kind: SegKind, watt: number, spm: number, power = true): { power: Band | null; rate: Band } {
  const easy = kind === 'warm' || kind === 'cool';
  const hard = kind === 'sprint' || kind === 'work' || kind === 'step';
  const pw: Band | null = !power || !watt ? null : easy ? [0, watt * 1.35] : [watt * 0.9, hard ? Infinity : watt * 1.25];
  const rate: Band = easy ? [0, spm + 4] : [spm - 2, kind === 'sprint' ? Infinity : spm + 2];
  return { power: pw, rate };
}

/** Focus view: warm-up, cool-down and technique drills show only the rowing figure (they are about the movement,
 *  not about watts, stroke rate or the race). */
export const focusView = (kind: SegKind, drill: boolean) => drill || kind === 'warm' || kind === 'cool';

/** Value range of a gauge around its target. */
export function gaugeRange(kind: 'power' | 'rate', target: number): Band {
  if (kind === 'rate') { const t = target || 20; return [Math.max(0, t - 10), t + 10]; }
  return [0, Math.max(50, (target || 50) * 1.6)];
}

/** Is a value inside a band? */
export const inBand = (v: number, b: Band | null) => (b ? v >= b[0] && v <= b[1] : true);

/** Gap to the coach boat as a large number: "+12 m" (ahead, green) / "−8 m" (behind, orange). */
export function gapInfo(gap: number): { text: string; tone: Tone } {
  const r = Math.round(gap);
  if (r === 0) return { text: '0 m', tone: 'ok' };
  return { text: `${r > 0 ? '+' : '−'}${Math.abs(r)} m`, tone: r > 0 ? 'ok' : 'off' };
}

export interface SegmentInfo {
  index: number;
  seg: Segment;
  next: Segment | null;
  /** 0–1 through the phase (steady segments at the same rate count as one) */
  frac: number;
  /** left in the phase: seconds, or metres in the last main segment of a distance workout */
  left: number;
  /** until the next segment (or the finish): seconds or metres */
  nextIn: number;
  unit: 's' | 'm';
}

/** Where we are in the plan: current segment, progress and what comes next, on the clock. `metresLeft`: distance
 *  workouts in their main part; the last segment before the cool-down ends with the distance and counts metres. */
export function segmentInfo(plan: Plan, pt: number, metresLeft: number | null = null): SegmentInfo {
  const index = segAt(plan, pt), seg = plan.segs[index];
  // steady segments at the same rate are one phase
  let a = index, b = index;
  while (samePhase(plan.segs[a - 1], seg)) a--;
  while (samePhase(plan.segs[b + 1], seg)) b++;
  const start = plan.segs[a].start, end = plan.segs[b].start + plan.segs[b].dur, next = plan.segs[b + 1] ?? null;
  const frac = end > start ? clamp((pt - start) / (end - start), 0, 1) : 0;
  if (metresLeft != null && next?.kind === 'cool' && seg.kind !== 'cool' && seg.kind !== 'warm') {
    const left = Math.round(metresLeft);
    return { index, seg, next, frac, left, nextIn: left, unit: 'm' };
  }
  const left = Math.max(0, end - pt);
  return { index, seg, next, frac, left, nextIn: left, unit: 's' };
}

/** Step test: what the rower works towards – the goal step during the steps, the result in the cool-down.
 *  Empty outside tests. */
export function testGoalText(test: TestState | null, seg: Segment, V: Messages['view']): string {
  if (!test || !test.goal) return '';
  if (test.result) return V.testCool(test.result.map);
  const g = test.goal;
  if (seg.kind !== 'step') return V.testIntro(g.step);
  const n = seg.n ?? 1;
  if (n < g.step) return V.testGoal(g.step, g.watt, g.step - n);
  return n === g.step ? V.testAtGoal : V.testBeyond;
}

/** The whole workout as a timeline: the segments to show, their total and where we are (0–1). The open-ended step
 *  test shows its steps only up to two past the goal step (further while you keep going), so the bar is not
 *  mostly steps nobody reaches; after the test the plan already ends with the cool-down. */
export function timelineView(plan: Plan, test: TestState | null, pt: number): { segs: Segment[]; total: number; frac: number } {
  let segs = plan.segs;
  if (test?.goal && !test.result) {
    const cur = plan.segs[segAt(plan, pt)];
    const last = Math.max(test.goal.step + 2, (cur.kind === 'step' ? cur.n ?? 0 : 0) + 1);
    segs = plan.segs.filter((s) => s.kind !== 'step' || (s.n ?? 0) <= last);
  }
  const total = segs.reduce((a, s) => a + s.dur, 0);
  return { segs, total, frac: total > 0 ? clamp(pt / total, 0, 1) : 0 };
}

export type Region = 'legs' | 'back' | 'arms';
export const REGIONS: Region[] = ['legs', 'back', 'arms'];

/** Colors of the legs/back/arms fields for the last stroke: the region with the main fault is orange, all green when
 *  the curve is clean, neutral before the first curve. A fault of the whole stroke marks all three. */
export function forceFields(a: CurveAnalysis | null | undefined): Record<Region, Tone> {
  if (!a) return { legs: 'neutral', back: 'neutral', arms: 'neutral' };
  const r = a.issues.length ? ISSUE_REGION[a.issues[0]] : null;
  const tone = (k: Region): Tone => (!r ? 'ok' : r === 'all' || r === k ? 'off' : 'neutral');
  return { legs: tone('legs'), back: tone('back'), arms: tone('arms') };
}

/** Holds displayed values and replaces them at most once per stroke (Plan 5, principle 4). When rowing stops,
 *  the values still follow after `idleMs`, so the display falls to 0 instead of freezing. */
export class StrokeLatch<T> {
  private key: number | null = null;
  private at = -Infinity;
  value: T;
  constructor(initial: T, private idleMs = 3000) { this.value = initial; }
  /** Returns true when the value was replaced. */
  update(strokeKey: number, t: number, fresh: () => T): boolean {
    if (strokeKey === this.key && t - this.at < this.idleMs) return false;
    this.key = strokeKey; this.at = t; this.value = fresh();
    return true;
  }
}
