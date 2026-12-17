"use client";
/** Calibration round (RowApp Sensor only, ~3 minutes): reset the board computer, row 30 calm strokes, let go and
 *  sit still while the flywheel coasts, then type in what the board computer shows. Saves the water drag from the
 *  spin-down, and – only if chosen – the inertia that matches the board computer's distance (rower/calibration.ts). */
import { useEffect, useRef, useState } from "react";
import { sensor, sensorHooks } from "@/lib/ble/rowappSensor";
import { useI18n } from "@/lib/i18n/useI18n";
import { CAL_STROKES, calibratedProfile, evaluateRound, type CalResult } from "@/lib/rower/calibration";
import { WP1000 } from "@/lib/rower/engine";
import { appState, voice } from "@/lib/session";
import { saveSettings, settings } from "@/lib/training/settings";

type Phase = "intro" | "row" | "coast" | "input" | "result";

export default function CalibrationScreen() {
  const { m, fmt } = useI18n();
  const C = m.calibration;
  const fmtNum = (v: number, d: number) => fmt.num(v, d);
  const [phase, setPhase] = useState<Phase>("intro");
  const [count, setCount] = useState(0);
  const [form, setForm] = useState({ strokes: "", distance: "" });
  const [result, setResult] = useState<CalResult | null>(null);
  const [, setReset] = useState(0);
  const run = useRef({ strokes0: 0, dist0: 0, strokes: 0, distance: 0, spin: [] as number[], lastImpulse: 0 });
  const profile = calibratedProfile(settings.calibration);

  const say = (text: string) => { voice.on = settings.voice; voice.say(text); };

  // follow the strokes while rowing, the impulses while coasting
  useEffect(() => {
    if (phase !== "row" && phase !== "coast") return;
    const r = run.current;
    sensorHooks.onImpulses = (d) => { r.lastImpulse = performance.now(); if (phase === "coast") r.spin.push(...d); };
    const id = setInterval(() => {
      const e = sensor.engine;
      if (!e) return;
      if (phase === "row") {
        const n = e.strokeCount - r.strokes0;
        setCount(n);
        if (n >= CAL_STROKES) { r.spin = []; setPhase("coast"); say(C.stop); }
      } else if (performance.now() - r.lastImpulse > 2500) {
        r.strokes = e.strokeCount - r.strokes0; r.distance = e.totalDistance - r.dist0;
        setPhase("input"); say(C.inputTitle);
      }
    }, 100);
    return () => { clearInterval(id); sensorHooks.onImpulses = () => {}; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const start = () => {
    const e = sensor.engine;
    if (!e) return;
    Object.assign(run.current, { strokes0: e.strokeCount, dist0: e.totalDistance, spin: [], lastImpulse: performance.now() });
    setCount(0); setPhase("row"); say(C.row(CAL_STROKES));
  };
  const num = (s: string) => { const v = parseFloat(s.replace(",", ".")); return Number.isFinite(v) && v > 0 ? v : null; };
  const evaluate = () => {
    const r = run.current;
    setResult(evaluateRound({ strokes: r.strokes, distance: r.distance, spinDeltas: r.spin, inertia: profile.inertia,
      consoleStrokes: num(form.strokes), consoleDistance: num(form.distance) }));
    setPhase("result");
  };
  const save = (matchConsole: boolean) => {
    if (!result) return;
    const prev = settings.calibration;
    settings.calibration = {
      at: new Date().toISOString(),
      ...(matchConsole && result.matchInertia ? { inertia: result.matchInertia } : prev?.inertia ? { inertia: prev.inertia } : {}),
      ...(result.spin ? { dragRatio: result.spin.ratio } : prev?.dragRatio ? { dragRatio: prev.dragRatio } : {}),
    };
    saveSettings();
    sensor.start(); // the engine continues with the new profile
    appState.set({ view: "setup" });
  };
  const close = () => appState.set({ view: "setup" });
  /** back to the default inertia (e.g. after matching the board computer); the measured water drag stays */
  const resetInertia = () => {
    const c = settings.calibration;
    if (!c) return;
    settings.calibration = { at: c.at, ...(c.dragRatio ? { dragRatio: c.dragRatio } : {}) };
    saveSettings();
    if (sensor.active) sensor.start();
    setPhase("intro"); setReset((n) => n + 1);
  };

  return (
    <main className="cal">
      <section className="card">
        <h1>{C.title}</h1>
        {phase === "intro" && <>
          <p>{C.intro(CAL_STROKES)}</p>
          <p className="muted">{C.current(fmtNum(profile.inertia, 3), fmtNum(profile.drag / profile.inertia, 4))}</p>
          {settings.calibration?.inertia != null && <p><button onClick={resetInertia}>{C.resetInertia(fmtNum(WP1000.inertia, 2))}</button></p>}
          <ol>{C.prepare.map((t) => <li key={t}>{t}</li>)}</ol>
          <div className="cal-actions">
            <button className="primary" onClick={start} disabled={!sensor.active}>{C.start}</button>
            <button onClick={close}>{C.cancel}</button>
          </div>
        </>}
        {phase === "row" && <>
          <p className="cal-say">{C.row(CAL_STROKES)}</p>
          <div className="cal-big" aria-live="polite">{C.count(count, CAL_STROKES)}</div>
          <div className="cal-actions"><button onClick={close}>{C.cancel}</button></div>
        </>}
        {phase === "coast" && <>
          <p className="cal-say">{C.stop}</p>
          <p className="muted" aria-live="polite">{C.coasting}</p>
        </>}
        {phase === "input" && <>
          <p className="cal-say">{C.inputTitle}</p>
          <div className="cal-form">
            <label>{C.consoleStrokes}<input inputMode="numeric" value={form.strokes} onChange={(e) => setForm({ ...form, strokes: e.target.value })} /></label>
            <label>{C.consoleDistance}<input inputMode="decimal" value={form.distance} onChange={(e) => setForm({ ...form, distance: e.target.value })} /></label>
          </div>
          <div className="cal-actions"><button className="primary" onClick={evaluate}>{C.evaluate}</button><button onClick={close}>{C.cancel}</button></div>
        </>}
        {phase === "result" && result && <>
          <ul className="cal-result">
            {result.consoleStrokes != null && <li data-tone={result.strokesOk ? "ok" : "off"}>
              {(result.strokesOk ? C.strokesOk : C.strokesOff)(result.strokes, result.consoleStrokes)}</li>}
            <li data-tone={result.spin ? "ok" : "off"}>{result.spin ? C.drag(fmtNum(result.spin.ratio, 4)) : C.noDrag}</li>
            {result.consoleDistance != null && <li>{C.distance(Math.round(result.distance), Math.round(result.consoleDistance))}</li>}
            {result.matchInertia != null && result.powerFactor != null && <li>{C.match(fmtNum(result.matchInertia, 3), Math.round(result.powerFactor * 100))}</li>}
          </ul>
          {result.matchInertia != null && <p className="muted">{C.matchNote}</p>}
          <div className="cal-actions">
            <button className="primary" onClick={() => save(false)} disabled={!result.spin}>{C.saveDrag}</button>
            {result.matchInertia != null && <button onClick={() => save(true)}>{C.saveMatch}</button>}
            <button onClick={close}>{C.cancel}</button>
          </div>
        </>}
      </section>
    </main>
  );
}
