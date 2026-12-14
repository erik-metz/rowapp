"use client";
/** Startseite: Gerät verbinden, Training wählen, Plan, Stimme/Metronom, Historie und Stufentest-Verlauf.
 *  Bedienung wie im Prototyp (renderSetup/init in prototype/app.js). */
import { useEffect, useReducer, useState, useSyncExternalStore } from "react";
import { clamp, fmtDist, fmtPace, fmtTime } from "@/lib/format";
import { bleConnect } from "@/lib/ble/esp";
import { conn } from "@/lib/ble/conn";
import { METRO_MODES, type MetroMode } from "@/lib/audio/metronome";
import { browserGermanVoices, chooseVoice, preferredVoice, voiceGroups, type ServerVoice, type VoiceGroup } from "@/lib/audio/voices";
import { phrasesFor, type CoachStyle } from "@/lib/coach/phrases";
import { AMOUNTS, makePlan, planKey, planLabel, type Intensity, type Mode } from "@/lib/training/plan";
import { bestRun, history, tests } from "@/lib/training/history";
import { saveSettings, settings, type Settings } from "@/lib/training/settings";
import { dev, game, metro, sim, voice } from "@/lib/session";
import PlanTimeline from "./PlanTimeline";
import HistoryTable from "./HistoryTable";
import { TestTrend } from "./ZoneTable";

/** Server-Stimmen werden einmal pro Seitenaufruf geladen (wie im Prototyp). */
let serverVoices: ServerVoice[] = [];
let serverLoaded = false;

function computeVoices(): { groups: VoiceGroup[]; value: string } {
  const groups = voiceGroups(serverVoices, browserGermanVoices());
  const values = groups.flatMap((g) => g.options.map((o) => o.value));
  const { value, changed } = chooseVoice(values, serverLoaded, settings);
  if (changed) { voice.uri = settings.voiceURI; saveSettings(); }
  return { groups, value: value ?? values[0] ?? "" };
}

const voiceTest = () => {
  const was = voice.on; voice.on = true; voice.say(phrasesFor(settings.coachStyle).test()); voice.on = was;
};

export default function SetupScreen() {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const status = useSyncExternalStore(conn.subscribe, conn.get, conn.get);
  const [voices, setVoices] = useState(computeVoices);
  const [voiceInfo, setVoiceInfo] = useState({ loading: false, text: "" });

  const update = (patch: Partial<Settings>) => { Object.assign(settings, patch); saveSettings(); bump(); };

  useEffect(() => {
    let alive = true;
    const refill = () => { if (alive) setVoices(computeVoices()); };
    if (!serverLoaded) {
      fetch("/api/tts/voices", { cache: "no-store" })
        .then((r) => r.json())
        .then((v: ServerVoice[]) => { serverVoices = Array.isArray(v) ? v : []; })
        .catch(() => { serverVoices = []; })
        .finally(() => { serverLoaded = true; refill(); });
    }
    if ("speechSynthesis" in window) speechSynthesis.addEventListener("voiceschanged", refill);
    voice.onState = (st, detail) => {
      if (!alive) return;
      setVoiceInfo({ loading: st === "loading", text: st === "error" ? `Fehler: ${detail}` : st === "playing" ? "🔊 spielt" : "" });
    };
    return () => {
      alive = false;
      if ("speechSynthesis" in window) speechSynthesis.removeEventListener("voiceschanged", refill);
    };
  }, []);

  const isTest = settings.mode === "test";
  const plan = makePlan(settings.mode, settings.amount, settings.intensity, settings.ref);
  const allValues = voices.groups.flatMap((g) => g.options.map((o) => o.value));

  const setMode = (m: Mode) => update({ mode: m, amount: m === "time" ? 30 : m === "dist" ? 2000 : 0 });
  const commitAmount = (raw: string) => {
    const v = Math.round(+raw);
    if (v > 0) update({ amount: settings.mode === "time" ? clamp(v, 3, 240) : clamp(v, 200, 100000) });
  };
  const commitRef = (raw: string) => {
    const v = +raw;
    if (v >= 10 && v <= 400) update({ ref: Math.round(v), refSet: true });
  };
  const onEnter = (f: (v: string) => void) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") f(e.currentTarget.value);
  };

  const onMetro = async (m: MetroMode) => {
    update({ metro: m });
    // kurze Hörprobe: 3 Takte bei 24 Zügen/min
    await metro.init(m);
    if (metro.ctx && m !== "off") {
      const t0 = metro.ctx.currentTime + 0.2, per = 2.5;
      for (let i = 0; i < 3; i++) { metro.play("zug", t0 + i * per); if (m !== "zug") metro.play("und", t0 + i * per + per * 0.62); }
    }
  };
  const onCoach = (c: CoachStyle) => {
    settings.coachStyle = c;
    const want = preferredVoice(allValues, c);
    if (want) { settings.voiceURI = want; voice.uri = want; setVoices((v) => ({ ...v, value: want })); }
    saveSettings(); bump(); voiceTest();
  };
  const onVoice = (uri: string) => {
    settings.voiceURI = uri; settings.voiceChosen = true; voice.uri = uri; saveSettings();
    setVoices((v) => ({ ...v, value: uri })); voiceTest();
  };
  const onRate = (r: number) => { settings.rate = r; voice.rate = r; saveSettings(); bump(); voiceTest(); };

  return (
    <section id="setup">
      <h1>RowApp</h1>
      <div className="sub">Training mit Coach-Boot, Sprints und Kraftkurven-Analyse für deinen WP1000</div>

      <div className="card">
        <h2>Rudergerät</h2>
        <div className="row">
          <button id="connect-btn" className="primary" onClick={bleConnect}>Mit Rudergerät verbinden</button>
          <button id="sim-btn" onClick={() => sim.start()}>Ohne Gerät testen (Simulation)</button>
          <span id="conn-status" className={status.ok ? "ok" : "muted"}>{status.text}</span>
        </div>
        <p className="muted" style={{ margin: "12px 0 0", fontSize: 14 }}>
          Tipp: Vorher einmal am Griff ziehen, damit der ESP32 wach ist. Die Web-App vom ESP Rowing Monitor in anderen Tabs vorher schließen.
        </p>
      </div>

      <div className="card">
        <h2>Training</h2>
        <div className="row" style={{ marginBottom: 12 }}>
          {([["time", "Nach Zeit"], ["dist", "Nach Strecke"], ["test", "Leistungstest"]] as const).map(([m, label]) => (
            <button key={m} className={"chip" + (settings.mode === m ? " on" : "")} onClick={() => setMode(m)}>{label}</button>
          ))}
          <span style={{ width: 12 }} />
          {!isTest && (
            <>
              <span id="amount-chips" className="row">
                {AMOUNTS[settings.mode as "time" | "dist"].map((a) => (
                  <button key={a} className={"chip" + (a === settings.amount ? " on" : "")} onClick={() => update({ amount: a })}>
                    {settings.mode === "time" ? a + " min" : fmtDist(a)}
                  </button>
                ))}
              </span>
              <input
                id="amount-custom" className="num" type="number" min={1} step={1} title="eigener Wert"
                key={`${settings.mode}|${settings.amount}`}
                defaultValue={AMOUNTS[settings.mode as "time" | "dist"].includes(settings.amount) ? "" : settings.amount}
                onBlur={(e) => commitAmount(e.currentTarget.value)} onKeyDown={onEnter(commitAmount)}
              />
              <span id="amount-unit" className="muted">{settings.mode === "time" ? "Minuten" : "Meter"}</span>
            </>
          )}
        </div>
        {!isTest && (
          <div className="row" id="intens-row">
            {([["easy", "Gemütlich", "Locker, ruhiger Rhythmus, ein paar kurze Steigerungen"],
               ["mod", "Moderat", "Gleichmäßiger Dauerzug mit regelmäßigen 30-s-Sprints"],
               ["hard", "Auf Zug", "Intervalle über der Dauerleistung und harte Sprints"]] as [Intensity, string, string][]).map(([k, name, text]) => (
              <button key={k} className={"intens" + (settings.intensity === k ? " on" : "")} onClick={() => update({ intensity: k })}>
                <b>{name}</b><span>{text}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <h2>Dein Plan</h2>
        <PlanTimeline plan={plan} id="plan-preview" />
        <div className="legend">
          <span><i style={{ background: "var(--warm)" }} />Warm-up</span>
          <span><i style={{ background: "var(--base)" }} />Dauerzug</span>
          <span><i style={{ background: "var(--sprint)" }} />Sprint / Belastung</span>
          <span><i style={{ background: "var(--rest)" }} />Erholung</span>
          <span><i style={{ background: "var(--cool)" }} />Cooldown</span>
        </div>
        <PlanText />
        <div className="row">
          <label htmlFor="ref-power">Deine Dauerleistung (moderat):</label>
          <input
            id="ref-power" className="num" type="number" min={10} max={400} step={5}
            key={settings.ref} defaultValue={settings.ref}
            onBlur={(e) => commitRef(e.currentTarget.value)} onKeyDown={onEnter(commitRef)}
          />{" "}
          <span className="muted">Watt – daraus werden alle Zielwerte berechnet. Am genauesten bestimmt sie der Leistungstest.</span>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <label><input id="opt-best" type="checkbox" checked={settings.best} onChange={(e) => update({ best: e.target.checked })} /> Gegen meine Bestleistung fahren (falls vorhanden)</label>
          <label><input id="opt-voice" type="checkbox" checked={settings.voice} onChange={(e) => update({ voice: e.target.checked })} /> Sprachansagen</label>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <label htmlFor="metro-sel">Metronom:</label>
          <select id="metro-sel" className="num" style={{ width: "auto" }} title="Taktgeber in der Ziel-Zugrate (im Training mit Taste M umschalten)"
            value={settings.metro} onChange={(e) => onMetro(e.target.value as MetroMode)}>
            {Object.entries(METRO_MODES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <label htmlFor="coach-style">Coach:</label>
          <select id="coach-style" className="num" style={{ width: "auto" }} value={settings.coachStyle} onChange={(e) => onCoach(e.target.value as CoachStyle)}>
            <option value="nett">Freundlicher Trainer</option>
            <option value="drill">Drill-Instructor</option>
          </select>
          <label htmlFor="voice-sel">Stimme:</label>
          <select id="voice-sel" className="num" style={{ width: "auto", minWidth: 220 }} value={voices.value} onChange={(e) => onVoice(e.target.value)}>
            {voices.groups.map((g) =>
              g.label ? (
                <optgroup key={g.label} label={g.label}>
                  {g.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </optgroup>
              ) : (
                g.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)
              ),
            )}
          </select>
          <label htmlFor="voice-rate">Tempo:</label>
          <select id="voice-rate" className="num" style={{ width: "auto" }} value={String(settings.rate)} onChange={(e) => onRate(+e.target.value)}>
            <option value="0.85">ruhig</option><option value="1">normal</option><option value="1.15">zügig</option>
          </select>
          <button id="voice-test" type="button" onClick={voiceTest}>{voiceInfo.loading ? "⏳ lädt …" : "▶ Probe"}</button>{" "}
          <span id="voice-status" className="muted" style={{ fontSize: 13 }}>{voiceInfo.text}</span>
        </div>
      </div>

      <div id="start-row">
        <button id="start-btn" className="primary" disabled={!dev.connected} onClick={() => game.start({ ...settings })}>Training starten</button>
      </div>
      <HistoryTable runs={history()} />
    </section>
  );
}

/** Beschreibung des Plans (bzw. des Stufentests mit Fitness-Verlauf). */
function PlanText() {
  const plan = makePlan(settings.mode, settings.amount, settings.intensity, settings.ref);
  if (settings.mode === "test") {
    const { start, inc } = plan.test!;
    const t = tests();
    return (
      <div id="plan-text">
        <p style={{ margin: "1em 0" }}>
          <b>Stufentest</b> – findet heraus, wie viel Leistung du maximal schaffst, und stellt danach alle Trainingspläne darauf ein.<br />
          5 min Warm-up, dann beginnt Stufe 1 mit <b>{start} W</b>. Jede Minute kommen <b>{inc} W</b> dazu (Zugrate steigt mit). Rudere so lange, bis du die Stufe nicht mehr halten kannst –
          der Test endet automatisch, wenn du 15 s klar unter dem Ziel liegst oder aufhörst. Typisch sind 8–12 Minuten Test.<br />
          <span className="muted" style={{ fontSize: 14 }}>Ausgeruht und nicht direkt nach dem Essen machen. Nur wenn du gesund bist – bei Schwindel, Brustschmerz oder Atemnot sofort aufhören. Die Stufen richten sich nach deiner eingestellten Dauerleistung ({settings.ref} W).</span>
        </p>
        {t.length > 0 && (<><h3 style={{ margin: "14px 0 6px" }}>Dein Fitness-Verlauf</h3><TestTrend tests={t} /></>)}
      </div>
    );
  }
  const main = plan.segs.find((s) => s.kind === "base" || s.kind === "work");
  const sprint = plan.segs.find((s) => s.kind === "sprint");
  const dauer = plan.total - plan.warm - plan.cool;
  const best = bestRun(planKey(settings.mode, settings.amount, settings.intensity));
  return (
    <p id="plan-text">
      <b>{planLabel(settings.mode, settings.amount, settings.intensity)}</b> – etwa {fmtTime(plan.total)} min, Coach-Boot fährt {fmtDist(plan.coachTotal)}.<br />
      {fmtTime(plan.warm)} Warm-up, {fmtTime(dauer)} Hauptteil
      {plan.nSprint && sprint ? ` mit ${plan.nSprint} × ${sprint.label.startsWith("Steigerung") ? "Steigerung" : "Sprint"} (${Math.round(sprint.dur)} s, ${sprint.watt} W, ${sprint.spm}/min)` : ""}
      , {fmtTime(plan.cool)} Cooldown.
      {main ? ` Hauptziel: ${main.watt} W bei ${main.spm} Zügen/min (${fmtPace(main.watt)} /500 m).` : ""}
      {best && settings.best && (<><br />Bestleistung für dieses Training: {fmtTime(best.secs)} · {fmtDist(best.dist)} – das lila Boot fährt sie nach.</>)}
    </p>
  );
}
