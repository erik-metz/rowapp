/** Test mode before a workout: walks through every connection and a few strokes with spoken instructions, and measures
 *  what arrives. Everything outside (voice, Bluetooth, clock, buttons) comes in as `SelfTestDeps`, so it is testable.
 *  The results go to the account while it runs (`onUpdate`), so a problem can be looked at afterwards. */
import type { CompanionStatus } from './ble/heartRate';

export const TEST_STEPS = ['rower', 'phone', 'lock', 'record', 'voice', 'normal', 'legs', 'arms', 'hard'] as const;
export type TestStep = (typeof TEST_STEPS)[number];
export type StrokeStep = 'normal' | 'legs' | 'arms' | 'hard';
/** strokes to row per step */
export const STEP_STROKES: Record<StrokeStep, number> = { normal: 8, legs: 6, arms: 6, hard: 5 };

/** Why a step failed, or what to know about it (texts: i18n `selfTest.notes`). */
export type TestNote = 'noStrokes' | 'noApp' | 'oldApp' | 'noWatchApp' | 'noHeartRate' | 'notLocked' | 'gap' | 'notRecording' | 'stuckRecording' | 'notUnderstood';

export interface TestStroke {
  /** W, s, s */
  power: number; drive: number; recovery: number;
  /** work per stroke (J), peak handle force (N), technique score */
  joule: number; peak: number; score: number | null;
  forces: number[];
}
export interface StepResult {
  step: TestStep;
  state: 'running' | 'ok' | 'fail' | 'skipped';
  note?: TestNote;
  /** longest time without a heart rate in the browser (s) */
  gap?: number;
  strokes?: TestStroke[];
  /** raw sensor intervals (µs) of the step */
  impulses?: number[];
  /** companion app before and after the step, and heart rates received during it: [s since the step began, bpm] */
  status?: (CompanionStatus | null)[];
  hr?: [number, number][];
}

/** The heart rate counts as steady while no gap is longer than this (the browser shows "--" after 5 s). */
export const MAX_GAP_SEC = 6;
const LOCK_SEC = 60;

export interface SelfTestDeps {
  now(): number;
  /** speak a text and resolve when it has been said */
  say(key: TestStep | 'done'): Promise<void>;
  /** resolves with the user's yes/no */
  ask(): Promise<boolean>;
  sleep(ms: number): Promise<void>;
  /** distance so far (m) */
  distance(): number;
  companion(): boolean;
  hrConnected(): boolean;
  status(): Promise<CompanionStatus | null>;
  command(cmd: 'start' | 'end'): Promise<void>;
  metronome(on: boolean): void;
  onUpdate(results: StepResult[]): void;
}

/** Median of a list (0 for an empty one). */
export const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y), n = s.length; return !n ? 0 : n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };

export class SelfTest {
  results: StepResult[] = [];
  /** seconds left of a waiting step, for the display */
  left: number | null = null;
  asking = false;
  private stopped = false;
  private skipStep = false;
  private stepAt = 0;
  private lastHr = 0;

  constructor(private d: SelfTestDeps) {}

  get current(): StepResult | null { const r = this.results.at(-1); return r?.state === 'running' ? r : null; }
  /** Go on with the next step. */
  skip() { this.skipStep = true; }
  stop() { this.stopped = true; }

  // ---- what arrives while a step runs ----
  impulses(d: number[]) { (this.current?.impulses)?.push(...d); }
  stroke(s: TestStroke) { const c = this.current; if (c?.strokes) { c.strokes.push(s); this.d.onUpdate(this.results); } }
  heartRate(bpm: number) {
    const c = this.current, t = this.d.now();
    if (c?.hr) c.hr.push([Math.round((t - this.stepAt) / 100) / 10, bpm]);
    this.lastHr = t;
  }

  /** Run all steps; false when it was stopped. */
  async run(): Promise<boolean> {
    for (const step of TEST_STEPS) {
      if (this.stopped) break;
      this.skipStep = false;
      const r: StepResult = { step, state: 'running' };
      this.results.push(r);
      this.stepAt = this.d.now();
      this.d.onUpdate(this.results);
      let note: TestNote | null | 'skip' = null;
      try { note = await this.step(r); } catch (e) { console.warn('self test', step, e); note = 'skip'; }
      this.left = null;
      r.state = this.skipStep || this.stopped || note === 'skip' ? 'skipped' : note ? 'fail' : 'ok';
      if (r.state === 'fail' && note && note !== 'skip') r.note = note;
      this.d.onUpdate(this.results);
    }
    if (this.stopped) return false;
    await this.d.say('done');
    return true;
  }

  /** Wait until `ok` or the time is over; false = time over (or skipped). */
  private async until(ok: () => boolean | Promise<boolean>, sec: number, every = 250): Promise<boolean> {
    const end = this.d.now() + sec * 1000;
    while (!this.stopped && !this.skipStep) {
      if (await ok()) return true;
      const left = end - this.d.now();
      if (left <= 0) return false;
      this.left = Math.ceil(left / 1000);
      await this.d.sleep(every);
    }
    return false;
  }

  /** Watch the heart rate for `sec` seconds; the longest gap in s. */
  private async watchHr(sec: number): Promise<number> {
    let gap = 0;
    const from = this.d.now();
    await this.until(() => { gap = Math.max(gap, this.d.now() - Math.max(from, this.lastHr)); return false; }, sec);
    return Math.round(gap / 100) / 10;
  }

  private async step(r: StepResult): Promise<TestNote | null | 'skip'> {
    const d = this.d;
    switch (r.step) {
      case 'rower': {
        r.impulses = []; r.strokes = [];
        const from = d.distance();
        await d.say('rower');
        return await this.until(() => r.strokes!.length >= 2 && d.distance() > from, 60) ? null : 'noStrokes';
      }
      case 'phone': {
        r.hr = []; r.status = [];
        await d.say('phone');
        // time to connect the phone in the browser as well
        if (!await this.until(() => d.hrConnected(), 120)) return 'noApp';
        const flowing = await this.until(() => r.hr!.length >= 3, 45);
        const s = await d.status();
        r.status.push(s);
        if (!flowing) return s && !s.watch ? 'noWatchApp' : 'noHeartRate';
        if (d.companion() && (!s || (s.watch && s.watch !== s.build))) return 'oldApp';
        return null;
      }
      case 'lock': {
        if (!d.companion() || !this.passed('phone')) return 'skip';
        r.hr = []; r.status = [];
        await d.say('lock');
        const s = await d.status();
        if (s && !await this.until(async () => (await d.status())?.fg === false, 45, 1500)) return 'notLocked';
        r.status.push(await d.status());
        r.gap = await this.watchHr(LOCK_SEC);
        r.status.push(await d.status());
        return r.gap > MAX_GAP_SEC ? 'gap' : null;
      }
      case 'record': {
        if (!d.companion() || !this.passed('phone')) return 'skip';
        r.hr = []; r.status = [];
        await d.say('record');
        const known = await d.status();
        await d.command('start');
        const on = !known || await this.until(async () => !!(await d.status())?.rec, 25, 1000);
        r.status.push(await d.status());
        const during = await this.watchHr(20);
        await d.command('end');
        await d.sleep(3000);
        const after = await this.watchHr(12);
        r.status.push(await d.status());
        r.gap = Math.max(during, after);
        if (!on) return 'notRecording';
        if (known && r.status[1]?.rec) return 'stuckRecording';
        return r.gap > MAX_GAP_SEC ? 'gap' : null;
      }
      case 'voice': {
        d.metronome(true);
        try { await d.sleep(2500); await d.say('voice'); } finally { d.metronome(false); }
        this.asking = true; d.onUpdate(this.results);
        try { return await d.ask() ? null : 'notUnderstood'; } finally { this.asking = false; }
      }
      default: {
        const step = r.step as StrokeStep;
        await d.say(step);
        r.impulses = []; r.strokes = [];
        return await this.until(() => r.strokes!.length >= STEP_STROKES[step], 60) ? null : 'noStrokes';
      }
    }
  }

  private passed(step: TestStep) { const r = this.results.find((x) => x.step === step); return r?.state === 'ok' || r?.note === 'oldApp'; }
}

/** The numbers of a stroke step: medians, without the first stroke (it still gets the flywheel up to speed). */
export function strokeSummary(strokes: TestStroke[]) {
  const s = strokes.length > 2 ? strokes.slice(1) : strokes;
  const med = (f: (x: TestStroke) => number) => median(s.map(f));
  const scores = s.flatMap((x) => (x.score == null ? [] : [x.score]));
  return { n: strokes.length, watt: Math.round(med((x) => x.power)), joule: Math.round(med((x) => x.joule)), peak: Math.round(med((x) => x.peak)),
    score: scores.length ? Math.round(median(scores)) : null };
}
