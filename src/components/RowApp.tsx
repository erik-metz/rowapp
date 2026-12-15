"use client";
/** The whole app in the browser: start page ↔ workout ↔ result, like the three sections of the prototype.
 *  Bluetooth, training logic and sound only run here in the client. */
import { useEffect, useState, useSyncExternalStore } from "react";
import { METRO_MODES } from "@/lib/audio/metronome";
import { detectLocale, i18n } from "@/lib/i18n";
import { ensureSettings, saveSettings, settings } from "@/lib/training/settings";
import { appState, awake, dev, game, metro, sim, voice, wire } from "@/lib/session";
import { frameHooks, uiPrefs } from "@/lib/uiPrefs";
import { recoverInterrupted } from "@/lib/account/sync";
import { useAccount, useAccountSession } from "./account/useAccount";
import SetupScreen from "./setup/SetupScreen";
import TrainingScreen from "./TrainingScreen";
import NewTrainingScreen from "./training/NewTrainingScreen";
import { trainingViewOf } from "@/lib/ui/viewStyle";
import ResultScreen from "./ResultScreen";

const subscribeNoop = () => () => {};

export default function RowApp() {
  // Render in the browser only: settings and history live in localStorage.
  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false);
  if (!isClient) return null;
  return <ClientApp />;
}

function ClientApp() {
  ensureSettings();
  wire();
  const app = useSyncExternalStore(appState.subscribe, appState.get, appState.get);
  // language: the user's choice, otherwise the browser language; wait until its dictionary is loaded
  const [ready, setReady] = useState(false);
  useAccountSession();
  const { settingsRev } = useAccount();

  useEffect(() => {
    recoverInterrupted();
    i18n.set(settings.lang ?? detectLocale(navigator.languages)).finally(() => setReady(true));
    // Start the audio context on the first click/key press (browsers require that).
    const unlock = () => voice.unlock();
    ["pointerdown", "keydown"].forEach((ev) => document.addEventListener(ev, unlock, { capture: true }));
    const onVis = () => awake.onVisibility();
    document.addEventListener("visibilitychange", onVis);
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "m" || e.key === "M") && game.s.active) {
        const next = METRO_MODES[(METRO_MODES.indexOf(metro.mode) + 1) % METRO_MODES.length];
        settings.metro = next; saveSettings();
        metro.init(next).then(() => metro.start());
        const m = i18n.get().m;
        game.banner(m.game.metronome(m.metro.modes[next]));
        return;
      }
      if (dev.source !== "sim") return;
      if ((e.key === "t" || e.key === "T") && game.s.active) uiPrefs.togglePacer();
      if (e.key === "ArrowUp") sim.up();
      if (e.key === "ArrowDown") sim.down();
    };
    window.addEventListener("keydown", onKey);
    // game loop: always running, computes only during a workout
    let raf = 0;
    const loop = () => {
      if (game.s.active) {
        game.tick();
        if (game.s.active) frameHooks.onFrame();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      ["pointerdown", "keydown"].forEach((ev) => document.removeEventListener(ev, unlock, { capture: true }));
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("keydown", onKey);
      cancelAnimationFrame(raf);
    };
  }, []);

  if (!ready) return null;
  if (app.view === "game" && game.s.plan) {
    // Plan 5: the new view is the default; "Classic" stays selectable
    return trainingViewOf(settings) === "new" ? <NewTrainingScreen key={app.run} /> : <TrainingScreen key={app.run} />;
  }
  if (app.view === "result" && app.result) return <ResultScreen result={app.result} onAgain={() => appState.set({ view: "setup" })} />;
  return <SetupScreen key={settingsRev} />;
}
