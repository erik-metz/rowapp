/** Browser runtime: wires device, simulation, force curves, voice, metronome and game
 *  (global objects in the prototype's app.js). No browser access on import – safe for SSR. */
import { awake } from './training/awake';
import { ble, bleHooks } from './ble/esp';
import { dev, deviceHooks } from './ble/device';
import { currentHr, hrHooks, hrSim } from './ble/heartRate';
import { sim } from './ble/sim';
import { forces, forcesIn } from './analysis/forces';
import { metro } from './audio/metronome';
import { voice } from './audio/voice';
import { Game } from './training/game';
import { bestRun } from './training/history';
import { i18n } from './i18n';
import { summarize, type RunResult } from './training/result';
import { settings } from './training/settings';
import { now } from './format';

export type View = 'setup' | 'game' | 'result';

/** View + result as a subscribable state for React. */
let app: { view: View; result: RunResult | null; run: number } = { view: 'setup', result: null, run: 0 };
const listeners = new Set<() => void>();
export const appState = {
  get: () => app,
  set(v: Partial<typeof app>) { app = { ...app, ...v }; listeners.forEach((l) => l()); },
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
};

/** Display hooks set by the workout view (redraw the force curve, simulation level). */
export const uiHooks = { redrawForce: () => {}, simLevel: () => {} };

export const game = new Game({
  dev,
  forces,
  voice,
  bestRun: (key) => bestRun(key),
  style: () => settings.coachStyle,
  hr: () => currentHr(),
  messages: () => i18n.get().m,
  forceCurve: () => (dev.source === 'sim' ? true : ble.forceCurve || forces.list.length > 0),
  onStart: () => {
    appState.set({ view: 'game', result: null, run: app.run + 1 });
    metro.init(settings.metro).then(() => metro.start());
    awake.on();
  },
  onFinish: (aborted) => {
    metro.stop(); awake.off();
    const { m, fmt } = i18n.get();
    const result = summarize(game.s, forces.analyses, aborted, settings.ref, m, fmt);
    appState.set({ view: 'result', result });
  },
});

let wired = false;
/** Call once in the browser. */
export function wire() {
  if (wired) return;
  wired = true;
  voice.uri = settings.voiceURI; voice.rate = settings.rate;
  const syncLang = () => { const { locale, tag } = i18n.get(); voice.locale = locale; voice.lang = tag; };
  syncLang(); i18n.subscribe(syncLang);
  deviceHooks.onStroke = () => game.onStroke();
  bleHooks.onForces = forcesIn;
  bleHooks.onLost = () => game.banner(i18n.get().m.game.connectionLost);
  hrHooks.onLost = () => { if (game.s.active) game.banner(i18n.get().m.heartRate.lost); };
  // simulated heart rate follows the load relative to the steady power
  hrSim.load = () => (now() - dev.lastActivity < 6000 ? dev.power / Math.max(10, settings.ref) : 0);
  forces.onCurve = (a) => game.onCurve(a, forces.analyses);
  forces.onChange = () => uiHooks.redrawForce();
  sim.game = {
    active: () => game.s.active && !game.s.finished,
    target: () => (game.s.active ? game.currentTarget() : { watt: 60, spm: 20 }),
  };
  sim.onForces = forcesIn;
  sim.onLevel = () => uiHooks.simLevel();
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
