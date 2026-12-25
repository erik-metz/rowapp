/** Browser runtime: wires device, simulation, force curves, voice, metronome and game
 *  (global objects in the prototype's app.js). No browser access on import – safe for SSR. */
import { awake } from './training/awake';
import { ble, bleHooks } from './ble/esp';
import { dev, deviceHooks } from './ble/device';
import { companionCommand, currentHr, hrHooks, hrSim } from './ble/heartRate';
import { maxHrFrom } from './training/heartRate';
import { sim } from './ble/sim';
import { forces, forcesIn, forcesLive } from './analysis/forces';
import { sensorHooks } from './ble/rowappSensor';
import { calibratedProfile } from './rower/calibration';
import { metro } from './audio/metronome';
import { voice } from './audio/voice';
import { Game } from './training/game';
import { history, tests, type HistoryRun } from './training/history';
import { planLabel } from './training/labels';
import { accountHooks, bestFor, liveMeta, workoutFinished, workoutStarted } from './account/sync';
import { i18n } from './i18n';
import { summarize, type RunResult } from './training/result';
import { settings } from './training/settings';
import { now } from './format';
import { pastIssueRates } from './technique/select';
import { drillRecords } from './training/result';

export type View = 'setup' | 'game' | 'result' | 'calibrate' | 'selftest';

/** View + result as a subscribable state for React. */
let app: { view: View; result: RunResult | null; run: number } = { view: 'setup', result: null, run: 0 };
const listeners = new Set<() => void>();
export const appState = {
  get: () => app,
  set(v: Partial<typeof app>) { app = { ...app, ...v }; listeners.forEach((l) => l()); },
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
};

/** Display hooks set by the workout view (redraw the force curve, simulation level). */
export const uiHooks = { redrawForce: () => {} };

/** the running workout uses the simulation (set when it starts) */
let simRun = false;

export const game = new Game({
  dev,
  forces,
  voice,
  bestRun: (key) => bestFor(key),
  style: () => settings.coachStyle,
  hr: () => currentHr(),
  messages: () => i18n.get().m,
  forceCurve: () => (dev.source === 'sim' ? true : ble.forceCurve || forces.list.length > 0),
  pastIssues: () => pastIssueRates(history()),
  lastTestMap: () => tests()[0]?.map ?? null,
  onStart: () => {
    appState.set({ view: 'game', result: null, run: app.run + 1 });
    // simulated workouts are not synced to the account (no checkpoints either)
    simRun = dev.source === 'sim';
    if (!simRun) workoutStarted(snapshot);
    metro.init(settings.metro).then(() => metro.start());
    awake.on();
  },
  // Apple Watch workout via the companion app: starts with the first strokes, ends with the workout
  onRowing: () => { if (!simRun) void companionCommand('start'); },
  onFinish: (aborted) => {
    metro.stop(); awake.off();
    if (!simRun) void companionCommand('end', false, totals());
    const { m, fmt } = i18n.get();
    const meta = liveMeta();
    const result = summarize(game.s, forces.analyses, aborted, settings.ref, m, fmt, simRun ? {} : meta, simRun, maxHrFrom(settings)?.value ?? null, maxHrFrom(settings)?.rest ?? null);
    if (!simRun) {
      const saved = history()[0];
      workoutFinished(saved && meta.id && saved.id === meta.id ? saved : null, result.test ? tests()[0] ?? null : null);
    }
    appState.set({ view: 'result', result });
  },
});

/** Distance and average power for Apple Health. */
function totals() {
  const s = game.s, n = s.strokeLog.length;
  return { m: Math.round(s.dispDist), ...(n ? { w: Math.round(s.strokeLog.reduce((a, x) => a + x.p, 0) / n) } : {}) };
}

/** The workout so far (for the checkpoint every minute). */
function snapshot(): HistoryRun | null {
  const s = game.s;
  if (!s.active || !s.started) return null;
  const { m, fmt } = i18n.get();
  const strokes = s.strokeLog;
  const avgP = strokes.length ? strokes.reduce((a, x) => a + x.p, 0) / strokes.length : 0;
  const qs = strokes.filter((x) => x.q != null).map((x) => x.q as number);
  return {
    date: new Date().toISOString(), key: s.key, label: planLabel(s.mode, s.amount, s.intensity, m, fmt), complete: false,
    secs: Math.round(s.elapsed), dist: Math.round(s.dispDist), avgP: Math.round(avgP), score: s.score,
    quality: qs.length ? Math.round(qs.reduce((a, b) => a + b, 0) / qs.length) : null,
    inZone: strokes.length ? Math.round((100 * strokes.filter((x) => x.inZone).length) / strokes.length) : 0,
    strokes: strokes.length, kcal: Math.round(s.kcal), track: [...s.track],
    ...(s.tech ? { drills: drillRecords(s.tech.done) } : {}),
    strokeData: strokes.map((x) => [Math.round(x.t * 10) / 10, Math.round(x.p), Math.round(x.spm * 10) / 10, x.q, Math.round((x.dr || 0) * 100) / 100, Math.round((x.rc || 0) * 100) / 100, x.seg, x.c, x.is]),
  };
}

let wired = false;
/** Call once in the browser. */
export function wire() {
  if (wired) return;
  wired = true;
  voice.uri = settings.voiceURI; voice.rate = settings.rate;
  accountHooks.onSettingsApplied = () => {
    voice.uri = settings.voiceURI; voice.rate = settings.rate;
  };
  const syncLang = () => { const { locale, tag } = i18n.get(); voice.locale = locale; voice.lang = tag; };
  syncLang(); i18n.subscribe(syncLang);
  deviceHooks.onStroke = () => game.onStroke();
  bleHooks.onForces = forcesIn;
  sensorHooks.onForces = forcesIn;
  sensorHooks.onLiveForce = forcesLive;
  sensorHooks.profile = () => calibratedProfile(settings.calibration);
  bleHooks.onLost = () => game.banner(i18n.get().m.game.connectionLost);
  hrHooks.onLost = () => { if (game.s.active) game.banner(i18n.get().m.heartRate.lost); };
  hrHooks.metres = () => (game.s.active && game.s.started && !simRun ? game.s.dispDist : null);
  // closing or reloading the tab during a workout also ends the Apple Watch workout (best effort)
  window.addEventListener('pagehide', () => { if (game.s.active && game.s.started && !simRun) void companionCommand('end', false, totals()); });
  // simulated heart rate follows the load relative to the steady power
  hrSim.load = () => (now() - dev.lastActivity < 6000 ? dev.power / Math.max(10, settings.ref) : 0);
  forces.onCurve = (a) => game.onCurve(a, forces.analyses);
  forces.onChange = () => uiHooks.redrawForce();
  sim.game = {
    active: () => game.s.active && !game.s.finished,
    target: () => (game.s.active ? game.currentTarget() : { watt: 60, spm: 20 }),
  };
  sim.onForces = forcesIn;
  sim.onLevel = () => { const T = i18n.get().m.training; game.banner(`${T.simulation} ${T.simLevel(sim.levelPct())}`); };
  metro.source = {
    running: () => { const s = game.s; return s.active && !s.finished && s.started && !s.paused; },
    spm: () => game.currentTarget().spm,
    words: () => {
      const w = i18n.get().m.metro;
      return { stroke: settings.coachStyle === 'drill' ? w.strokeDrill : w.stroke, and: w.and };
    },
  };
}

export { dev, sim, forces, metro, voice, awake };
