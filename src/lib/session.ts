/** Laufzeit im Browser: verbindet Gerät, Simulation, Kraftkurven, Stimme, Metronom und Spiel
 *  (im Prototyp waren das globale Objekte in app.js). Keine Browser-Zugriffe beim Import – SSR-sicher. */
import { awake } from './training/awake';
import { bleHooks } from './ble/esp';
import { dev, deviceHooks } from './ble/device';
import { sim } from './ble/sim';
import { forces, forcesIn } from './analysis/forces';
import { metro } from './audio/metronome';
import { voice } from './audio/voice';
import { Game } from './training/game';
import { bestRun } from './training/history';
import { summarize, type RunResult } from './training/result';
import { settings } from './training/settings';

export type View = 'setup' | 'game' | 'result';

/** Ansicht + Ergebnis als abonnierbarer Zustand für React. */
let app: { view: View; result: RunResult | null; run: number } = { view: 'setup', result: null, run: 0 };
const listeners = new Set<() => void>();
export const appState = {
  get: () => app,
  set(v: Partial<typeof app>) { app = { ...app, ...v }; listeners.forEach((l) => l()); },
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
};

/** Darstellungs-Hooks, die die Trainingsansicht setzt (Kraftkurve neu zeichnen, Simulationsstufe). */
export const uiHooks = { redrawForce: () => {}, simLevel: () => {} };

export const game = new Game({
  dev,
  forces,
  voice,
  bestRun: (key) => bestRun(key),
  style: () => settings.coachStyle,
  onStart: () => {
    appState.set({ view: 'game', result: null, run: app.run + 1 });
    metro.init(settings.metro).then(() => metro.start());
    awake.on();
  },
  onFinish: (aborted) => {
    metro.stop(); awake.off();
    const result = summarize(game.s, forces.analyses, aborted, settings.ref);
    appState.set({ view: 'result', result });
  },
});

let wired = false;
/** Einmalig im Browser aufrufen. */
export function wire() {
  if (wired) return;
  wired = true;
  voice.uri = settings.voiceURI; voice.rate = settings.rate;
  deviceHooks.onStroke = () => game.onStroke();
  bleHooks.onForces = forcesIn;
  bleHooks.onLost = () => game.banner('Verbindung zum Rudergerät verloren – verbinde neu …');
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
    drill: () => settings.coachStyle === 'drill',
  };
}

export { dev, sim, forces, metro, voice, awake };
