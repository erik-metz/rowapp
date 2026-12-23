"use client";
/** Test mode (lib/selfTest.ts): the voice says what to do, the page shows the step, the buttons that step needs, and the
 *  result of every step. Signed in, the results are saved while it runs. */
import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { conn } from "@/lib/ble/conn";
import { dev, deviceHooks } from "@/lib/ble/device";
import { bleConnect } from "@/lib/ble/esp";
import { companionCommand, companionStatus, hr, hrConn, hrConnect, hrHooks, isCompanion } from "@/lib/ble/heartRate";
import { sensorHooks } from "@/lib/ble/rowappSensor";
import { useI18n } from "@/lib/i18n/useI18n";
import { SelfTest, STEP_STROKES, strokeSummary, type StepResult, type StrokeStep } from "@/lib/selfTest";
import { appState, awake, forces, metro, voice } from "@/lib/session";
import { settings } from "@/lib/training/settings";
import { useAccount } from "./account/useAccount";

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const close = () => appState.set({ view: "setup" });

export default function SelfTestScreen() {
  const { m, fmt } = useI18n();
  const T = m.selfTest;
  const { user } = useAccount();
  const signedIn = !!user;
  const [, draw] = useReducer((n: number) => n + 1, 0);
  const [phase, setPhase] = useState<"intro" | "run" | "done">("intro");
  const [saved, setSaved] = useState(false);
  const test = useRef<SelfTest | null>(null);
  const answer = useRef<((v: boolean) => void) | null>(null);
  const cleanup = useRef<() => void>(() => {});
  const rower = useSyncExternalStore(conn.subscribe, conn.get, conn.get);
  const strap = useSyncExternalStore(hrConn.subscribe, hrConn.get, hrConn.get);

  useEffect(() => () => cleanup.current(), []);
  // countdown and stroke counter
  useEffect(() => {
    if (phase !== "run") return;
    const id = setInterval(draw, 500);
    return () => clearInterval(id);
  }, [phase]);

  const start = async () => {
    cleanup.current();
    const id = crypto.randomUUID();
    let dirty = false, sending = false, results: StepResult[] = [];
    const upload = async () => {
      if (!signedIn || !dirty || sending) return;
      dirty = false; sending = true;
      try {
        const last = results.flatMap((r) => r.status ?? []).filter((s) => s != null).at(-1);
        const res = await fetch("/api/diagnostics", { method: "PUT", headers: { "content-type": "application/json" },
          body: JSON.stringify({ id, results, info: { browser: navigator.userAgent.slice(0, 400), ...(last ? { iphone: last.build, watch: last.watch ?? "" } : {}) } }) });
        if (res.ok) setSaved(true); else dirty = true;
      } catch { dirty = true; } finally { sending = false; }
    };
    const timer = setInterval(upload, 3000);

    const t = new SelfTest({
      now: () => performance.now(), sleep,
      say: async (key) => {
        voice.on = true; voice.say(T.say[key]);
        const until = performance.now() + 45_000;
        do await sleep(200); while (voice.speaking() && performance.now() < until && test.current === t);
      },
      ask: () => new Promise<boolean>((r) => { answer.current = r; }),
      distance: () => dev.distance,
      companion: isCompanion, hrConnected: () => hr.connected && hr.source === "ble",
      status: companionStatus, command: (c) => companionCommand(c, true),
      metronome: (on) => {
        if (!on) { metro.stop(); return; }
        metro.source = { ...metro.source, running: () => true, spm: () => 20 };
        void metro.init(settings.metro === "off" ? "click" : settings.metro).then(() => { if (test.current === t) metro.start(); });
      },
      onUpdate: (r) => { results = r; dirty = true; draw(); },
    });

    // take over the hooks of the workout while the test runs
    const before = { stroke: deviceHooks.onStroke, impulses: sensorHooks.onImpulses, value: hrHooks.onValue, metro: metro.source };
    deviceHooks.onStroke = () => {
      const f = forces.list.at(-1) ?? [], a = forces.analyses.at(-1);
      t.stroke({ power: Math.round(dev.power), drive: dev.drive, recovery: dev.recovery, joule: Math.round(dev.power * (dev.drive + dev.recovery)),
        peak: Math.round(f.length ? Math.max(...f) : 0), score: a ? Math.round(a.score) : null, forces: f.map((v) => Math.round(v)) });
    };
    sensorHooks.onImpulses = (d) => t.impulses(d);
    hrHooks.onValue = (bpm) => t.heartRate(bpm);
    void awake.on();
    cleanup.current = () => {
      cleanup.current = () => {};
      // stopped in the middle: the watch must not stay in the test's workout
      if (t.current?.step === "record") void companionCommand("end", true);
      t.stop(); answer.current?.(false);
      if (test.current === t) test.current = null;
      deviceHooks.onStroke = before.stroke; sensorHooks.onImpulses = before.impulses; hrHooks.onValue = before.value;
      metro.stop(); metro.source = before.metro;
      voice.stop(); voice.on = settings.voice;
      awake.off(); clearInterval(timer);
      void upload();
    };

    test.current = t;
    setSaved(false); setPhase("run");
    const finished = await t.run();
    if (test.current !== t) return;
    cleanup.current();
    test.current = t; // keep the results on screen
    if (finished) setPhase("done");
  };

  const t = test.current, cur = t?.current ?? null;
  const stop = () => { cleanup.current(); test.current = null; close(); };

  return (
    <main className="cal">
      <section className="card">
        <h1>{T.title}</h1>
        {phase === "intro" && <>
          <p>{T.intro}</p>
          {!signedIn && <p className="muted">{T.notSaved}</p>}
          <div className="cal-actions"><button className="primary" onClick={start}>{T.begin}</button><button onClick={close}>{T.close}</button></div>
        </>}
        {phase === "run" && <>
          <p className="cal-say" aria-live="polite">{cur && (t?.asking ? T.ask : T.say[cur.step])}</p>
          {cur?.strokes && cur.step in STEP_STROKES && <div className="cal-big">{T.strokes(cur.strokes.length, STEP_STROKES[cur.step as StrokeStep])}</div>}
          {t?.left != null && <p className="muted">{T.seconds(t.left)}</p>}
          <div className="cal-actions">
            {t?.asking && <><button className="primary" onClick={() => answer.current?.(true)}>{T.yes}</button><button onClick={() => answer.current?.(false)}>{T.no}</button></>}
            {!rower.ok && <button onClick={() => bleConnect(m.conn.noBluetooth)}>{T.connectRower}</button>}
            {cur?.step === "phone" && !(strap.ok && hr.source === "ble") && <button className="primary" onClick={() => hrConnect(m.conn.noBluetooth)}>{T.connectHr}</button>}
            {!t?.asking && <button onClick={() => t?.skip()}>{T.skip}</button>}
            <button onClick={stop}>{T.close}</button>
          </div>
        </>}
        {t && phase !== "intro" && <ul className="cal-steps">{t.results.map((r) => <Row key={r.step} r={r} />)}</ul>}
        {phase === "done" && <>
          <p className="muted">{saved ? T.saved : signedIn ? "" : T.notSaved}</p>
          <div className="cal-actions"><button className="primary" onClick={close}>{T.close}</button><button onClick={start}>{T.again}</button></div>
        </>}
      </section>
    </main>
  );

  function Row({ r }: { r: StepResult }) {
    const text = { running: T.running, ok: T.okText, fail: T.failText, skipped: T.skipped }[r.state];
    const s = r.state !== "running" && r.strokes?.length && r.step !== "rower" ? strokeSummary(r.strokes) : null;
    const app = r.step === "phone" ? r.status?.find((x) => x != null) : null;
    const lines = [
      r.note && T.notes[r.note],
      app && T.apps(app.build, app.watch ?? "–"),
      r.gap != null && T.gap(fmt.num(r.gap, 1)),
      s && T.summary(s.watt, s.joule, s.peak) + (s.score != null ? ` · ${m.training.technique} ${s.score}` : ""),
    ].filter(Boolean);
    return (
      <li>
        <b>{T.steps[r.step]}</b>
        <span data-tone={r.state === "ok" ? "ok" : r.state === "fail" ? "off" : undefined}>{text}</span>
        {lines.map((l) => <small key={String(l)}>{l}</small>)}
      </li>
    );
  }
}
