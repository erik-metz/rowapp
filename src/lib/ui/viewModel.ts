/** Pure helpers of the new training view (Plan 5): target bands for the gauges, the gap text, segment progress,
 *  force fields and the per-stroke latch. No DOM access, so everything here is tested. */
import { clamp, speedFromPower } from '../format';
import { ISSUE_REGION } from '../coach/phrases';
import type { CurveAnalysis } from '../analysis/curve';
import { coachDistAt, segAt, type Plan, type SegKind, type Segment } from '../training/plan';
import type { Tone } from './viewStyle';
import type { TestState } from '../training/game';
import type { Messages } from '../i18n/locales/en';

export type Band = [number, number];

/** Green target range of the watts and stroke-rate gauges. Mirrors `computeZone` (training/zones.ts): power is on
 *  target from 90 % (warm-up/cool-down: from 0) up to 125 % (warm-up/cool-down 135 %, hard segments: no upper limit);
 *  stroke rate ±2 (warm-up/cool-down: anything up to +4). `power: false` = no power target (some drills). */
export function targetBands(kind: SegKind, watt: number, spm: number, power = true): { power: Band | null; rate: Band } {
  const easy = kind === 'warm' || kind === 'cool';
  const hard = kind === 'sprint' || kind === 'work' || kind === 'step';
  const pw: Band | null = !power || !watt ? null : easy ? [0, watt * 1.35] : [watt * 0.9, hard ? Infinity : watt * 1.25];
  const rate: Band = easy ? [0, spm + 4] : [spm - 2, spm + 2];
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
  /** 0–1 through the segment */
  frac: number;
  /** left in the segment: seconds (time) or metres (distance mode) */
  left: number;
  /** until the next segment (or the finish): seconds or metres */
  nextIn: number;
  unit: 's' | 'm';
}

/** Where we are in the plan: current segment, progress and what comes next. */
/** `scale`: distance workouts, plan metres per metre rowed (`Game.distScale`). Their warm-up runs on the clock, so it
 *  counts down in seconds like a time workout. */
export function segmentInfo(plan: Plan, pt: number, mode: 'time' | 'dist' | 'test', scale = 1): SegmentInfo {
  const index = segAt(plan, pt), seg = plan.segs[index], next = plan.segs[index + 1] ?? null;
  const frac = seg.dur > 0 ? clamp((pt - seg.start) / seg.dur, 0, 1) : 0;
  if (mode === 'dist' && seg.kind !== 'warm') {
    const end = seg.d0 + seg.v * seg.dur;
    const left = Math.max(0, Math.round((end - coachDistAt(plan, pt)) / (scale || 1)));
    return { index, seg, next, frac, left, nextIn: left, unit: 'm' };
  }
  const left = Math.max(0, seg.start + seg.dur - pt);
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

/** Distance mode: rough seconds until the next segment at the current speed (for "Sprint in 0:48"). */
export const secondsFor = (metres: number, power: number) => metres / Math.max(1, speedFromPower(power));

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
