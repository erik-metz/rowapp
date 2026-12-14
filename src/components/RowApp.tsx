"use client";
/** Die ganze App im Browser: Startseite ↔ Training ↔ Ergebnis, wie die drei Abschnitte im Prototyp.
 *  Bluetooth, Trainingslogik und Ton laufen nur hier im Client. */
import { useEffect, useSyncExternalStore } from "react";
import { METRO_MODES, type MetroMode } from "@/lib/audio/metronome";
import { ensureSettings, saveSettings, settings } from "@/lib/training/settings";
import { appState, awake, dev, game, metro, sim, voice, wire } from "@/lib/session";
import { frameHooks, uiPrefs } from "@/lib/uiPrefs";
import SetupScreen from "./SetupScreen";
import TrainingScreen from "./TrainingScreen";
import ResultScreen from "./ResultScreen";

const subscribeNoop = () => () => {};

export default function RowApp() {
  // Erst im Browser rendern: Einstellungen und Historie liegen in localStorage.
  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false);
  if (!isClient) return null;
  return <ClientApp />;
}

function ClientApp() {
  ensureSettings();
  wire();
  const app = useSyncExternalStore(appState.subscribe, appState.get, appState.get);

  useEffect(() => {
    // Beim ersten Klick/Tastendruck den Audio-Kontext starten (Browser verlangen das).
    const unlock = () => voice.unlock();
    ["pointerdown", "keydown"].forEach((ev) => document.addEventListener(ev, unlock, { capture: true }));
    const onVis = () => awake.onVisibility();
    document.addEventListener("visibilitychange", onVis);
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "m" || e.key === "M") && game.s.active) {
        const order = Object.keys(METRO_MODES) as MetroMode[], next = order[(order.indexOf(metro.mode) + 1) % order.length];
        settings.metro = next; saveSettings();
        metro.init(next).then(() => metro.start());
        game.banner("Metronom: " + METRO_MODES[next]);
        return;
      }
      if (dev.source !== "sim") return;
      if ((e.key === "t" || e.key === "T") && game.s.active) uiPrefs.togglePacer();
      if (e.key === "ArrowUp") sim.up();
      if (e.key === "ArrowDown") sim.down();
    };
    window.addEventListener("keydown", onKey);
    // Spielschleife: läuft immer, rechnet nur während eines Trainings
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

  if (app.view === "game" && game.s.plan) return <TrainingScreen key={app.run} />;
  if (app.view === "result" && app.result) return <ResultScreen result={app.result} onAgain={() => appState.set({ view: "setup" })} />;
  return <SetupScreen />;
}
