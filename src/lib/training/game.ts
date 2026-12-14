/** Spiel / Training. Der Zustand (`GameState`) ist ein reines Datenobjekt; die Darstellung (ui/, React) liest ihn nur.
 *  Die Abläufe sind unverändert aus prototype/app.js (Objekt `game`). Seiteneffekte (Stimme, Metronom, Speichern)
 *  laufen über `GameDeps`, damit sich die Logik ohne Browser testen lässt und später eine 3D-Szene denselben Zustand lesen kann. */
import { clamp, kcalPerHour, now, speedFromPower } from '../format';
import { resample, type CurveAnalysis } from '../analysis/curve';
import { ISSUES, type CoachStyle, type IssueKey, type Phrases, PHRASES } from '../coach/phrases';
import { pickCoachHint, type CueState, type RecentStroke } from '../coach/rules';
import type { DeviceState } from '../ble/device';
import { evaluateTest, type TestResult } from './fitnessTest';
import type { HistoryRun } from './history';
import { coachTimeAtDist, makePlan, planKey, segAt, type Intensity, type Mode, type Plan, type Segment } from './plan';
import { computeZone, type PowerZone, type RateZone } from './zones';

export interface StrokeLogEntry {
  t: number; p: number; spm: number; q: number | null; inZone: boolean; dr: number; rc: number;
  seg: Segment['kind']; c: number[] | null; is: IssueKey[] | null;
}
export interface SegStat { strokes: number; inZone: number; pSum: number; spmSum: number; powerOk: number }
export interface TestState { lowFor: number; lowStart: number | null; warned: number; result: TestResult | null }

export interface GameState {
  active: boolean; finished: boolean; started: boolean; paused: boolean;
  plan: Plan | null; mode: Mode; amount: number; intensity: Intensity; ref: number; key: string;
  elapsed: number; lastTick: number; startDist: number; startStrokes: number | null; dispDist: number;
  score: number; streak: number; kcal: number; segIdx: number;
  strokeLog: StrokeLogEntry[]; track: [number, number][]; bestGhost: HistoryRun | null;
  pSmooth: number; sprintAnnounced: number; phi: number; bestCurve: CurveAnalysis | null; lastTrackT: number;
  strokeLen: number; cue: CueState; recent: RecentStroke[];
  test: TestState | null; segStats: SegStat[];
  /** Banner über der Szene: sichtbar bis `until` (ms, performance.now) */
  banner: { text: string; until: number };
  /** Anzeige zur letzten Kraftkurve */
  curve: { score: number | null; tip: string; focus: string };
}

export interface GameConfig { mode: Mode; amount: number; intensity: Intensity; ref: number; best: boolean; voice: boolean; coachStyle: CoachStyle }

export interface GameDeps {
  dev: DeviceState;
  forces: { analyses: (CurveAnalysis | null)[]; lastAt: number; reset(): void };
  voice: { on: boolean; say(t: string): unknown; hint(t: string): boolean; prefetch(t: string[]): unknown };
  bestRun(key: string): HistoryRun | null;
  style(): CoachStyle;
  /** Training beginnt: Metronom und Wach-Halten starten */
  onStart(): void;
  /** Training endet: Metronom/Wach-Halten stoppen, Ergebnis anzeigen */
  onFinish(aborted: boolean): void;
  now?: () => number;
}

const BANNER_MS = 3500;
const INITIAL_TIP = 'Die Kurve erscheint nach jedem Zug.';

export function createGameState(): GameState {
  return {
    active: false, finished: false, started: false, paused: true,
    plan: null, mode: 'time', amount: 30, intensity: 'mod', ref: 60, key: '',
    elapsed: 0, lastTick: 0, startDist: 0, startStrokes: 0, dispDist: 0,
    score: 0, streak: 0, kcal: 0, segIdx: -1, strokeLog: [], track: [], bestGhost: null,
    pSmooth: 0, sprintAnnounced: -1, phi: 0, bestCurve: null, lastTrackT: -99, strokeLen: 0,
    cue: { at: 0, key: null, n: {}, goodAt: 0 }, recent: [], test: null, segStats: [],
    banner: { text: '', until: 0 },
    curve: { score: null, tip: INITIAL_TIP, focus: '' },
  };
}

export class Game {
  s: GameState = createGameState();
  constructor(private d: GameDeps) {}

  private now() { return (this.d.now || now)(); }
  private P(): Phrases { return PHRASES[this.d.style() || 'nett']; }

  start(cfg: GameConfig) {
    const s = this.s, d = this.d;
    const { mode, amount } = cfg;
    s.mode = mode; s.amount = amount; s.intensity = cfg.intensity; s.ref = cfg.ref;
    s.plan = makePlan(mode, amount, s.intensity, s.ref);
    s.key = planKey(mode, amount, s.intensity);
    s.test = mode === 'test' ? { lowFor: 0, lowStart: null, warned: -1, result: null } : null;
    s.bestGhost = cfg.best ? d.bestRun(s.key) : null;
    const t = this.now();
    Object.assign(s, { active: true, finished: false, started: false, paused: true, elapsed: 0, score: 0, streak: 0, kcal: 0,
      segIdx: -1, strokeLog: [], track: [[0, 0]], pSmooth: 0, sprintAnnounced: -1, phi: 0, bestCurve: null, lastTrackT: -99, dispDist: 0, strokeLen: 0,
      cue: { at: t, key: null, n: {}, goodAt: t }, recent: [],
      banner: { text: '', until: 0 }, curve: { score: null, tip: INITIAL_TIP, focus: '' } });
    s.startDist = d.dev.distance; s.startStrokes = d.dev.strokes;
    d.forces.reset();
    s.segStats = s.plan.segs.map(() => ({ strokes: 0, inZone: 0, pSum: 0, spmSum: 0, powerOk: 0 }));
    d.voice.on = cfg.voice;
    const ph = this.P();
    d.voice.say(ph.ready());
    d.voice.prefetch(prefetchTexts(s.plan, ph, !!s.test));
    s.lastTick = t;
    d.onStart();
  }

  dist() { return Math.max(0, this.d.dev.distance - this.s.startDist); }
  planTime() { const s = this.s; return s.mode === 'dist' ? coachTimeAtDist(s.plan!, s.dispDist) : s.elapsed; }
  currentTarget() {
    const seg = this.s.plan!.segs[segAt(this.s.plan!, this.planTime())];
    return { watt: seg.watt, spm: seg.spm, seg };
  }

  tick() {
    const s = this.s, dev = this.d.dev;
    const t = this.now(), dt = Math.min(0.25, (t - s.lastTick) / 1000); s.lastTick = t;
    if (!s.active || s.finished) return;
    const plan = s.plan!;
    const activeRowing = t - dev.lastActivity < 6000;
    if (!s.started && activeRowing && dev.lastActivity > 0 && this.dist() > 0.5) {
      s.started = true; s.paused = false;
      this.d.voice.say(this.P().go(plan.segs[0].label.replace(/ \d\/\d/, '')));
    }
    if (s.started) {
      const shouldPause = !activeRowing;
      if (shouldPause !== s.paused) s.paused = shouldPause;
      if (!s.paused) {
        s.elapsed += dt;
        s.kcal += (kcalPerHour(s.pSmooth || dev.power) / 3600) * dt;
      }
    }
    // Strecke weich darstellen (BLE meldet etwa jede Sekunde)
    const p = activeRowing ? dev.power : 0;
    const extra = Math.min(1.2, (t - dev.lastDistAt) / 1000) * speedFromPower(p);
    const est = this.dist() + (activeRowing ? extra : 0);
    if (est > s.dispDist) s.dispDist += (est - s.dispDist) * Math.min(1, dt * 3);
    if (s.started && s.elapsed - s.lastTrackT >= 2) { s.track.push([+s.elapsed.toFixed(1), +s.dispDist.toFixed(1)]); s.lastTrackT = s.elapsed; }
    // Ruderbewegung für die Animation
    if (activeRowing && dev.spm > 0) s.phi = (s.phi + (dt * dev.spm) / 60) % 1;

    // Abschnittswechsel
    const pt = this.planTime(), si = segAt(plan, pt);
    if (s.started && si !== s.segIdx) { s.segIdx = si; this.onSegment(si); }
    const seg = plan.segs[si];
    const next = plan.segs[si + 1];
    if (s.started && next && next.kind === 'sprint' && s.sprintAnnounced !== si + 1) {
      const left = s.mode === 'dist' ? (next.d0 - s.dispDist) / Math.max(1, speedFromPower(s.pSmooth || seg.watt)) : next.start - pt;
      if (left <= 5) { s.sprintAnnounced = si + 1; this.banner('Sprint in 5 Sekunden!'); this.d.voice.say(this.P().sprintSoon(next)); s.cue.at = this.now(); }
    }
    if (s.test && s.started) this.testCheck(seg, dt);
    if (s.finished) return;
    // Ende
    if (s.started && (((s.mode === 'time' || s.mode === 'test') && s.elapsed >= plan.total) || (s.mode === 'dist' && this.dist() >= s.amount))) this.finish();
  }

  /** Stufentest: Ende, wenn die Zielleistung 15 s lang klar verfehlt wird oder nicht mehr gerudert wird. */
  testCheck(seg: Segment, dt: number) {
    const s = this.s, T = s.test!;
    if (seg.kind !== 'step') return;
    const into = this.planTime() - seg.start;
    if (s.paused) { this.finishTest(Math.max(seg.start, s.elapsed - 6)); return; }
    const low = s.pSmooth > 0 && s.pSmooth < seg.watt * 0.92 && (into > 15 || seg.n! > 1);
    if (low) {
      if (T.lowStart == null) T.lowStart = s.elapsed;
      T.lowFor += dt;
      if (T.lowFor > 4 && T.warned !== seg.n) { T.warned = seg.n!; this.banner(`Halten! ${seg.watt} W`); this.d.voice.say(this.P().testLow(seg)[seg.n! % 2]); }
      if (T.lowFor >= 15) this.finishTest(T.lowStart);
    } else { T.lowFor = 0; T.lowStart = null; }
  }
  finishTest(failT: number) {
    const s = this.s;
    s.test!.result = evaluateTest(s.plan!, failT, s.strokeLog);
    this.finish(!s.test!.result);
  }

  onSegment(i: number) {
    const s = this.s, plan = s.plan!;
    const seg = plan.segs[i];
    const prev = plan.segs[i - 1];
    if (prev && prev.kind === 'sprint') {
      const st = s.segStats[i - 1];
      if (st.strokes && st.powerOk / st.strokes >= 0.6) { s.score += 50; this.banner('Sprint geschafft! +50'); this.d.voice.say(this.P().sprintDone()); }
      else { this.banner('Sprint vorbei – nächstes Mal mehr Druck!'); this.d.voice.say(this.P().sprintMiss()); }
      if (seg.kind !== 'sprint') setTimeout(() => this.announce(seg), 2200);
      return;
    }
    this.announce(seg);
  }
  announce(seg: Segment) {
    this.banner(`${seg.label}: ${seg.watt} W · ${seg.spm} Züge/min`);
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
    const { pz, sz } = this.zone();
    const inZone = pz === 'ok' && sz === 'ok';
    s.streak = inZone ? s.streak + 1 : 0;
    const a = forces.analyses[forces.analyses.length - 1];
    const fresh = !!a && this.now() - forces.lastAt < 2500;
    const q = fresh ? a!.score : 0;
    const pts = Math.round(((pz === 'ok' ? 10 : 0) + (sz === 'ok' ? 5 : 0) + q / 20) * (1 + Math.min(s.streak, 20) * 0.05));
    s.score += pts;
    const st = s.segStats[Math.max(0, s.segIdx)];
    st.strokes++; st.pSum += dev.power; st.spmSum += dev.spm; if (inZone) st.inZone++; if (pz === 'ok') st.powerOk++;
    s.strokeLog.push({ t: s.elapsed, p: dev.power, spm: dev.spm, q: fresh ? q : null, inZone, dr: dev.drive, rc: dev.recovery,
      seg: s.plan!.segs[Math.max(0, s.segIdx)].kind,
      c: fresh ? resample(a!.raw, 24).map((v) => Math.round(v)) : null, is: fresh ? a!.issues : null });
    if (fresh && (!s.bestCurve || a!.score > s.bestCurve.score)) s.bestCurve = a!;
    // Zuglänge aus Energie pro Zug schätzen (für die feste Soll-Kurve)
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

  /** Sprach-Coach: höchstens alle 20 s ein Hinweis, nur bei wiederkehrenden Themen. */
  coach() {
    const t = this.now(), c = this.s.cue;
    const hint = pickCoachHint(this.s.recent, this.currentTarget().seg, c, t, this.d.style());
    if (hint && this.d.voice.hint(hint.text)) { c.at = t; c.key = hint.key; }
  }

  onCurve(a: CurveAnalysis, analyses: (CurveAnalysis | null)[]) {
    const cv = this.s.curve;
    cv.score = a.score;
    cv.tip = a.issues.length ? ISSUES[a.issues[0]].text
      : a.score >= 80 ? '<span style="color:var(--ok);font-weight:700">Saubere Kurvenform</span> – Beine, Rücken und Arme arbeiten gut zusammen. Genau so weiter!'
      : 'Kein grober Fehler, aber die Form weicht noch vom Soll ab – vergleiche deine Kurve mit der gestrichelten Soll-Kurve.';
    // häufigstes Thema der letzten 10 Züge
    const cnt: Partial<Record<IssueKey, number>> = {};
    analyses.slice(-10).forEach((x) => x && x.issues.forEach((k) => (cnt[k] = (cnt[k] || 0) + 1)));
    const top = (Object.entries(cnt) as [IssueKey, number][]).sort((p, q) => q[1] - p[1])[0];
    cv.focus = top && top[1] >= 3 ? `Technik-Fokus (${top[1]} der letzten 10 Züge): ${ISSUES[top[0]].short}` : '';
  }

  banner(text: string) { this.s.banner = { text, until: this.now() + BANNER_MS }; }

  finish(aborted = false) {
    const s = this.s;
    if (s.finished) return;
    s.finished = true; s.active = false;
    const P = this.P();
    this.d.voice.say(s.test && s.test.result ? P.testEnd(s.test.result.map) : aborted ? P.aborted() : P.finish());
    this.d.onFinish(aborted);
  }
}

/** Alle Ansagen, die in diesem Training vorkommen können – werden vorab erzeugt, damit sie ohne Verzögerung kommen. */
export function prefetchTexts(plan: Plan, ph: Phrases, isTest: boolean): string[] {
  const pre = new Set([ph.go('Warm-up'), ph.sprintDone(), ph.sprintMiss(), ph.finish()]);
  if (isTest) plan.segs.slice(0, 18).forEach((s) => s.kind === 'step' && ph.testLow(s).forEach((t) => pre.add(t)));
  plan.segs.forEach((s) => {
    pre.add(ph.seg(s));
    if (s.kind === 'sprint') pre.add(ph.sprintSoon(s));
    (['pLow', 'sLow', 'sHigh', 'pHigh'] as const).forEach((k) => ph[k](s).forEach((t) => pre.add(t)));
  });
  (Object.keys(ISSUES) as IssueKey[]).forEach((k) => ph.issue(k).forEach((t) => pre.add(t)));
  ph.good().forEach((t) => pre.add(t));
  return [...pre];
}
