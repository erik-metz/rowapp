"use client";
/** Start page: connect the device, choose a workout, plan, voice/metronome, language, history and step-test trend.
 *  Operation as in the prototype (renderSetup/init in prototype/app.js). */
import { useEffect, useReducer, useState, useSyncExternalStore } from "react";
import { clamp, fmtPace, fmtTime } from "@/lib/format";
import { bleConnect } from "@/lib/ble/esp";
import { conn, type ConnStatus } from "@/lib/ble/conn";
import { METRO_MODES, type MetroMode } from "@/lib/audio/metronome";
import { browserVoices, chooseVoice, preferredVoice, voiceGroups, type ServerVoice, type VoiceGroup } from "@/lib/audio/voices";
import { AUDIO_BLOCKED, type VoiceState } from "@/lib/audio/voice";
import { COACH_STYLES, phrasesFor, type CoachStyle } from "@/lib/coach/phrases";
import { i18n, LOCALE_INFO, LOCALES, type I18nState, type Locale, type Messages } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/useI18n";
import { AMOUNTS, makePlan, planKey, type Intensity, type Mode } from "@/lib/training/plan";
import { planLabel } from "@/lib/training/labels";
import { bestRun, history, tests } from "@/lib/training/history";
import { opponentLevel, saveSettings, settings, type Settings } from "@/lib/training/settings";
import { AGGRESSIVENESS, type Aggressiveness } from "@/lib/training/opponent";
import { dev, game, metro, sim, voice } from "@/lib/session";
import PlanTimeline from "./PlanTimeline";
import HistoryTable from "./HistoryTable";
import HeartRateCard from "./HeartRateCard";
import { hrSim } from "@/lib/ble/heartRate";
import { TestTrend } from "./ZoneTable";

/** Server voices are loaded once per page view and language (like the prototype, per language). */
const serverVoices = new Map<Locale, ServerVoice[]>();

function computeVoices(t: I18nState): { groups: VoiceGroup[]; value: string } {
  const server = serverVoices.get(t.locale);
  const groups = voiceGroups(server ?? [], browserVoices(t.locale), t.m);
  const values = groups.flatMap((g) => g.options.map((o) => o.value));
  const { value, changed } = chooseVoice(values, !!server, settings, t.locale, server);
  if (changed) { voice.uri = settings.voiceURI; saveSettings(); }
  return { groups, value: value ?? values[0] ?? "" };
}

const voiceTest = () => {
  const was = voice.on; voice.on = true; voice.say(phrasesFor(i18n.get().m.coach, settings.coachStyle).test()); voice.on = was;
};

const connText = (s: ConnStatus, m: Messages) =>
  s.state === "connected" ? m.conn.connected(s.name || m.conn.device) : m.conn[s.state as Exclude<ConnStatus["state"], "connected">];

export default function SetupScreen() {
  const t = useI18n();
  const { m, fmt, locale } = t;
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const status = useSyncExternalStore(conn.subscribe, conn.get, conn.get);
  const [voices, setVoices] = useState(() => computeVoices(t));
  const [voiceInfo, setVoiceInfo] = useState<{ st: VoiceState | null; detail?: string }>({ st: null });

  const update = (patch: Partial<Settings>) => { Object.assign(settings, patch); saveSettings(); bump(); };

  // voice list for the active language: load its server voices once, follow browser voice changes
  useEffect(() => {
    let alive = true;
    const refill = () => { if (alive) setVoices(computeVoices(i18n.get())); };
    refill();
    if (!serverVoices.has(locale)) {
      fetch(`/api/tts/voices?lang=${encodeURIComponent(locale)}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((v: ServerVoice[]) => { serverVoices.set(locale, Array.isArray(v) ? v : []); })
        .catch(() => { serverVoices.set(locale, []); })
        .finally(refill);
    }
    if ("speechSynthesis" in window) speechSynthesis.addEventListener("voiceschanged", refill);
    return () => {
      alive = false;
      if ("speechSynthesis" in window) speechSynthesis.removeEventListener("voiceschanged", refill);
    };
  }, [locale]);

  useEffect(() => {
    let alive = true;
    voice.onState = (st, detail) => { if (alive) setVoiceInfo({ st, detail }); };
    return () => { alive = false; };
  }, []);

  const isTest = settings.mode === "test";
  const plan = makePlan(settings.mode, settings.amount, settings.intensity, settings.ref);
  const allValues = voices.groups.flatMap((g) => g.options.map((o) => o.value));

  const setMode = (mode: Mode) => update({ mode, amount: mode === "time" ? 30 : mode === "dist" ? 2000 : 0 });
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

  const onMetro = async (mode: MetroMode) => {
    update({ metro: mode });
    // short preview: 3 beats at 24 strokes/min
    await metro.init(mode);
    if (metro.ctx && mode !== "off") {
      const t0 = metro.ctx.currentTime + 0.2, per = 2.5;
      for (let i = 0; i < 3; i++) { metro.play("stroke", t0 + i * per); if (mode !== "stroke") metro.play("and", t0 + i * per + per * 0.62); }
    }
  };
  const onCoach = (c: CoachStyle) => {
    settings.coachStyle = c;
    const want = preferredVoice(allValues, c, serverVoices.get(locale));
    if (want) { settings.voiceURI = want; voice.uri = want; setVoices((v) => ({ ...v, value: want })); }
    saveSettings(); bump(); voiceTest();
  };
  const onVoice = (uri: string) => {
    settings.voiceURI = uri; settings.voiceChosen = true; settings.voiceByLang = { ...settings.voiceByLang, [locale]: uri };
    voice.uri = uri; saveSettings();
    setVoices((v) => ({ ...v, value: uri })); voiceTest();
  };
  const onRate = (r: number) => { settings.rate = r; voice.rate = r; saveSettings(); bump(); voiceTest(); };
  const onLang = (l: Locale) => { settings.lang = l; saveSettings(); i18n.set(l); };

  const voiceStatus = voiceInfo.st === "error"
    ? (voiceInfo.detail?.includes(AUDIO_BLOCKED) ? m.setup.audioBlocked : m.setup.voiceError(voiceInfo.detail ?? ""))
    : voiceInfo.st === "playing" ? m.setup.playing : "";

  return (
    <section id="setup">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <h1>RowApp</h1>
        <select id="lang-sel" className="num" style={{ width: "auto", marginTop: 6 }} aria-label={m.app.language} title={m.app.language}
          value={locale} onChange={(e) => onLang(e.target.value as Locale)}>
          {LOCALES.map((l) => <option key={l} value={l} lang={l}>{LOCALE_INFO[l].native}</option>)}
        </select>
      </div>
      <div className="sub">{m.app.subtitle}</div>

      <div className="card">
        <h2>{m.setup.machine}</h2>
        <div className="row">
          <button id="connect-btn" className="primary" onClick={() => bleConnect(m.conn.noBluetooth)}>{m.setup.connect}</button>
          <button id="sim-btn" onClick={() => { sim.start(); hrSim.start(); }}>{m.setup.simulate}</button>
          <span id="conn-status" className={status.ok ? "ok" : "muted"}>{connText(status, m)}</span>
        </div>
        <p className="muted" style={{ margin: "12px 0 0", fontSize: 14 }}>{m.setup.tip}</p>
      </div>
      <HeartRateCard />

      <div className="card">
        <h2>{m.setup.workout}</h2>
        <div className="row" style={{ marginBottom: 12 }}>
          {([["time", m.setup.byTime], ["dist", m.setup.byDistance], ["test", m.setup.fitnessTest]] as const).map(([mode, label]) => (
            <button key={mode} className={"chip" + (settings.mode === mode ? " on" : "")} onClick={() => setMode(mode)}>{label}</button>
          ))}
          <span style={{ width: 12 }} />
          {!isTest && (
            <>
              <span id="amount-chips" className="row">
                {AMOUNTS[settings.mode as "time" | "dist"].map((a) => (
                  <button key={a} className={"chip" + (a === settings.amount ? " on" : "")} onClick={() => update({ amount: a })}>
                    {settings.mode === "time" ? m.planLabel.minutes(a) : fmt.dist(a)}
                  </button>
                ))}
              </span>
              <input
                id="amount-custom" className="num" type="number" min={1} step={1} title={m.setup.customValue}
                key={`${settings.mode}|${settings.amount}`}
                defaultValue={AMOUNTS[settings.mode as "time" | "dist"].includes(settings.amount) ? "" : settings.amount}
                onBlur={(e) => commitAmount(e.currentTarget.value)} onKeyDown={onEnter(commitAmount)}
              />
              <span id="amount-unit" className="muted">{settings.mode === "time" ? m.setup.minutes : m.setup.metres}</span>
            </>
          )}
        </div>
        {!isTest && (
          <div className="row" id="intens-row">
            {(["easy", "mod", "hard"] as Intensity[]).map((k) => (
              <button key={k} className={"intens" + (settings.intensity === k ? " on" : "")} onClick={() => update({ intensity: k })}>
                <b>{m.intensity[k].name}</b><span>{m.intensity[k].text}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <h2>{m.setup.plan}</h2>
        <PlanTimeline plan={plan} id="plan-preview" />
        <div className="legend">
          <span><i style={{ background: "var(--warm)" }} />{m.segName.warm}</span>
          <span><i style={{ background: "var(--base)" }} />{m.segName.base}</span>
          <span><i style={{ background: "var(--sprint)" }} />{m.setup.legendWork}</span>
          <span><i style={{ background: "var(--rest)" }} />{m.segName.rest}</span>
          <span><i style={{ background: "var(--cool)" }} />{m.segName.cool}</span>
        </div>
        <PlanText />
        <div className="row">
          <label htmlFor="ref-power">{m.setup.refLabel}</label>
          <input
            id="ref-power" className="num" type="number" min={10} max={400} step={5}
            key={settings.ref} defaultValue={settings.ref}
            onBlur={(e) => commitRef(e.currentTarget.value)} onKeyDown={onEnter(commitRef)}
          />{" "}
          <span className="muted">{m.setup.refNote}</span>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <label><input id="opt-best" type="checkbox" checked={settings.best} onChange={(e) => update({ best: e.target.checked })} /> {m.setup.best}</label>
          <label><input id="opt-voice" type="checkbox" checked={settings.voice} onChange={(e) => update({ voice: e.target.checked })} /> {m.setup.voice}</label>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <label htmlFor="metro-sel">{m.setup.metronome}</label>
          <select id="metro-sel" className="num" style={{ width: "auto" }} title={m.setup.metronomeTitle}
            value={settings.metro} onChange={(e) => onMetro(e.target.value as MetroMode)}>
            {METRO_MODES.map((k) => <option key={k} value={k}>{m.metro.modes[k]}</option>)}
          </select>
          <label htmlFor="coach-style">{m.setup.coach}</label>
          <select id="coach-style" className="num" style={{ width: "auto" }} value={settings.coachStyle} onChange={(e) => onCoach(e.target.value as CoachStyle)}>
            {COACH_STYLES.map((c) => <option key={c} value={c}>{m.coachStyles[c]}</option>)}
          </select>
          <label htmlFor="opponent-sel">{m.opponent.label}</label>
          <select id="opponent-sel" className="num" style={{ width: "auto" }} title={m.opponent.title}
            value={opponentLevel(settings)} onChange={(e) => update({ opponent: Number(e.target.value) as Aggressiveness })}>
            {AGGRESSIVENESS.map((a) => <option key={a} value={a}>{m.opponent.levels[a]}</option>)}
          </select>
          <label htmlFor="voice-sel">{m.setup.voiceLabel}</label>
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
          <label htmlFor="voice-rate">{m.setup.speed}</label>
          <select id="voice-rate" className="num" style={{ width: "auto" }} value={String(settings.rate)} onChange={(e) => onRate(+e.target.value)}>
            <option value="0.85">{m.setup.rates.calm}</option><option value="1">{m.setup.rates.normal}</option><option value="1.15">{m.setup.rates.brisk}</option>
          </select>
          <button id="voice-test" type="button" onClick={voiceTest}>{voiceInfo.st === "loading" ? m.setup.loading : m.setup.sample}</button>{" "}
          <span id="voice-status" className="muted" style={{ fontSize: 13 }}>{voiceStatus}</span>
        </div>
      </div>

      <div id="start-row">
        <button id="start-btn" className="primary" disabled={!dev.connected} onClick={() => game.start({ ...settings, opponent: opponentLevel(settings) })}>{m.setup.start}</button>
      </div>
      <HistoryTable runs={history()} />
    </section>
  );
}

/** Description of the plan (or of the step test with the fitness trend). */
function PlanText() {
  const { m, fmt } = useI18n();
  const plan = makePlan(settings.mode, settings.amount, settings.intensity, settings.ref);
  if (settings.mode === "test") {
    const { start, inc } = plan.test!;
    const t = tests();
    return (
      <div id="plan-text">
        <p style={{ margin: "1em 0" }} dangerouslySetInnerHTML={{ __html: m.setup.testIntro({ start, inc, ref: settings.ref }) }} />
        {t.length > 0 && (<><h3 style={{ margin: "14px 0 6px" }}>{m.setup.fitnessHistory}</h3><TestTrend tests={t} /></>)}
      </div>
    );
  }
  const main = plan.segs.find((s) => s.kind === "base" || s.kind === "work");
  const sprint = plan.segs.find((s) => s.kind === "sprint");
  const best = bestRun(planKey(settings.mode, settings.amount, settings.intensity));
  const html = m.setup.planSummary({
    label: planLabel(settings.mode, settings.amount, settings.intensity, m, fmt),
    total: fmtTime(plan.total),
    coachDist: fmt.dist(plan.coachTotal),
    warm: fmtTime(plan.warm),
    main: fmtTime(plan.total - plan.warm - plan.cool),
    cool: fmtTime(plan.cool),
    sprints: plan.nSprint && sprint ? { n: plan.nSprint, name: m.segName[sprint.name], secs: Math.round(sprint.dur), watt: sprint.watt, spm: sprint.spm } : null,
    target: main ? { watt: main.watt, spm: main.spm, pace: fmtPace(main.watt) } : null,
    best: best && settings.best ? { time: fmtTime(best.secs), dist: fmt.dist(best.dist) } : null,
  });
  return <p id="plan-text" dangerouslySetInnerHTML={{ __html: html }} />;
}
