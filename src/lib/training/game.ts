/** Game / workout. The state (`GameState`) is a plain data object; the display (ui/, React) only reads it.
 *  The flow is unchanged from prototype/app.js (object `game`). Side effects (voice, metronome, saving) and the
 *  texts of the active language go through `GameDeps`, so the logic can be tested without a browser and a 3D scene
 *  can later read the same state. */
import { clamp, kcalPerHour, now, speedFromPower } from '../format';
import { resample, type CurveAnalysis } from '../analysis/curve';
import { ISSUE_KEYS, phrasesFor, type CoachStyle, type IssueKey, type Phrases } from '../coach/phrases';
import { pickCoachHint, type CueState, type RecentStroke } from '../coach/rules';
import type { DeviceState } from '../ble/device';
import type { Messages } from '../i18n/locales/en';
import { evaluateTest, testGoal, testHr, type TestResult } from './fitnessTest';
import type { HistoryRun } from './history';
import { segLabel } from './labels';
import { byRate, coachDistAt, finalizePlan, mainEnd, mainLimit, makePlan, planKey, samePhase, segAt, segWatt, setMainEnd, TECH_SCORED, TEST_COOL_SEC, type Intensity, type Mode, type Plan, type Segment } from './plan';
import { createOpponent, OVERTAKE_BONUS, stepOpponent, TAUNT_GAP_MS, updateLead, type Aggressiveness, type OpponentLines, type OpponentState } from './opponent';
import { computeZone, type PowerZone, type RateZone } from './zones';
import { createTechState, fitSlots, drillTargets, dueSlot, previewDue, previewLeft, techStroke, techTick, type TechEvent, type TechState } from '../technique/engine';
import { planSlots } from '../technique/slots';
import { followPhase, strokePhase, strokeTiming } from '../ui/strokeSync';
import { issueRates, loadDrillLog, mergeRates, pickDrill, recordDrill, type DrillLog, type IssueRates, type SelectContext } from '../technique/select';
import { deviceCaps, descriptionFirst, techKey, type DeviceProfile, type Experience, type TechniqueSettings } from '../technique/settings';
import { eventSpeech, feedbackSpeech, techPrefetch } from '../technique/texts';
import type { DrillId, Requirement } from '../technique/catalog';
import { baselineRecovery, checkDrill, drillPoints, DRILL_BONUS } from '../technique/check';

export interface StrokeLogEntry {
  t: number; p: number; spm: number; q: number | null; inZone: boolean; dr: number; rc: number;
  seg: Segment['kind']; c: number[] | null; is: IssueKey[] | null;
  /** technique drill running during this stroke (excluded from "on target %") */
  drill?: DrillId;
  /** heart rate (bpm) at the stroke, null without a strap */
  hr: number | null;
}
export interface SegStat { strokes: number; inZone: number; pSum: number; spmSum: number; powerOk: number }
export interface TestState {
  lowFor: number; lowStart: number | null; warned: number; result: TestResult | null;
  /** workout time at which the last step was lost (the cool-down follows) */
  failT: number | null;
  /** the step to reach, shown so the test is not open-ended */
  goal: { step: number; watt: number } | null;
  /** a heart rate was seen during this test (only then does losing it stop the test) */
  hadHr: boolean;
  /** seconds without a heart rate so far */
  hrGap: number;
  /** the test was stopped because the heart rate was lost */
  hrLost: boolean;
}

/** Seconds without a heart rate after which a step test stops: on top of the 5 s until a reading counts as stale,
 *  this covers the strap's automatic reconnect (ble/heartRate.ts), so a short dropout does not end the test. */
export const TEST_HR_LOST_SEC = 15;

export interface GameState {
  active: boolean; finished: boolean; started: boolean; paused: boolean;
  plan: Plan | null; mode: Mode; amount: number; intensity: Intensity; ref: number; key: string;
  elapsed: number; lastTick: number; startDist: number; startStrokes: number | null; dispDist: number;
  /** distance rowed when the warm-up ended; null before */
  warmDist: number | null;
  /** distance workouts: the distance is rowed, the cool-down runs */
  mainDone: boolean;
  /** workout time of the last look at when the distance will be done (`Game.fitDistance`) */
  fitAt: number;
  score: number; streak: number; kcal: number; segIdx: number;
  strokeLog: StrokeLogEntry[]; track: [number, number][]; bestGhost: HistoryRun | null;
  pSmooth: number; sprintAnnounced: number; phi: number;
  /** share of the drive in your stroke cycle (for the animation) */
  driveFrac: number; bestCurve: CurveAnalysis | null; lastTrackT: number;
  strokeLen: number; cue: CueState; recent: RecentStroke[];
  test: TestState | null; segStats: SegStat[];
  /** banner above the scene: visible until `until` (ms, performance.now) */
  banner: { text: string; until: number };
  /** display for the last force curve */
  curve: { score: number | null; tip: string; focus: string };
  /** technique drills (Plan 10/7); null when technique is off */
  tech: TechState | null;
  /** coach boat as an opponent (plan 9); the scene reads its position */
  opponent: OpponentState;
}

export interface GameConfig {
  mode: Mode; amount: number; intensity: Intensity; ref: number; best: boolean; voice: boolean; coachStyle: CoachStyle;
  technique?: TechniqueSettings; device?: DeviceProfile; experience?: Experience;
  /** coach boat aggressiveness 0–3 (0 = follows the plan exactly, the behaviour before plan 9) */
  opponent?: Aggressiveness;
}

export interface GameDeps {
  dev: DeviceState;
  forces: { analyses: (CurveAnalysis | null)[]; lastAt: number; reset(): void };
  voice: { on: boolean; say(t: string): unknown; hint(t: string): boolean; prefetch(t: string[]): unknown };
  bestRun(key: string): HistoryRun | null;
  style(): CoachStyle;
  /** texts of the active language */
  messages(): Messages;
  /** workout starts: start metronome and keep-awake */
  onStart(): void;
  /** workout ends: stop metronome/keep-awake, show the result */
  onFinish(aborted: boolean): void;
  /** the first strokes were rowed and the workout clock starts (e.g. start the Apple Watch workout) */
  onRowing?(): void;
  /** current heart rate in bpm, null if none (no strap or no recent reading) */
  hr?: () => number | null;
  now?: () => number;
  /** random numbers for the drill selection (seeded in tests) */
  random?: () => number;
  /** does the machine send force curves? */
  forceCurve?: () => boolean;
  /** when each drill was last done (localStorage by default) */
  drillLog?: { get(): DrillLog; record(id: DrillId, at: number): void };
  /** "by need": issue rates of the last sessions (from the history) */
  pastIssues?: () => IssueRates;
  /** maximum power of the last step test (sets the goal step of the next one) */
  lastTestMap?: () => number | null;
}

/** Points per drill stroke; finishing a drill and meeting its check give more (technique/check.ts). */
export const DRILL_STROKE_POINTS = 5;
export { DRILL_BONUS };
/** "by need" looks at this many recent strokes outside drills */
const NEED_STROKES = 50;

/** Lowering unreachable targets: strokes needed to judge a segment, and the most one step takes off. */
const EASE_STROKES = 12, EASE_MIN = 0.8;
/** Targets never fall below this share of what the plan first asked for. */
const EASE_FLOOR = 0.6;

const BANNER_MS = 3500;

export function createGameState(initialTip = ''): GameState {
  return {
    active: false, finished: false, started: false, paused: true,
    plan: null, mode: 'time', amount: 30, intensity: 'mod', ref: 60, key: '',
    elapsed: 0, lastTick: 0, startDist: 0, startStrokes: 0, dispDist: 0, warmDist: null, mainDone: false, fitAt: 0,
    score: 0, streak: 0, kcal: 0, segIdx: -1, strokeLog: [], track: [], bestGhost: null,
    pSmooth: 0, sprintAnnounced: -1, phi: 0, driveFrac: 1 / 3, bestCurve: null, lastTrackT: -99, strokeLen: 0,
    cue: { at: 0, key: null, n: {}, goodAt: 0 }, recent: [], test: null, segStats: [],
    banner: { text: '', until: 0 },
    curve: { score: null, tip: initialTip, focus: '' },
    tech: null,
    opponent: createOpponent(),
  };
}

export class Game {
  s: GameState = createGameState();
  constructor(private d: GameDeps) {}

  private now() { return (this.d.now || now)(); }
  private m(): Messages { return this.d.messages(); }
  private P(): Phrases { return phrasesFor(this.m().coach, this.d.style()); }
  private O(): OpponentLines { return this.m().opponent[this.d.style() || 'friendly']; }

  start(cfg: GameConfig) {
    const s = this.s, d = this.d;
    const { mode, amount } = cfg;
    s.mode = mode; s.amount = amount; s.intensity = cfg.intensity; s.ref = cfg.ref;
    s.plan = makePlan(mode, amount, s.intensity, s.ref);
    s.key = techKey(planKey(mode, amount, s.intensity), mode === 'test' ? undefined : cfg.technique);
    s.test = mode === 'test'
      ? { lowFor: 0, lowStart: null, warned: -1, result: null, failT: null, hadHr: false, hrGap: 0, hrLost: false,
        goal: testGoal(s.plan.test!, d.lastTestMap?.() || Math.round(cfg.ref / 0.72)) }
      : null;
    s.bestGhost = cfg.best ? d.bestRun(s.key) : null;
    const t = this.now();
    Object.assign(s, { active: true, finished: false, started: false, paused: true, elapsed: 0, score: 0, streak: 0, kcal: 0,
      segIdx: -1, strokeLog: [], track: [[0, 0]], pSmooth: 0, sprintAnnounced: -1, phi: 0, driveFrac: 1 / 3, bestCurve: null, lastTrackT: -99, dispDist: 0, warmDist: null, mainDone: false, fitAt: 0, strokeLen: 0,
      cue: { at: t, key: null, n: {}, goodAt: t }, recent: [],
      banner: { text: '', until: 0 }, curve: { score: null, tip: this.m().game.tipInitial, focus: '' }, tech: this.planTechnique(cfg),
      opponent: createOpponent(cfg.opponent ?? 0) });
    s.startDist = d.dev.distance; s.startStrokes = d.dev.strokes;
    d.forces.reset();
    s.segStats = s.plan.segs.map(() => ({ strokes: 0, inZone: 0, pSum: 0, spmSum: 0, powerOk: 0 }));
    d.voice.on = cfg.voice;
    const ph = this.P();
    d.voice.say(ph.ready());
    const op = this.O();
    d.voice.prefetch([
      ...prefetchTexts(s.plan, ph, !!s.test),
      ...(s.tech ? techPrefetch(this.m().technique, this.d.style(), s.tech) : []),
      ...(s.opponent.level ? [...op.overtake, ...op.attack, ...op.passed] : []),
    ]);
    s.lastTick = t;
    d.onStart();
  }

  dist() { return Math.max(0, this.d.dev.distance - this.s.startDist); }
  /** Where the workout is in the plan (plan seconds): always the workout clock, also in distance workouts. */
  planTime() { return this.s.elapsed; }
  /** Metres rowed in the main part (without the warm-up). */
  mainDist() { const s = this.s; return s.warmDist == null ? 0 : Math.max(0, s.dispDist - s.warmDist); }
  /** Distance workouts: metres of the main part still to row. */
  metresLeft() { return Math.max(0, this.s.amount - this.mainDist()); }

  /** Distance workouts: the plan runs on the clock, and its main part ends when the distance is rowed. Until then the
   *  end is an estimate from the pace so far, which moves the cool-down in the timeline. */
  private fitDistance() {
    const s = this.s, plan = s.plan!;
    if (s.mode !== 'dist' || s.warmDist == null || s.mainDone) return;
    if (this.metresLeft() <= 0) {
      s.mainDone = true;
      this.moveMainEnd(s.elapsed);
      return;
    }
    const end = mainEnd(plan);
    if (s.elapsed - s.fitAt < 1 && s.elapsed < end - 1) return;
    s.fitAt = s.elapsed;
    // pace so far against the coach boat's; the first few hundred metres say little
    const coach = coachDistAt(plan, s.elapsed) - coachDistAt(plan, plan.warm);
    const pace = clamp((this.mainDist() + 300) / (coach + 300), 0.3, 2);
    let left = this.metresLeft() / pace, t = plan.warm, est = mainLimit(plan);
    for (const x of plan.main!.segs) {
      const from = Math.max(t, s.elapsed), until = t + x.dur;
      t = until;
      if (until <= from) continue;
      const v = speedFromPower(segWatt(x, s.ref));
      if (v * (until - from) >= left) { est = from + left / v; break; }
      left -= v * (until - from);
    }
    est = Math.max(est, s.elapsed + 2);
    if (Math.abs(est - end) > 10 || end - s.elapsed < 20) this.moveMainEnd(est);
  }
  private moveMainEnd(at: number) {
    const s = this.s, plan = s.plan!;
    setMainEnd(plan, at, s.ref);
    while (s.segStats.length < plan.segs.length) s.segStats.push({ strokes: 0, inZone: 0, pSum: 0, spmSum: 0, powerOk: 0 });
    if (s.tech) fitSlots(s.tech, plan, s.mainDone);
  }
  currentTarget() {
    const pt = this.planTime();
    const seg = this.s.plan!.segs[segAt(this.s.plan!, pt)];
    const a = this.s.tech?.active ?? null;
    if (!a) return { watt: seg.watt, spm: seg.spm, seg };
    const t = drillTargets(seg, a, pt);
    return { watt: t.watt, spm: t.spm, seg };
  }

  /** selection settings of the running workout (for re-picking "by need" when a slot starts) */
  private techSel: { t: TechniqueSettings; caps: Set<Requirement>; past: IssueRates } | null = null;

  /** Technique slots and one drill per slot, chosen up front so their phrases can be prefetched. */
  private planTechnique(cfg: GameConfig): TechState | null {
    const t = cfg.technique;
    this.techSel = null;
    const plan = this.s.plan!;
    // the step test gets the build-up warm-up only (no drills between the steps)
    if (!t || !(cfg.mode === 'test' ? t.warmup : t.on || t.warmup)) return null;
    // distance workouts: also place drills after the estimated end, in case the distance takes longer
    const end = mainEnd(plan);
    if (plan.main) setMainEnd(plan, Math.min(mainLimit(plan), plan.warm + (end - plan.warm) * 1.5), cfg.ref);
    const slots = planSlots(plan, cfg.mode === 'test' ? { ...t, on: false } : t);
    if (plan.main) setMainEnd(plan, end, cfg.ref);
    if (!slots.length) return null;
    const caps = deviceCaps(cfg.device ?? { type: 'other', straps: false }, !!this.d.forceCurve?.());
    this.techSel = { t, caps, past: t.select === 'need' ? this.d.pastIssues?.() ?? {} : {} };
    const session: DrillId[] = [];
    const picks = slots.map((slot) => {
      if (slot.steps) return slot.phase === 'cool' ? 'reverse-pick' : 'pick-drill';
      const d = pickDrill(this.selectContext(slot.phase, session, this.techSel!.past));
      if (d) session.push(d.id);
      return d ? d.id : null;
    });
    const st = createTechState(slots, picks, descriptionFirst(cfg.experience));
    if (plan.main) fitSlots(st, plan, false);
    return st;
  }

  private selectContext(phase: SelectContext['phase'], session: DrillId[], need: IssueRates): SelectContext {
    const { t, caps } = this.techSel!;
    const log = (this.d.drillLog ?? { get: loadDrillLog }).get();
    return {
      phase, level: t.level, optIn: t.optIn, caps, log, session, now: Date.now(), random: this.d.random ?? Math.random,
      need: t.select === 'need' ? need : undefined, chosen: t.select === 'choose' && t.chosen.length ? t.chosen : undefined,
    };
  }

  /** "By need": when a drill is announced (or its slot starts without an announcement), pick again with the issues
   *  of the strokes rowed so far in this session. Keeps the planned (prefetched) drill unless another one clearly
   *  fits better; never changes a drill that was already announced. */
  private repickByNeed(pt: number) {
    const st = this.s.tech, sel = this.techSel;
    if (!st || !sel || sel.t.select !== 'need') return;
    const p = previewDue(st, pt), due = dueSlot(st, pt);
    const i = p >= 0 ? p : due >= 0 && due > st.previewed ? due : -1;
    if (i < 0 || st.slots[i].steps) return;
    const recent = this.s.strokeLog.filter((x) => !x.drill).slice(-NEED_STROKES);
    if (recent.length < 10) return;
    const need = mergeRates(issueRates(recent), sel.past);
    const session = st.done.map((d) => d.id);
    const d = pickDrill(this.selectContext(st.slots[i].phase, session, need));
    if (d) st.picks[i] = d.id;
  }

  /** Is a technique drill running? */
  drillActive() { return !!this.s.tech?.active; }

  private techEvents(ev: TechEvent[]) {
    const s = this.s, m = this.m(), tt = m.technique, st = s.tech!;
    for (const e of ev) {
      this.d.voice.say(eventSpeech(tt, this.d.style(), e, st.descFirst));
      if (e.type === 'preview') this.banner(tt.ui.upcomingBanner(tt.names[e.drill]));
      else if (e.type === 'start') {
        this.banner(tt.ui.label(tt.names[e.drill]));
        (this.d.drillLog ?? { record: recordDrill }).record(e.drill, Date.now());
        // baseline for pause drills: the recovery of the last strokes before the drill
        st.baseRc = baselineRecovery(s.strokeLog.filter((x) => !x.drill).slice(-8).map((x) => x.rc));
      } else if (e.type === 'stage') this.banner(tt.ui.label(tt.names[e.drill]));
      else if (e.type === 'end') this.drillEnd(e.drill);
      s.cue.at = this.now();
    }
  }

  /** Measure the finished drill, give its points and one feedback sentence (Plan 10.5). */
  private drillEnd(id: DrillId) {
    const s = this.s, st = s.tech!, tt = this.m().technique;
    const r = checkDrill(id, st.samples, st.baseRc);
    const pts = drillPoints(r);
    s.score += pts;
    const done = st.done[st.done.length - 1];
    if (done) Object.assign(done, r ? { check: r.kind, value: r.value, ok: r.ok } : {}, { points: pts });
    st.samples = [];
    this.banner(r?.ok ? tt.ui.doneGood(pts) : tt.ui.done(pts));
    if (r) this.d.voice.say(feedbackSpeech(tt, this.d.style(), r.kind, r.ok));
  }

  tick() {
    const s = this.s, dev = this.d.dev;
    const t = this.now(), dt = Math.min(0.25, (t - s.lastTick) / 1000); s.lastTick = t;
    if (!s.active || s.finished) return;
    const plan = s.plan!;
    const activeRowing = t - dev.lastActivity < 6000;
    if (!s.started && activeRowing && dev.lastActivity > 0 && this.dist() > 0.5) {
      s.started = true; s.paused = false;
      this.d.voice.say(this.P().go(plan.segs[0]));
      this.d.onRowing?.();
    }
    if (s.started) {
      const shouldPause = !activeRowing;
      if (shouldPause !== s.paused) s.paused = shouldPause;
      if (!s.paused) {
        s.elapsed += dt;
        s.kcal += (kcalPerHour(s.pSmooth || dev.power) / 3600) * dt;
      }
    }
    // smooth the displayed distance (BLE reports about once per second)
    const p = activeRowing ? dev.power : 0;
    const extra = Math.min(1.2, (t - dev.lastDistAt) / 1000) * speedFromPower(p);
    const est = this.dist() + (activeRowing ? extra : 0);
    if (est > s.dispDist) s.dispDist += (est - s.dispDist) * Math.min(1, dt * 3);
    if (s.warmDist == null && s.started && s.elapsed >= plan.warm) s.warmDist = s.dispDist;
    if (s.started) this.fitDistance();
    if (s.started && s.elapsed - s.lastTrackT >= 2) { s.track.push([+s.elapsed.toFixed(1), +s.dispDist.toFixed(1)]); s.lastTrackT = s.elapsed; }
    // rowing motion for the animation
    // in step with the person on the machine: anchored to the last stroke report (ui/strokeSync.ts)
    if (activeRowing && dev.lastStrokeAt > 0) {
      const { drive, cycle } = strokeTiming(dev.drive, dev.recovery, dev.spm);
      s.driveFrac = drive / cycle;
      s.phi = followPhase(s.phi, strokePhase((t - dev.lastStrokeAt) / 1000, drive, cycle), dt, cycle);
    }

    // technique drills: start/end before the segment change, so the drill intro replaces the segment announcement
    const pt = this.planTime(), si = segAt(plan, pt);
    if (s.tech && s.started && !s.paused) { this.repickByNeed(pt); this.techEvents(techTick(s.tech, pt)); }
    // segment change
    if (s.started && si !== s.segIdx) { s.segIdx = si; this.onSegment(si); }
    const seg = plan.segs[si];
    const next = plan.segs[si + 1];
    if (s.started && next && next.kind === 'sprint' && s.sprintAnnounced !== si + 1) {
      const left = next.start - pt;
      if (left <= 5) { s.sprintAnnounced = si + 1; this.banner(this.m().game.sprintSoon); this.d.voice.say(this.P().sprintSoon(next)); s.cue.at = this.now(); }
    }
    if (s.started && !s.paused) this.opponentTick(si, pt, dt, activeRowing);
    if (s.test) this.testHrCheck(dt);
    if (s.finished) return;
    if (s.test && s.started) this.testCheck(seg, dt);
    if (s.finished) return;
    // test cool-down: stopping rowing ends the workout
    if (s.test?.result && s.started && s.paused) { this.finish(); return; }
    // all steps held (rare): the test ends there
    if (s.test && !s.test.result && s.started && s.elapsed >= plan.total) { this.finishTest(s.elapsed); return; }
    // end
    if (s.started && s.elapsed >= plan.total) this.finish();
  }

  /** Row alongside regardless of the segment (e.g. during a technique drill) – or race again. */
  setOpponentAlongside(on: boolean) { this.s.opponent.alongside = on; }

  /** Advance the coach boat and react to overtakes. */
  opponentTick(si: number, pt: number, dt: number, activeRowing: boolean) {
    const s = this.s, plan = s.plan!, o = s.opponent;
    const seg = plan.segs[si], next = plan.segs[si + 1];
    const you = { d: s.dispDist, power: activeRowing ? s.pSmooth || this.d.dev.power : 0 };
    const nextIn = !next ? Infinity : next.start - pt;
    const wasPhase = o.phase;
    stepOpponent(o, you, { seg, into: pt - seg.start, left: seg.start + seg.dur - pt, next, nextIn, alongside: o.alongside || this.drillActive() }, dt, coachDistAt(plan, s.elapsed));
    if (!o.level) return;
    if (o.phase === 'surge' && wasPhase !== 'surge') this.taunt('attack');
    const lead = updateLead(o, s.dispDist);
    const racing = o.phase === 'attack' || o.phase === 'final';
    if (lead === 'you' && racing) {
      const sprintIdx = seg.kind === 'sprint' ? si : si + 1;
      if (o.bonusSeg === sprintIdx) return;
      o.bonusSeg = sprintIdx; o.overtakes++;
      s.score += OVERTAKE_BONUS;
      this.banner(this.m().opponent.overtaken(OVERTAKE_BONUS));
      const list = this.O().overtake;
      this.d.voice.say(list[(o.overtakes - 1) % list.length]);
      s.cue.at = this.now();
    } else if (lead === 'coach' && (racing || o.phase === 'surge')) this.taunt('passed');
  }

  /** Opponent taunts: only as a coach hint (never interrupts), at most every 30 s and not right after an announcement. */
  taunt(kind: 'attack' | 'passed') {
    const t = this.now(), o = this.s.opponent, c = this.s.cue;
    if (t - o.tauntAt < TAUNT_GAP_MS || t - c.at < 8000) return;
    const list = this.O()[kind];
    if (this.d.voice.hint(list[o.taunts % list.length])) { o.tauntAt = t; o.taunts++; c.at = t; }
  }

  /** Step test: ends when the target power is clearly missed for 15 s or rowing stops. */
  testCheck(seg: Segment, dt: number) {
    const s = this.s, T = s.test!;
    if (seg.kind !== 'step') return;
    const into = this.planTime() - seg.start;
    if (s.paused) { this.finishTest(Math.max(seg.start, s.elapsed - 6)); return; }
    const low = s.pSmooth > 0 && s.pSmooth < seg.watt * 0.92 && (into > 15 || seg.n! > 1);
    if (low) {
      if (T.lowStart == null) T.lowStart = s.elapsed;
      T.lowFor += dt;
      if (T.lowFor > 4 && T.warned !== seg.n) { T.warned = seg.n!; this.banner(this.m().game.hold(seg.watt)); this.d.voice.say(this.P().testLow(seg)[seg.n! % 2]); }
      if (T.lowFor >= 15) this.finishTest(T.lowStart);
    } else { T.lowFor = 0; T.lowStart = null; }
  }
  /** Step test with a strap: the heart rate is part of the result (maximum and threshold heart rate), so a test
   *  that loses it stops instead of running on without it. Once the result is in, the cool-down runs on. */
  testHrCheck(dt: number) {
    const T = this.s.test!;
    if (T.result) return;
    if (this.d.hr?.() != null) { T.hadHr = true; T.hrGap = 0; return; }
    if (!T.hadHr) return;
    T.hrGap += dt;
    if (T.hrGap < TEST_HR_LOST_SEC) return;
    T.hrLost = true;
    this.banner(this.m().game.testHrLost);
    this.finish(true);
  }
  finishTest(failT: number) {
    const s = this.s, T = s.test!;
    if (T.result) return;
    T.result = evaluateTest(s.plan!, failT, s.strokeLog);
    if (!T.result) { this.finish(true); return; }
    T.failT = failT;
    this.startTestCooldown();
  }
  /** After the last step: the plan ends with an easy cool-down; the result is already known and announced. */
  startTestCooldown() {
    const s = this.s, plan = s.plan!, T = s.test!;
    const i = segAt(plan, s.elapsed), cur = plan.segs[i];
    plan.segs = plan.segs.slice(0, i + 1);
    cur.dur = Math.max(1, s.elapsed - cur.start);
    const cool: Segment = { kind: 'cool', name: 'cool', part: 1, parts: 1, dur: TEST_COOL_SEC, pf: 0.4, spm: 18, start: cur.start + cur.dur, watt: 0, v: 0, d0: 0 };
    plan.segs.push(cool);
    plan.cool = TEST_COOL_SEC; plan.total = cool.start + cool.dur;
    finalizePlan(plan, s.ref);
    s.segStats = [...s.segStats.slice(0, i + 1), { strokes: 0, inZone: 0, pSum: 0, spmSum: 0, powerOk: 0 }];
    s.segIdx = plan.segs.length - 1; // announced here, not as a plain segment change
    this.banner(this.m().view.testCool(T.result!.map));
    this.d.voice.say(this.P().testEnd(T.result!.map));
    this.s.cue.at = this.now();
  }

  /** Steady targets that stayed out of reach for a whole segment are lowered for the rest of the workout: chasing an
   *  unreachable number only means pulling harder and harder. (The steady power itself stays; the result suggests it.) */
  private easeTargets(i: number) {
    const s = this.s, plan = s.plan!, prev = plan.segs[i - 1], st = s.segStats[i - 1];
    if (s.test || !prev || !st || (prev.kind !== 'base' && prev.kind !== 'work') || st.strokes < EASE_STROKES) return;
    const share = st.pSum / st.strokes / prev.watt;
    if (share >= 0.9) return;
    const f = Math.max(EASE_MIN, share + 0.03), from = plan.segs[i].start - 0.5;
    const ease = (x: Segment) => { x.ease = Math.max(EASE_FLOOR, (x.ease ?? 1) * f); };
    let t = plan.warm;
    for (const x of plan.main?.segs ?? []) { if (t >= from) ease(x); t += x.dur; }
    for (const x of plan.segs) if (x.start >= from) ease(x);
    finalizePlan(plan, s.ref);
  }

  onSegment(i: number) {
    const s = this.s, plan = s.plan!;
    this.easeTargets(i);
    const seg = plan.segs[i];
    const prev = plan.segs[i - 1];
    if (prev && prev.kind === 'sprint') {
      const st = s.segStats[i - 1];
      if (st.strokes && st.powerOk / st.strokes >= 0.6) { s.score += 50; this.banner(this.m().game.sprintDone); this.d.voice.say(this.P().sprintDone()); }
      else { this.banner(this.m().game.sprintMissed); this.d.voice.say(this.P().sprintMiss()); }
      if (seg.kind !== 'sprint') setTimeout(() => this.announce(seg), 2200);
      return;
    }
    // steady rowing goes on at the same rate: nothing to announce, the watts change by a few
    if (samePhase(prev, seg)) return;
    this.announce(seg);
  }
  announce(seg: Segment) {
    if (this.drillActive()) return; // the drill has the floor; its end sentence leads back
    const label = segLabel(seg, this.m());
    this.banner(byRate(seg) ? `${label} · ${seg.watt} W` : this.m().game.segment(label, seg.watt, seg.spm));
    // a drill is being announced: the new targets show on screen, the explanation is not cut off
    if (previewLeft(this.s.tech, this.planTime())) return;
    this.d.voice.say(this.P().seg(seg));
    this.s.cue.at = this.now();
  }

  zone(): { pz: PowerZone; sz: RateZone; tg: ReturnType<Game['currentTarget']> } {
    const tg = this.currentTarget();
    return { ...computeZone(tg.seg, this.s.pSmooth, this.d.dev.spm), tg };
  }

  onStroke() {
    const s = this.s, dev = this.d.dev, forces = this.d.forces;
    if (!s.active || s.finished || !s.started) return;
    s.pSmooth = s.pSmooth ? s.pSmooth * 0.5 + dev.power * 0.5 : dev.power;
    if (s.tech?.active) { this.drillStroke(); return; }
    const { pz, sz } = this.zone();
    const inZone = pz === 'ok' && sz === 'ok';
    s.streak = inZone ? s.streak + 1 : 0;
    const a = forces.analyses[forces.analyses.length - 1];
    const fresh = !!a && this.now() - forces.lastAt < 2500;
    const q = fresh ? a!.score : 0;
    const kind = s.plan!.segs[Math.max(0, s.segIdx)].kind;
    // the force curve only counts where the stroke is rowed for real: not in warm-up and cool-down
    const tq = TECH_SCORED(kind) ? q / 20 : 0;
    const pts = Math.round(((pz === 'ok' ? 10 : 0) + (sz === 'ok' ? 5 : 0) + tq) * (1 + Math.min(s.streak, 20) * 0.05));
    s.score += pts;
    const st = s.segStats[Math.max(0, s.segIdx)];
    st.strokes++; st.pSum += dev.power; st.spmSum += dev.spm; if (inZone) st.inZone++; if (pz === 'ok') st.powerOk++;
    s.strokeLog.push({ t: s.elapsed, p: dev.power, spm: dev.spm, q: fresh ? q : null, inZone, dr: dev.drive, rc: dev.recovery,
      seg: s.plan!.segs[Math.max(0, s.segIdx)].kind,
      c: fresh ? resample(a!.raw, 24).map((v) => Math.round(v)) : null, is: fresh ? a!.issues : null,
      hr: this.d.hr?.() ?? null });
    if (fresh && (!s.bestCurve || a!.score > s.bestCurve.score)) s.bestCurve = a!;
    // estimate the stroke length from the energy per stroke (for the fixed target curve)
    if (fresh && dev.power > 5 && dev.spm > 8) {
      const meanF = a!.raw.reduce((x, y) => x + y, 0) / a!.raw.length;
      const len = clamp((dev.power * 60 / dev.spm) / meanF, 0.6, 2.2);
      s.strokeLen = s.strokeLen ? s.strokeLen * 0.85 + len * 0.15 : len;
    }
    const rushed = dev.drive > 0 && dev.recovery > 0 && dev.recovery < 1.4 * dev.drive;
    s.recent.push({ pz, sz, issues: fresh ? a!.issues : null, q: fresh ? q : null, rushed });
    if (s.recent.length > 6) s.recent.shift();
    this.coach();
  }

  /** Stroke during a drill: flat points, no zone/streak/segment statistics (not counted in "on target %"),
   *  no power/rate/technique hints – only the drill's own reminder and stages. */
  private drillStroke() {
    const s = this.s, dev = this.d.dev, forces = this.d.forces, a = s.tech!.active!;
    const fa = forces.analyses[forces.analyses.length - 1];
    const fresh = !!fa && this.now() - forces.lastAt < 2500;
    const q = fresh ? fa!.score : 0;
    s.score += DRILL_STROKE_POINTS; // drills are about the movement, not about the force curve: no technique points
    const tg = this.currentTarget();
    s.tech!.samples.push({ p: dev.power, spm: dev.spm, dr: dev.drive, rc: dev.recovery, is: fresh ? fa!.issues : null, tw: tg.watt, ts: tg.spm });
    s.strokeLog.push({ t: s.elapsed, p: dev.power, spm: dev.spm, q: fresh ? q : null, inZone: false, dr: dev.drive, rc: dev.recovery,
      seg: s.plan!.segs[Math.max(0, s.segIdx)].kind,
      c: fresh ? resample(fa!.raw, 24).map((v) => Math.round(v)) : null, is: fresh ? fa!.issues : null, drill: a.id, hr: this.d.hr?.() ?? null });
    s.recent = [];
    this.techEvents(techStroke(s.tech!, this.planTime()));
  }

  /** Voice coach: at most one hint every 20 s, only for recurring issues. */
  coach() {
    if (this.drillActive()) return;
    const t = this.now(), c = this.s.cue;
    const hint = pickCoachHint(this.s.recent, this.currentTarget().seg, c, t, this.d.style(), this.m().coach);
    if (hint && this.d.voice.hint(hint.text)) { c.at = t; c.key = hint.key; }
  }

  onCurve(a: CurveAnalysis, analyses: (CurveAnalysis | null)[]) {
    const cv = this.s.curve, m = this.m();
    cv.score = a.score;
    cv.tip = a.issues.length ? m.coach.issues[a.issues[0]].text : a.score >= 80 ? m.game.tipClean : m.game.tipOff;
    // most frequent issue of the last 10 strokes
    const cnt: Partial<Record<IssueKey, number>> = {};
    analyses.slice(-10).forEach((x) => x && x.issues.forEach((k) => (cnt[k] = (cnt[k] || 0) + 1)));
    const top = (Object.entries(cnt) as [IssueKey, number][]).sort((p, q) => q[1] - p[1])[0];
    cv.focus = top && top[1] >= 3 ? m.game.focus(top[1], m.coach.issues[top[0]].short) : '';
  }

  banner(text: string) { this.s.banner = { text, until: this.now() + BANNER_MS }; }

  finish(aborted = false) {
    const s = this.s;
    if (s.finished) return;
    s.finished = true; s.active = false;
    const P = this.P(), T = s.test;
    if (T?.result) {
      // the test counts even when the cool-down is cut short
      aborted = false;
      Object.assign(T.result, testHr(s.plan!, T.failT ?? s.elapsed, T.result.ftp, s.strokeLog));
    }
    this.d.voice.say(T?.hrLost ? this.m().game.testHrLost
      : T?.result && T.failT == null ? P.testEnd(T.result.map) : aborted ? P.aborted() : P.finish());
    this.d.onFinish(aborted);
  }
}

/** All announcements that can occur in this workout – generated ahead of time so they play without delay. */
export function prefetchTexts(plan: Plan, ph: Phrases, isTest: boolean): string[] {
  const pre = new Set([ph.go(plan.segs[0]), ph.sprintDone(), ph.sprintMiss(), ph.finish()]);
  if (isTest) plan.segs.slice(0, 18).forEach((s) => s.kind === 'step' && ph.testLow(s).forEach((t) => pre.add(t)));
  plan.segs.forEach((s) => {
    pre.add(ph.seg(s));
    if (s.kind === 'sprint') pre.add(ph.sprintSoon(s));
    (['pLow', 'sLow', 'sHigh', 'pHigh'] as const).forEach((k) => ph[k](s).forEach((t) => pre.add(t)));
  });
  ISSUE_KEYS.forEach((k) => ph.issue(k).forEach((t) => pre.add(t)));
  ph.good().forEach((t) => pre.add(t));
  return [...pre];
}
